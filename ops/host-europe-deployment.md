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
TITAN_SMTP_USER=...
TITAN_SMTP_PASSWORD=...
TITAN_SMTP_HOST=smtp.titan.email
CONTACT_SMTP_USER=...
CONTACT_SMTP_PASSWORD=...
CONTACT_SMTP_HOST=...
CONTACT_TO_EMAIL=...
NEXT_PUBLIC_GA_MEASUREMENT_ID=
```

`ADMIN_USER` and `ADMIN_PASSWORD` must be set. `/admin` fails closed if either is missing.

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
