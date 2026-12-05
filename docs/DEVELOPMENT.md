# Local development

Arabic is the default public language. Product prices use EGP unless a product sets another ISO currency. The catalog is display-only.

## Services

Start PostgreSQL 17.6 and Redis 7.4.2 on localhost only:

```sh
docker compose -f docker-compose.dev.yml up -d
```

Copy `.env.example` to `.env` at the repository root. Generate `SESSION_SECRET`, `CSRF_SECRET`, and `INTERNAL_REVALIDATE_SECRET` with at least 32 characters. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` before the first staff bootstrap. Do not commit `.env`.

Install dependencies with pnpm 12.25.1, then:

```sh
pnpm --filter @alsakr/config build
pnpm --filter @alsakr/contracts build
pnpm --filter @alsakr/api db:generate
pnpm --filter @alsakr/api db:migrate:dev
pnpm --filter @alsakr/api db:seed
pnpm admin:bootstrap
pnpm dev
pnpm dev:worker
```

The site is http://localhost:3000/ar. The API is http://127.0.0.1:3001. Socket.IO in local development connects to `NEXT_PUBLIC_REALTIME_ORIGIN` (http://127.0.0.1:3001) because the Next.js dev server does not upgrade WebSocket proxies. Cookies are shared across localhost ports.

Demo content is labeled in both locales and uses the fixed demo image. It is not a statement of company facts.

## Checks

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
