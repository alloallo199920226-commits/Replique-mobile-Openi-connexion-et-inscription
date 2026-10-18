"""Apply versioned migrations to DEVELOPMENT only; never run on server startup."""
import os
from pathlib import Path
import psycopg


def main():
    if os.getenv("REPLIT_DEPLOYMENT") == "1" or os.getenv("NODE_ENV") == "production":
        raise SystemExit("Production migrations are managed by Publish, not this script.")
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS op_schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())")
        conn.commit()
        for path in sorted((Path(__file__).parent / "migrations").glob("*.sql")):
            if conn.execute("SELECT name FROM op_schema_migrations WHERE name=%s", (path.name,)).fetchone():
                continue
            conn.execute(path.read_text())
            conn.execute("INSERT INTO op_schema_migrations(name) VALUES(%s)", (path.name,))
            conn.commit()
            print(f"Applied {path.name}")


if __name__ == "__main__":
    main()
