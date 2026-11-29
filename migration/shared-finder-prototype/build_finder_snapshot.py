"""Export only the public finder tables from an isolated SQLite test database."""
import argparse
import json
import sqlite3
from datetime import datetime
from pathlib import Path

TABLES = {
    "course_finder_listings": "courses.json",
    "university_programs": "universities.json",
    "scholarships": "scholarships.json",
}

def export(source: Path, target: Path) -> dict[str, int]:
    if not source.is_file():
        raise FileNotFoundError(source)
    target.mkdir(parents=True, exist_ok=True)
    counts: dict[str, int] = {}
    connection = sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    try:
        for table, name in TABLES.items():
            rows = [dict(row) for row in connection.execute(f"SELECT * FROM {table} ORDER BY id")]
            for row in rows:
                if table == "university_programs":
                    row["include_in_main_fee_filter"] = bool(row["include_in_main_fee_filter"])
                if row.get("created_at"):
                    row["created_at"] = datetime.fromisoformat(row["created_at"]).isoformat()
            (target / name).write_text(
                json.dumps(rows, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
            counts[table] = len(rows)
    finally:
        connection.close()
    return counts

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    print(json.dumps(export(args.source, args.target), sort_keys=True))
