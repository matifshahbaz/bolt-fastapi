# Production release candidate — not deployed

This branch contains the shared-hosting backend and the verified public finder
data. It is not ready to serve production traffic until the following are done:

- Create and initialize a separate MySQL database, and provision an administrator
  privately. Never put passwords or other private settings in this repository.
- Configure and test transactional email, video playback, payment instructions,
  public and admin account flows, and contact-message storage.
- Review DNS, SSL, email and the existing `api.shama.pk` endpoint. Existing
  clients may still request that hostname, so it must be handled before the VPS
  is freed. Do not alter unrelated DNS records.
- Verify public browser and API flows, preserve a durable backup and plan rollback.

The API entry point remains disabled unless the production environment explicitly
enables it and supplies the required database, admin, email and video settings.
The previous VPS data export fingerprints are checked in every build. The extra
251 university programs from the test workbook are intentionally not published
by this candidate; they remain available for separate review.
