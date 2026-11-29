# Shared-hosting migration prototype

Work in progress; this is not a production-ready backend and must not be used for a live cutover.

The route prototype responds to the three public finder endpoints using read-only JSON snapshots. It does not implement accounts, contact messages, enrolments, payments, email, or video integrations. For use in a staging experiment, copy `route.js` to `app/api/v1/[finder]/route.js` with the generated `data` directory alongside it. The current isolated staging branch disables requests to the live API and marks pages noindex.

`build_finder_snapshot.py` exports only the three finder tables from an isolated SQLite database using read-only access. An isolated test database was populated using the existing source importers and local workbooks; it produced 263 courses, 1,012 university-program rows and 10 placeholder scholarships. These are not verified copies of the live VPS database. Do not commit or expose user records, payment proofs, contact messages, database backups or secrets.

Next steps: restore the working environment; compare the live public catalogue and contact data securely; implement the remaining backend functions for the target host; run full security and functional tests; and only after verification switch production DNS and release the VPS.
