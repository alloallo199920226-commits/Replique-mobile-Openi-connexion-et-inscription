"""Authenticated purchase, attendance, manual deposit and withdrawal operations."""
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from psycopg.types.json import Jsonb
from .db import transaction, uid, row, rows, lock, ledger, balance
from .errors import require, identifier, money, withdrawal_money, text
from .security import require_user, require_admin, normalize, throttle, digest
from .accounting import approve_deposit, audit
from .rewards import settle_rewards, settle_related, task_status, claim_task
from .policy import MIN_WITHDRAWAL, WITHDRAWAL_FEE_PERCENT, withdrawal_window_open, withdrawal_closed_message
from .config import MIN_DEPOSIT, ATTENDANCE_BONUS

api = Blueprint("finance", __name__)


def locked_user(conn, user_id):
    lock(conn, f"account:{user_id}")
    user = row(conn, "SELECT * FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
    require(user and not user["blocked"] and not user["banned"], "Compte bloqué ou banni.", 403)
    return user


def active_channel(conn, channel_id, country):
    channel = row(conn, """SELECT * FROM op_resources WHERE id=%s AND kind='channels'
        AND active AND data->>'country'=%s FOR SHARE""", (channel_id, country))
    require(channel, "Canal indisponible pour votre pays.", 409, "channel_unavailable")
    return channel


@api.post("/purchases")
def purchase():
    user, data = require_user(), request.get_json()
    product_id, key = identifier(data.get("product_id")), identifier(data.get("client_request_id"))
    expected = data.get("expected_price")
    require(expected is None or type(expected) is int and expected > 0, "Prix attendu invalide.")
    with transaction() as conn:
        locked_user(conn, user["id"])
        old = row(conn, "SELECT * FROM op_purchases WHERE user_id=%s AND client_request_id=%s", (user["id"], key))
        if old:
            require(str(old["product_id"]) == product_id and (expected is None or expected == old["amount"]),
                    "Référence d’achat déjà utilisée avec un autre contenu.", 409, "idempotency_conflict")
            return jsonify({**old, "balance": balance(conn, user["id"])})
        # Share lock freezes price/terms against concurrent admin edits/deletion.
        product = row(conn, "SELECT * FROM op_resources WHERE id=%s AND kind='products' AND active FOR SHARE", (product_id,))
        require(product, "Produit actif introuvable.", 404)
        snapshot = dict(product["data"])
        price = money(snapshot.get("price"))
        require(expected is None or expected == price, "Le prix a changé. Actualisez le catalogue avant de confirmer.", 409, "price_changed")
        require(type(snapshot.get("duration_days")) is int and 1 <= snapshot["duration_days"] <= 3650, "Durée du produit invalide.", 409)
        # Missing yield is explicitly zero, never an invented rate.
        daily = snapshot.get("daily_income", 0)
        require(type(daily) is int and 0 <= daily <= 500000000, "Revenu du produit invalide.", 409)
        snapshot.update(daily_income=daily, total_income=daily * snapshot["duration_days"])
        settle_rewards(conn, user["id"])
        require(balance(conn, user["id"]) >= price, "Solde insuffisant.", 409, "insufficient_funds")
        purchase_id = uid()
        result = row(conn, """INSERT INTO op_purchases(id,user_id,product_id,snapshot,amount,client_request_id)
            VALUES(%s,%s,%s,%s,%s,%s) RETURNING *""", (purchase_id, user["id"], product_id, Jsonb(snapshot), price, key))
        ledger(conn, user["id"], "purchase", -price, f"purchase:{purchase_id}", f"Achat {snapshot['name']}",
               {"purchase_id": purchase_id, "product_id": product_id})
    # The purchase remains atomic even if reward processing needs a later retry.
    # Durable scheduler and /me /tasks reconcile any interrupted reward follow-up.
    settle_related(user["id"])
    with transaction() as conn:
        return jsonify({**result, "balance": balance(conn, user["id"])})


def attendance_status(conn, user_id):
    day = datetime.now(timezone.utc).date().isoformat()
    stats = row(conn, "SELECT count(*) AS days,coalesce(sum(amount),0)::bigint AS total FROM op_ledger WHERE user_id=%s AND kind='attendance'", (user_id,))
    checked = row(conn, "SELECT id FROM op_ledger WHERE reference=%s", (f"attendance:{user_id}:{day}",))
    return {**stats, "day": day, "timezone": "UTC", "daily_amount": ATTENDANCE_BONUS, "checked_in": bool(checked)}


@api.route("/attendance", methods=["GET", "POST"])
def attendance():
    user = require_user()
    with transaction() as conn:
        locked_user(conn, user["id"])
        status = attendance_status(conn, user["id"])
        if request.method == "POST" and not status["checked_in"]:
            ledger(conn, user["id"], "attendance", ATTENDANCE_BONUS, f"attendance:{user['id']}:{status['day']}", "Bonus de présence")
            status = attendance_status(conn, user["id"])
        return jsonify(status)


@api.get("/tasks")
def tasks():
    user = require_user()
    with transaction() as conn:
        return jsonify(task_status(conn, user["id"]))


@api.post("/tasks/<task_id>/claim")
def claim_mission(task_id):
    user = require_user()
    with transaction() as conn:
        return jsonify(claim_task(conn, user["id"], task_id))


@api.route("/manual-deposits", methods=["GET", "POST"])
def manual_deposits():
    user = require_user()
    with transaction() as conn:
        if request.method == "GET":
            return jsonify(rows(conn, "SELECT * FROM op_manual_deposits WHERE user_id=%s ORDER BY created_at DESC LIMIT 100", (user["id"],)))
        data = request.get_json()
        key, channel_id = identifier(data.get("client_request_id")), identifier(data.get("channel_id"))
        amount = money(data.get("amount"))
        payer = normalize(user["country"], data.get("payer_phone"))
        reference = data.get("receipt_reference")
        if reference is not None:
            reference = text(reference, "Référence réelle du transfert", 160).upper()
            require(len(reference) >= 3, "Référence réelle du transfert requise.")
        lock(conn, f"deposit:{reference.casefold()}" if reference else f"manual-request:{user['id']}:{key}")
        locked_user(conn, user["id"])
        old = row(conn, "SELECT * FROM op_manual_deposits WHERE user_id=%s AND client_request_id=%s", (user["id"], key))
        if old:
            require((str(old["channel_id"]), old["amount"], old["payer_phone"], old["receipt_reference"]) ==
                    (channel_id, amount, payer, reference), "Référence de demande déjà utilisée avec d’autres données.", 409)
            return jsonify(old)
        # Bound storage spam, not legitimate retries of an existing declaration.
        throttle("manual-deposit-create", digest(str(user["id"])), 60)
        require(amount >= MIN_DEPOSIT, f"Le dépôt minimum est de {MIN_DEPOSIT:,} FCFA.".replace(",", " "))
        channel = active_channel(conn, channel_id, user["country"])
        approved = row(conn, """SELECT user_id,amount FROM op_deposits WHERE mode='manual'
            AND lower(reference)=lower(%s)""", (reference,))
        require(not approved or str(approved["user_id"]) == str(user["id"]) and approved["amount"] == amount,
                "Cette référence a déjà été validée pour un autre compte ou montant.", 409)
        # A pending request is not a deposit and has no financial effect.
        result = row(conn, """INSERT INTO op_manual_deposits
            (id,user_id,client_request_id,channel_id,amount,snapshot,payer_phone,receipt_reference)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *""",
            (uid(), user["id"], key, channel_id, amount, Jsonb(channel["data"]), payer, reference))
        return jsonify(result)


@api.post("/withdrawals")
def withdrawal():
    user, data = require_user(), request.get_json()
    key, wallet_id = identifier(data.get("client_request_id")), identifier(data.get("wallet_id"))
    amount = withdrawal_money(data.get("amount"))
    with transaction() as conn:
        user = locked_user(conn, user["id"])
        old = row(conn, "SELECT * FROM op_withdrawals WHERE user_id=%s AND client_request_id=%s", (user["id"], key))
        if old:
            require(str(old["wallet_id"]) == wallet_id and old["amount"] == amount, "Référence de retrait déjà utilisée.", 409)
            return jsonify(old)
        require(amount >= MIN_WITHDRAWAL, f"Le retrait minimum est de {MIN_WITHDRAWAL:,} FCFA.".replace(",", " "))
        require(not user["withdrawals_blocked"], "Les retraits sont bloqués pour ce compte.", 403)
        require(withdrawal_window_open(conn), withdrawal_closed_message(), 409, "withdrawal_window_closed")
        eligible = row(conn, """SELECT
            EXISTS(SELECT 1 FROM op_purchases WHERE user_id=%s
                AND created_at+make_interval(days=>(snapshot->>'duration_days')::int)>now())
            OR EXISTS(SELECT 1 FROM op_vip WHERE user_id=%s AND revoked_at IS NULL AND expires_at>now()) AS ok""", (user["id"], user["id"]))["ok"]
        require(eligible, "Un produit acheté encore valide ou un VIP administratif actif est nécessaire avant de retirer.", 409)
        wallet = row(conn, "SELECT * FROM op_wallets WHERE id=%s AND user_id=%s FOR SHARE", (wallet_id, user["id"]))
        require(wallet, "Portefeuille introuvable.", 404)
        if wallet["channel_id"]:
            channel = active_channel(conn, wallet["channel_id"], user["country"])
            channel_snapshot = channel["data"]
        else:
            require(wallet["operator"] in ("Moov", "MTN", "Orange", "Togocom", "Wave"),
                    "Veuillez ajouter un portefeuille avec un opérateur disponible.", 409)
            # Withdrawal recipients are not merchant deposit channels. This does
            # not initiate a provider payment: disbursement remains admin-only.
            channel_snapshot = {"operator": wallet["operator"], "country": user["country"], "mode": "manual"}
        settle_rewards(conn, user["id"])
        require(balance(conn, user["id"]) >= amount, "Solde insuffisant.", 409, "insufficient_funds")
        fee = amount * WITHDRAWAL_FEE_PERCENT // 100
        received = amount - fee
        request_id = uid()
        snapshot = {"wallet": {k: wallet[k] for k in ("operator", "phone", "holder")}, "channel": channel_snapshot}
        result = row(conn, """INSERT INTO op_withdrawals
            (id,user_id,client_request_id,wallet_id,amount,received_amount,fee,snapshot)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *""",
            (request_id, user["id"], key, wallet_id, amount, received, fee, Jsonb(snapshot)))
        ledger(conn, user["id"], "withdrawal", -amount, f"withdrawal:{request_id}", "Retrait en attente",
               {"status": "pending", "channel": wallet["operator"], "withdrawal_id": request_id})
        return jsonify(result)


@api.get("/admin/finance")
def admin_finance():
    require_admin()
    from .accounts import page_number
    page = page_number()
    with transaction() as conn:
        result = {"page": page, "totals": {}}
        for name, table in (("purchases", "op_purchases"), ("deposits", "op_manual_deposits"), ("withdrawals", "op_withdrawals")):
            result["totals"][name] = row(conn, f"SELECT count(*) AS n FROM {table}")["n"]
            flags = "" if name != "withdrawals" else """,jsonb_build_object(
                'blocked',u.blocked,'banned',u.banned,'withdrawals_blocked',u.withdrawals_blocked) AS account_flags"""
            result[name] = rows(conn, f"""SELECT p.*,u.phone{flags} FROM {table} p JOIN op_users u ON u.id=p.user_id
                ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET %s""", ((page-1)*30,))
        return jsonify(result)


def decision(data=None):
    data = request.get_json() if data is None else data
    require(data.get("decision") in ("approve", "reject"), "Décision invalide.")
    note = data.get("note", "")
    require(isinstance(note, str) and len(note) <= 500, "Note invalide.")
    if data["decision"] == "reject":
        require(note.strip(), "Motif du rejet requis.")
    return data, note.strip()


@api.post("/admin/manual-deposits/<request_id>")
def review_deposit(request_id, data=None):
    admin, request_id = require_admin(), identifier(request_id)
    data, note = decision(data)
    target = "successful" if data["decision"] == "approve" else "rejected"
    with transaction() as conn:
        # Request first, then shared deposit/account lock order (same as direct approvals).
        deposit = row(conn, "SELECT * FROM op_manual_deposits WHERE id=%s FOR UPDATE", (request_id,))
        require(deposit, "Demande introuvable.", 404)
        if target == "successful":
            require(data.get("funds_received") is True, "Confirmez la réception réelle des fonds.", 400)
        if deposit["status"] != "pending":
            require(deposit["status"] == target, "Cette demande a déjà été traitée.", 409)
            return jsonify(deposit)
        if target == "successful":
            # This is an internal accounting identifier, never a fabricated
            # operator receipt. Approval still requires actual funds_received.
            accounting_reference = deposit["receipt_reference"]
            if not accounting_reference:
                legacy_reference = f"MANUAL-REQUEST:{deposit['id']}"
                # Preserve a legacy settlement and share its accounting lock:
                # changing the display reference must never credit it twice.
                lock(conn, f"deposit:{legacy_reference.casefold()}")
                legacy = row(conn, "SELECT reference FROM op_deposits WHERE reference=%s", (legacy_reference,))
                accounting_reference = legacy_reference if legacy else (
                    f"MANUAL-REQUEST:{deposit['payer_phone']}:{deposit['id']}")
            approved = approve_deposit(conn, deposit["user_id"], deposit["amount"], accounting_reference, "manual", admin=admin)
            # A direct admin approval of this reference may already exist. It must match.
            require(approved, "Validation impossible.", 409)
        result = row(conn, "UPDATE op_manual_deposits SET status=%s,note=%s,reviewed_at=now() WHERE id=%s RETURNING *",
                     (target, note, request_id))
        audit(conn, admin, "manual_deposit_" + target, request_id, {"user_id": str(deposit["user_id"]), "amount": deposit["amount"]})
        return jsonify(result)


@api.post("/admin/withdrawals/<request_id>")
def review_withdrawal(request_id, data=None):
    admin, request_id = require_admin(), identifier(request_id)
    data, note = decision(data)
    target = "successful" if data["decision"] == "approve" else "rejected"
    reference = None
    if target == "successful":
        require(data.get("payout_sent") is True, "Confirmez le virement externe effectif.", 400)
        supplied = data.get("payout_reference", "")
        if supplied is None:
            supplied = ""
        require(isinstance(supplied, str) and len(supplied) <= 160, "Référence réelle du virement invalide.")
        reference = supplied.strip().upper() or None
    with transaction() as conn:
        # Read owner first; global account lock precedes all withdrawal row locks.
        item = row(conn, "SELECT * FROM op_withdrawals WHERE id=%s", (request_id,))
        require(item, "Demande introuvable.", 404)
        lock(conn, f"account:{item['user_id']}")
        item = row(conn, "SELECT * FROM op_withdrawals WHERE id=%s FOR UPDATE", (request_id,))
        if item["status"] != "pending":
            require(item["status"] == target and (target != "successful" or item["payout_reference"] == reference),
                    "Cette demande a déjà été traitée.", 409)
            return jsonify(item)
        flags = row(conn, "SELECT blocked,banned,withdrawals_blocked FROM op_users WHERE id=%s FOR UPDATE", (item["user_id"],))
        # This endpoint records a payout already sent externally. Account flags
        # prevent NEW requests, but cannot erase a real transfer after it occurs.
        # Require the independent admin and explicit confirmation. A supplied
        # reference remains unique, but is optional for manual payouts.
        # and audit current flags instead of leaving paid funds falsely pending.
        if target == "rejected":
            # Refund even when the owner is now blocked. Never strand reserved funds.
            ledger(conn, item["user_id"], "withdrawal_refund", item["amount"], f"withdrawal-refund:{request_id}", "Retrait rejeté : fonds restitués",
                   {"withdrawal_id": request_id})
        result = row(conn, """UPDATE op_withdrawals SET status=%s,note=%s,payout_reference=%s,reviewed_at=now()
            WHERE id=%s RETURNING *""", (target, note, reference, request_id))
        conn.execute("UPDATE op_ledger SET metadata=metadata||%s WHERE reference=%s",
                     (Jsonb({"status": "successful" if target == "successful" else "failed",
                             "received_amount": item["received_amount"] if target == "successful" else None}), f"withdrawal:{request_id}"))
        audit(conn, admin, "withdrawal_" + target, request_id,
              {"user_id": str(item["user_id"]), "amount": item["amount"], "received_amount": item["received_amount"],
               "account_flags": flags, "external_payment_confirmed": target == "successful"})
        return jsonify(result)
