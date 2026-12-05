# Coolify deployment

This file describes the production Compose layout. It does not deploy anything.

Coolify should build `docker-compose.yml` from the repository and own TLS plus the public domain. The gateway container listens on port 8080 only. Postgres and Redis have no published ports. Do not add host ports 80 or 443, and do not point DNS until that change is explicitly approved.

## Required environment

Set these in Coolify, not in Git:

- `POSTGRES_PASSWORD`
- `PUBLIC_BASE_URL` (https://alsakrtech.com when the domain is approved)
- `SESSION_SECRET`
- `CSRF_SECRET`
- `INTERNAL_REVALIDATE_SECRET`
- `DEFAULT_CURRENCY=EGP`
- `COMPANY_TIMEZONE=Africa/Cairo`
- `COOKIE_SECURE=true` is fixed by the Compose file for production
- optional Turnstile and SMTP values

`APP_ENV=production` is set by Compose. Leave `NEXT_PUBLIC_REALTIME_ORIGIN` empty so the browser uses the public origin and Nginx upgrades `/socket.io/`.

## What persists

Named volumes `pgdata`, `redisdata`, and `media` must survive redeploys. Do not remove them during a normal release. The `migrate` service runs `prisma migrate deploy` once and the API starts only after it succeeds.

## Health

- API liveness: `/health/live`
- API readiness: `/health/ready`
- Public site: gateway port 8080

After the first boot, run the staff bootstrap inside the API container with `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` set only for that command. The command refuses to replace an existing user.
