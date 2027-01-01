# Host Europe deployment

PlanetHike runs as a self-contained Next.js Node app on Host Europe. SQLite and staged uploads live outside the public web root.

## Runtime

- Node.js 22
- Apache reverse proxy to `127.0.0.1:3000`
- HTTPS via Host Europe TLS, with `.htaccess` 301 from HTTP to HTTPS

## Environment

```
PLANETHIKE_DATA_DIR=/home/USER/planethike-data
PLANETHIKE_PUBLIC_ORIGIN=https://planethike.org
ADMIN_USER=...
ADMIN_PASSWORD=...
ADMIN_NOTIFY_EMAIL=mbanwie@gmail.com
MAIL_TRANSPORT=smtp
SMTP_HOST=mail.planethike.org
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=...
SMTP_PASSWORD=...
MAIL_FROM=PlanetHike <noreply@planethike.org>
SMTP_FALLBACK_HOST=
SMTP_FALLBACK_PORT=587
SMTP_FALLBACK_SECURE=false
CONTACT_TO_EMAIL=...
NEXT_PUBLIC_GA_MEASUREMENT_ID=
DKIM_DOMAIN=planethike.org
DKIM_SELECTOR=ph2027
DKIM_PRIVATE_KEY_PATH=/home/USER/planethike-data/dkim/ph2027.private
```

`ADMIN_USER` and `ADMIN_PASSWORD` must be set. `/admin` fails closed if either is missing.

Optional mail transports: set `MAIL_TRANSPORT=resend` with `RESEND_API_KEY`, or `MAIL_TRANSPORT=mailgun` with `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`. Default is SMTP through the Host Europe cPanel mailbox.

Every outbound message is written to the SQLite `mail_outbox` table first, then delivery is attempted without blocking the HTTP response. All SMTP sends share one in-process queue, so this app opens at most one SMTP connection at a time. Each connection is closed after use. The verification email and admin alert for the same registration therefore go out sequentially.

Host Europe's mail server can return plaintext `421 Too many concurrent SMTP connections from this IP address` when the shared VPS IP opens overlapping sessions. On port 465 that often appears as TLS `wrong version number`. Those 421 replies and connection failures (`ESOCKET`, `ECONNRESET`, `ETIMEDOUT`) are retryable. The mailer retries in-process with jittered waits of about 2s, 5s, 10s, 20s, and 30s, then hands the row to the persistent outbox schedule of 2m, 10m, 30m, and 2h. The Node process starts one in-process worker that ticks every 20s and sends due rows.

After that in-process backoff, optional fallback SMTP can be used:

- `SMTP_FALLBACK_HOST` — defaults to `SMTP_HOST` when empty
- `SMTP_FALLBACK_PORT=587`
- `SMTP_FALLBACK_SECURE=false` — STARTTLS; the mailer sets `requireTLS` when secure is false

Fallback is not used on alternating attempts. DKIM signing stays the same on both endpoints.

Flush due outbox rows manually or from cron:

```
node --import tsx scripts/flush-mail-outbox.mjs
```

`/admin` shows pending and failed outbox counts, plus the last 10 failures with kind and error code only.

### SPF and DKIM for `noreply@planethike.org`

Align authentication with the Host Europe mailbox that sends as `MAIL_FROM`:

1. SPF: in the `planethike.org` DNS zone, keep a single SPF TXT record and `include` the Host Europe mail server mechanism shown in cPanel (typically the host from Email Deliverability / Mail Client Configuration). Do not add a second SPF record.
2. DKIM: generate a 2048-bit RSA key on the VPS and publish the public key. Recommended selector: `ph2027`.

```
mkdir -p /home/USER/planethike-data/dkim
chmod 750 /home/USER/planethike-data/dkim
openssl genrsa -out /home/USER/planethike-data/dkim/ph2027.private 2048
chmod 640 /home/USER/planethike-data/dkim/ph2027.private
openssl rsa -in /home/USER/planethike-data/dkim/ph2027.private -pubout -outform PEM
```

Publish DNS `TXT ph2027._domainkey.planethike.org` as `v=DKIM1; k=rsa; p=...` using the base64 body of the public key with PEM headers, footers, and line breaks removed.

Set `DKIM_DOMAIN=planethike.org`, `DKIM_SELECTOR=ph2027`, and `DKIM_PRIVATE_KEY_PATH` to the private key path. The Node process reads the key at startup. If the file is unreadable, mail still sends unsigned and a structured log line is written.

cPanel Email Deliverability DKIM can stay enabled for mailbox clients. Application SMTP signing uses the `ph2027` selector above.
3. Confirm the visible From domain is `planethike.org` so SPF, DKIM, and DMARC align with `noreply@planethike.org`.

## First start

1. Create `/home/USER/planethike-data` with mode `750`. Do not place it under `public_html` or `public/`.
2. Copy the repository, including `db/schema.sql`, `lib/`, `app/`, and `.htaccess`.
3. `npm ci`
4. `npm run build`
5. Start the Node process: `npm run start -- --hostname 127.0.0.1 --port 3000`
6. Point the site document root at this repository (or copy `.htaccess` into the Apache vhost root) so HTTP is redirected to HTTPS and unmatched requests proxy to Node.
7. Keep `data/.htaccess` (`Require all denied`) if a data directory remains inside the project tree.

The first request creates `planethike.sqlite` in `PLANETHIKE_DATA_DIR` and seeds Berlin, London, Paris, Málaga, New York, Cape Town, Sydney and Dubai.

## Admin and hosts

- Super Admin: `https://planethike.org/admin` with HTTP Basic Auth
- Issue a per-city magic link from `/admin`
- City Host: `https://planethike.org/host/<city-slug>?token=...`

Approved images are written to `public/uploads/cities/<slug>/`. Pending uploads stay in `PLANETHIKE_DATA_DIR/staging/`.

## Backups

Back up `PLANETHIKE_DATA_DIR/planethike.sqlite` and `public/uploads/cities/`.
