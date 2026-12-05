# Testing

Unit tests live next to the packages they cover:

- `packages/config/src/env.spec.ts`
- `packages/contracts/src/contracts.spec.ts`
- `apps/api/src/security/sanitize.spec.ts`
- `apps/api/src/modules/presence/aggregate.spec.ts`

Run them with `pnpm test`. Lint with `pnpm lint` and typecheck with `pnpm typecheck`. Production bundles are `pnpm --filter @alsakr/api build` and `pnpm --filter @alsakr/web build`.

Browser checks use the running site at `/ar` and `/en`, including a desktop and mobile homepage screenshot before the remaining public pages are treated as final. Staff login, publish, contact, and the floating chat widget are exercised against the real API, PostgreSQL, and Redis. Guest image attachments stay disabled.
