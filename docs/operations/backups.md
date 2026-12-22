# Backups: owner checklist

Praavyo keeps records people rely on for life: results, certificates, journeys,
and now portfolio entries that the owners write themselves. A school can
re-issue a result, but nobody can re-create a student's self-added portfolio
entry. Backups are what protect them.

The switches are in the hosting dashboards, not in the code. Check each item
once, then again every three months.

## 1. MongoDB Atlas (the one live database)

- [ ] **Backups are on.** Atlas → your project → the cluster → *Backup*. Make sure
      continuous or snapshot backups are enabled. Some cluster tiers do not
      include Atlas backups; if yours does not, upgrade the tier, or run a
      scheduled `mongodump` from a trusted machine (step 4).
- [ ] **Retention covers mistakes found late.** Keep daily snapshots for at least
      30 days. Promotion undo lasts 30 days, and a wrong publish or deletion is
      often noticed weeks later.
- [ ] **Point-in-time restore, if your tier has it.** It lets you restore to the
      minute before a bad change, instead of to last night's snapshot.
- [ ] **Do one test restore.** Restore the latest snapshot into a *new, separate*
      cluster (never over the live one), connect with Compass, and spot-check:
      a school, its students, a published result, a certificate code.
      Then delete the test cluster.

## 2. Cloudflare R2 (logos, photos, uploads)

- [ ] Keep files when records change: the app never deletes media on read
      (see the media rule in project memory). Do not add lifecycle rules that
      expire objects in the media bucket.
- [ ] If R2 bucket versioning or a second-bucket copy is available on your plan,
      turn it on for the media bucket.

## 3. What a restore brings back

Everything is in the one database, including the newer collections:
`portfolioentries`, `retiredcertificatecodes` and `passwordresettokens`.
Password reset tokens are short-lived (removed automatically a day after
they expire), so a restore never brings back a usable reset link.

## 4. If Atlas backups are not available on your tier

Run from a trusted computer, never from the app servers:

```bash
mongodump --uri "<your Atlas connection string>" --gzip --archive=praavyo-YYYY-MM-DD.gz
```

Store the archive encrypted, off the computer (for example an encrypted drive
or a private bucket), and keep at least the last 30 days. The connection
string is a secret: never commit it or paste it into chat.

## 5. Email is part of recovery

"Forgot password" and portfolio verification send email. Make sure the live
deployment has a working email transport (`SMTP_HOST`/`SMTP_USER`/
`SMTP_PASSWORD`, or `RESEND_API_KEY`) and that `NEXTAUTH_URL` is the live
address, because emailed links are built from it.
