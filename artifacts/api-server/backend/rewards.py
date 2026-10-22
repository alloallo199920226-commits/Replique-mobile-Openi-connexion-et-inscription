"""Owned-product income and once-only milestone rewards. No external payments."""
import re
import threading
import time
from datetime import datetime, timezone
from .db import transaction, row, rows, lock, ledger
from .errors import require


def team_members(conn, user_id):
    return rows(conn, """WITH RECURSIVE team AS (
        SELECT id,1 AS level,ARRAY[id] AS path FROM op_users WHERE sponsor_id=%s
        UNION ALL SELECT u.id,t.level+1,t.path||u.id FROM op_users u
        JOIN team t ON u.sponsor_id=t.id WHERE t.level<3 AND NOT u.id=ANY(t.path)
        ) SELECT id,level FROM team""", (user_id,))


def tasks_for(conn, user_id):
    # Immutable purchase snapshots survive later catalogue edits/deletions.
    # Administrative VIP grants, registrations and deposits are not VIP purchases.
    purchases = rows(conn, """SELECT p.user_id,p.snapshot FROM op_purchases p
        JOIN op_users u ON u.id=p.user_id
        WHERE (p.user_id=%s OR u.sponsor_id=%s) AND p.client_request_id IS NOT NULL""",
        (user_id, user_id))
    investors, tiers = set(), set()
    for purchase in purchases:
        match = re.search(r"\bVIP\s*([1-9][0-9]*)\b", purchase["snapshot"].get("name", ""), re.I)
        if not match:
            continue
        if str(purchase["user_id"]) == str(user_id):
            tiers.add(int(match[1]))
        else:
            investors.add(str(purchase["user_id"]))
    result = []
    for target, reward in ((3, 1000), (10, 3000), (30, 10000)):
        result.append({"id": f"investors-{target}", "label": f"Invitez {target} investisseurs de niveau 1",
                       "current": len(investors), "target": target, "reward": reward, "unit": "investors"})
    for tier, reward in ((4, 500), (5, 1000), (6, 2500), (7, 5000), (8, 10000), (9, 20000)):
        result.append({"id": f"vip-{tier}", "label": f"Achetez le produit VIP{tier}",
                       "current": int(tier in tiers), "target": 1, "reward": reward, "unit": "purchase"})
    return result


def settle_rewards(conn, user_id, now=None):
    """All writers take this account lock; unique ledger references are the backstop."""
    lock(conn, f"account:{user_id}")
    user = row(conn, "SELECT blocked,banned FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
    if not user or user["blocked"] or user["banned"]:
        return
    now = now or datetime.now(timezone.utc)
    # Activate existing still-valid grants lazily. This works with Publish's
    # schema-only sync too; it must not depend on a production SQL backfill.
    conn.execute("""UPDATE op_vip SET income_enabled=true
        WHERE user_id=%s AND NOT income_enabled AND revoked_at IS NULL AND expires_at>%s""", (user_id, now))
    # Legacy/imported rows are not purchases made through the authorized purchase flow.
    for p in rows(conn, "SELECT * FROM op_purchases WHERE user_id=%s AND client_request_id IS NOT NULL", (user_id,)):
        data = p["snapshot"]
        daily, duration = int(data.get("daily_income", 0)), int(data["duration_days"])
        due = max(0, min(duration, int((now - p["created_at"]).total_seconds() // 86400)))
        if daily and due > p["income_days"]:
            ledger(conn, user_id, "product_income", daily * (due - p["income_days"]),
                   f"product-income:{p['id']}:{due}", f"Revenus {data['name']}",
                   {"purchase_id": str(p["id"]), "from_day": p["income_days"] + 1, "through_day": due})
            conn.execute("UPDATE op_purchases SET income_days=%s WHERE id=%s", (due, p["id"]))
    # Grants earn their own snapshot income, but remain distinct from purchases:
    # they must never qualify for purchase missions or referral commissions.
    for grant in rows(conn, "SELECT * FROM op_vip WHERE user_id=%s AND income_enabled", (user_id,)):
        data = grant["snapshot"]
        daily, duration = int(data.get("daily_income", 0)), int(data["duration_days"])
        end = min(now, grant["expires_at"], grant["revoked_at"] or now)
        due = max(0, min(duration, int((end - grant["created_at"]).total_seconds() // 86400)))
        if daily and due > grant["income_days"]:
            ledger(conn, user_id, "product_income", daily * (due - grant["income_days"]),
                   f"vip-income:{grant['id']}:{due}", f"Revenus {data['name']}",
                   {"vip_id": str(grant["id"]), "from_day": grant["income_days"] + 1, "through_day": due})
            conn.execute("UPDATE op_vip SET income_days=%s WHERE id=%s", (due, grant["id"]))


def claim_task(conn, user_id, task_id):
    """Explicit once-only claim, serialized with every other account writer."""
    lock(conn, f"account:{user_id}")
    user = row(conn, "SELECT blocked,banned FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
    require(user and not user["blocked"] and not user["banned"], "Compte bloqué ou banni.", 403)
    task = next((t for t in tasks_for(conn, user_id) if t["id"] == task_id), None)
    require(task, "Mission introuvable.", 404)
    reference = f"task:{user_id}:{task_id}"
    # Old automatic credits count as claimed. Never reprice or repay them.
    if not row(conn, "SELECT id FROM op_ledger WHERE reference=%s", (reference,)):
        require(task["current"] >= task["target"], "L’objectif de cette mission n’est pas encore atteint.", 409, "mission_incomplete")
        ledger(conn, user_id, "task", task["reward"], reference, task["label"], {"task_id": task_id})
    return task_status(conn, user_id)


def task_status(conn, user_id):
    settle_rewards(conn, user_id)
    entries = rows(conn, "SELECT metadata->>'task_id' AS id,amount FROM op_ledger WHERE user_id=%s AND kind='task'", (user_id,))
    completed = {e["id"] for e in entries}
    return {"total": sum(e["amount"] for e in entries),
            "items": [{**t, "completed": t["id"] in completed} for t in tasks_for(conn, user_id)]}


def settle_related(user_id):
    # Separate transactions, never hold a child's account while locking a sponsor.
    with transaction() as conn:
        ids, parent = [str(user_id)], row(conn, "SELECT sponsor_id FROM op_users WHERE id=%s", (user_id,))
        for _ in range(3):
            if not parent or not parent["sponsor_id"] or str(parent["sponsor_id"]) in ids:
                break
            ids.append(str(parent["sponsor_id"]))
            parent = row(conn, "SELECT sponsor_id FROM op_users WHERE id=%s", (parent["sponsor_id"],))
    for account_id in ids:
        with transaction() as conn:
            settle_rewards(conn, account_id)


def reward_loop():
    while True:
        time.sleep(60)
        try:
            # Process all accounts in bounded keyset batches, not just active browsers.
            cursor = "00000000-0000-0000-0000-000000000000"
            while True:
                with transaction() as conn:
                    users = rows(conn, "SELECT id FROM op_users WHERE id>%s AND NOT blocked AND NOT banned ORDER BY id LIMIT 100", (cursor,))
                if not users:
                    break
                for user in users:
                    with transaction() as conn:
                        settle_rewards(conn, user["id"])
                cursor = str(users[-1]["id"])
        except Exception:
            # Never log bodies, PII, payment references, DB strings or credentials.
            from .app import app
            app.logger.error("reward_reconciliation_failed")


def start_reward_reconciler():
    threading.Thread(target=reward_loop, name="reward-reconciler", daemon=True).start()
