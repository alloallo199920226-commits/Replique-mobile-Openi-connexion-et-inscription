"""Purchased-product income and once-only milestone rewards. No external payments."""
import re
import threading
import time
from datetime import datetime, timezone
from .db import transaction, row, rows, lock, ledger


def team_members(conn, user_id):
    return rows(conn, """WITH RECURSIVE team AS (
        SELECT id,1 AS level,ARRAY[id] AS path FROM op_users WHERE sponsor_id=%s
        UNION ALL SELECT u.id,t.level+1,t.path||u.id FROM op_users u
        JOIN team t ON u.sponsor_id=t.id WHERE t.level<3 AND NOT u.id=ANY(t.path)
        ) SELECT id,level FROM team""", (user_id,))


def tasks_for(conn, user_id):
    members = team_members(conn, user_id)
    ids = [m["id"] for m in members]
    direct = [m["id"] for m in members if m["level"] == 1]
    investors = row(conn, "SELECT count(DISTINCT user_id) AS n FROM op_purchases WHERE user_id=ANY(%s::uuid[])", (direct,))["n"]
    volume = int(row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_purchases WHERE user_id=ANY(%s::uuid[])", (ids,))["n"])
    purchases = rows(conn, "SELECT snapshot FROM op_purchases WHERE user_id=%s", (user_id,))
    tiers = set()
    for p in purchases:
        match = re.search(r"\bVIP\s*([0-9]+)\b", p["snapshot"].get("name", ""), re.I)
        if match:
            tiers.add(int(match[1]))
    result = []
    for target, reward in ((3, 800), (10, 2000), (30, 4000)):
        result.append({"id": f"investors-{target}", "label": f"Invitez {target} investisseurs de niveau 1 pour obtenir : FCFA {reward:,}",
                       "current": investors, "target": target, "reward": reward, "unit": "investors"})
    for tier, reward in ((4, 300), (5, 650), (6, 1500), (7, 3500)):
        result.append({"id": f"vip-{tier}", "label": f"Achetez le produit [VIP{tier} Shokz OpenRun {tier}] pour obtenir : FCFA {reward:,}",
                       "current": int(tier in tiers), "target": 1, "reward": reward, "unit": "purchase"})
    for target, reward in ((300000, 400), (700000, 800), (1500000, 2000), (4000000, 5000)):
        result.append({"id": f"team-{target}", "label": f"Investissement de l’équipe de {target:,} pour obtenir : FCFA {reward:,} (versement unique)",
                       "current": volume, "target": target, "reward": reward, "unit": "FCFA"})
    return result


def settle_rewards(conn, user_id, now=None):
    """All writers take this account lock; unique ledger references are the backstop."""
    lock(conn, f"account:{user_id}")
    user = row(conn, "SELECT blocked,banned FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
    if not user or user["blocked"] or user["banned"]:
        return
    now = now or datetime.now(timezone.utc)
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
    for task in tasks_for(conn, user_id):
        if task["current"] >= task["target"]:
            reference = f"task:{user_id}:{task['id']}"
            if not row(conn, "SELECT id FROM op_ledger WHERE reference=%s", (reference,)):
                ledger(conn, user_id, "task", task["reward"], reference, task["label"], {"task_id": task["id"]})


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
