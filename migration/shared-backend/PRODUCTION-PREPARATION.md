# Shared-hosting production preparation

This branch is not ready to serve production traffic. The currently deployed
staging entry point is read-only and uses an isolated test database.

Before enabling a production deployment:

1. Compare the three finder datasets with the VPS and preserve any contact
   messages. The committed finder snapshots are a workbook reconstruction,
   not an authoritative VPS export. The expanded scholarship research has
   not yet been imported.
2. Prepare a dedicated, empty MySQL database and an independent backup and
   rollback plan. `init-production-db.cjs` refuses a non-empty database and
   requires an explicit environment flag; it does not import existing data.
3. Provision an administrator privately with `provision-admin.cjs`. It
   refuses to promote an existing account. Set bootstrap credentials only
   through a secure private channel and remove the temporary password afterward.
4. Configure and verify the domain, email service, payment instructions,
   Cloudflare playback and any other existing private settings. Never commit
   credentials to this repository.
5. Point the route wrappers at `entry-production.cjs`, configure the public
   API origin and remove the staging no-index settings only for the actual
   production site. The production entry point remains disabled unless all
   required environment settings and the explicit enable flag are present.
6. Complete real browser and service tests before switching DNS. Preserve all
   unrelated DNS records, including mail and verification records, and verify
   the public website and API after the change. Keep the VPS available for
   rollback until a durable copy of its required data is verified elsewhere.

Next.js 15 is used in the existing staging build; review its support period and
the separate Next.js 16 trial before choosing a production release.
