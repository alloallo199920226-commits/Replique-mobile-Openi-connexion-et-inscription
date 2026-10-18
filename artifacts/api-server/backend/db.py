"""Small, explicit transaction boundary. No DDL runs at server startup."""
import os
from contextlib import contextmanager
from uuid import uuid4
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


def uid():
    return str(uuid4())


@contextmanager
def transaction():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        yield conn


def row(conn, sql, args=()):
    return conn.execute(sql, args).fetchone()


def rows(conn, sql, args=()):
    return conn.execute(sql, args).fetchall()


def lock(conn, key):
    conn.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))", (str(key),))


def balance(conn, user_id):
    return int(row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_ledger WHERE user_id=%s", (user_id,))["n"])


def ledger(conn, user_id, kind, amount, reference, label, metadata=None):
    conn.execute(
        "INSERT INTO op_ledger(id,user_id,kind,amount,reference,label,metadata) VALUES(%s,%s,%s,%s,%s,%s,%s)",
        (uid(), user_id, kind, amount, reference, label, Jsonb(metadata or {})),
    )
