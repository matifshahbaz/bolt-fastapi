# Shared-hosting production preparation

A separate candidate site and MySQL database have been provisioned. Its finder
records exactly match a verified public export from the VPS. The expanded
scholarship research and 251 additional university programs remain separate.

Before enabling production:

1. Privately provision an administrator with `provision-admin.cjs`. It refuses
   to promote an existing account. Supply a temporary password securely and
   remove it from the environment afterward.
2. Configure and verify transactional email, Cloudflare video playback, payment
   instructions and any other private settings. Do not commit credentials.
3. Handle existing `api.shama.pk` requests, including cached clients, without
   relying on the VPS. Preserve unrelated DNS and email records.
4. Test browser and API flows, configure HTTPS, and confirm rollback. The current
   candidate remains read-only and no-index until the production flag and other
   required environment variables are supplied and the application is rebuilt.
