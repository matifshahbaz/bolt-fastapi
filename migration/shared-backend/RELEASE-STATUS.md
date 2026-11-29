# Production release candidate — not yet live

The candidate is deployed to a temporary Hostinger domain in read-only,
no-index mode. The live shama.pk domain remains on the VPS.

- A separate MySQL database has been initialized. Synthetic account, reset,
  contact, manual-payment and course-progress checks passed against it; their
  test records were removed. No real payment or email was sent.
- The three public finder datasets match the VPS export fingerprints exactly.
- The additional 251 university programs in the workbook-derived test data
  are preserved separately and are not included in the current live snapshot.
- The contact-message file was not found at the expected VPS path; accounts
  and payments were described as test data by the site owner.

Before changing the live domain, privately provision an administrator, configure
and test email, video playback, payment instructions, contact storage and account
flows; handle existing `api.shama.pk` clients; verify HTTPS and DNS including
unrelated email and verification records; preserve a durable rollback.

Until the explicit production flag is enabled with the required services,
the API forces read-only mode and the site sends no-index headers. Do not
commit credentials or user records to this repository.
