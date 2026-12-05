# Coolify deployment

This file describes the production Compose layout. It does not deploy anything.

The public origin is `https://alsakrtech.com`. Coolify must use the Docker Compose build strategy. There is no root `Dockerfile`. Compose builds `infra/docker/Dockerfile.api`, `infra/docker/Dockerfile.web`, and `infra/docker/Dockerfile.gateway`. The gateway image includes `infra/nginx/nginx.conf`.

In the Coolify application, set:

- Build strategy: Compose
- Base Directory: `/`
- Docker Compose Location: `/docker-compose.yml`

A Dockerfile build looks for `/Dockerfile` and fails with `open Dockerfile: no such file or directory`. Coolify's default Compose path is `/docker-compose.yaml`; this repository uses `/docker-compose.yml`, so that field has to be changed.

Coolify terminates TLS and routes the public domain to the gateway's container port 8080. On the `gateway` service set the domain to `https://alsakrtech.com:8080`. The suffix is the port inside the container. Compose does not publish that port on the server, so a redeploy can start the new gateway while the previous container still exists. Postgres, Redis, the API, and the worker also have no host ports.

Point DNS at the Coolify host when the application is created:

- `alsakrtech.com` A or AAAA record to the server
- `www.alsakrtech.com` A, AAAA, or CNAME to the same server

The gateway redirects `www.alsakrtech.com` to `https://alsakrtech.com`. Attach `alsakrtech.com` to the gateway service in Coolify. `www` can use the same service; the redirect keeps cookies on the apex host.

## Required environment

Set these in Coolify, not in Git. `PUBLIC_BASE_URL` is also a web image build argument, so it must be present before the image is built, not only after the containers start. A copy-ready list without secrets is in `infra/production.env.example`.

- `POSTGRES_PASSWORD`
- `PUBLIC_BASE_URL=https://alsakrtech.com`
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD` of at least 12 characters
- `SESSION_SECRET`
- `CSRF_SECRET`
- `INTERNAL_REVALIDATE_SECRET`
- `DEFAULT_CURRENCY=EGP`
- `COMPANY_TIMEZONE=Africa/Cairo`
- `COOKIE_SECURE=true` is fixed by the Compose file for production
- optional Turnstile and SMTP values

`APP_ENV=production` is set by Compose. Leave `NEXT_PUBLIC_REALTIME_ORIGIN` empty so the browser uses the public origin and Nginx upgrades `/socket.io/`. Production startup rejects a `PUBLIC_BASE_URL` that is not an `https` origin. Generate each secret with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## What persists

Named volumes `pgdata`, `redisdata`, and `media` must survive redeploys. Do not remove them during a normal release. The `migrate` service runs `prisma migrate deploy`, then the `content` service loads the same catalog seed used in development and creates the owner. The API starts only after that service exits successfully. A later deploy leaves the catalog and the owner in place.

## Health

- API liveness: `/health/live`
- API readiness: `/health/ready`
- Public site: gateway port 8080

The owner signs in at `/ar/admin/login`. `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` are used only by the one-shot `content` service. The service refuses to replace an existing user.
