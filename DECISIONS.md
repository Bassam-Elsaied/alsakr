# ALSAKR decisions

These are implementation choices inside the approved scope. They do not add commerce features or change the public information architecture.

## 2026-12-05

- The approved public origin is `https://alsakrtech.com`. Coolify terminates TLS and forwards to the gateway on port 8080. `www.alsakrtech.com` redirects to the apex. Production rejects a non-https `PUBLIC_BASE_URL`. The web image receives that origin as a build argument and as a runtime variable.

## 2026-12-01

- Default product currency is `EGP`, stored on each product and as the company default. Staff can change either value in the dashboard. The earlier plan note that used ISO code `XXX` is superseded by the approved instruction to use EGP.
- Demo catalog prices are labeled as demo copy in both languages. No phone number, address, client, certification, or statistic is seeded.
- Prisma stays on 7.10.1. The npm `latest` tag is Prisma 8.0.0-rc, which is not a stable release.
- Next.js is 16.4.6. The 16.5 line is still a release candidate.
- NestJS core packages are 12.6.3. `@nestjs/swagger` 12.1.3 and `@nestjs/config` 12.1.1 are the current 12.x releases and declare Nest 12 peers.
- TypeScript is 5.9.3. TypeScript 7.0.2 is published, and `@typescript-eslint` 8.74 plus `openapi-typescript` 7 do not accept it.
- ESLint is 10.16.0. `eslint-config-next` 16.4.6 accepts ESLint 9 or newer, and `typescript-eslint` 8.74 accepts ESLint 10 with TypeScript below 6.1.
- Tailwind CSS is 4.3.5, matching the Next.js 16 Tailwind 4 line.
- React is 19.3.1. `next-intl` is 4.16.2 and declares a Next.js 16 peer.
- Docker runtime images are pinned to Node `24.23.0`, PostgreSQL `17.6`, Redis `7.4.2`, and Nginx `1.28.0` when those tags pull successfully.
- The API runs as ESM because NestJS 12 and the Prisma 7 client are ESM-first. Relative imports use `.js` specifiers. Development compiles with `tsc` before `node --watch`, because `tsx` does not emit decorator metadata and Nest cannot inject constructors without it.
- The worker is a second entrypoint of the API image (`dist/worker.js`). It shares the domain modules. Compose still runs a separate `worker` service. `apps/worker` delegates to that entrypoint.
- Shared Zod schemas in `@alsakr/contracts` are the request contract. A small Zod pipe rejects unknown fields. OpenAPI is generated from those schemas.
- Draft columns and published snapshot columns live on the same translation row. Public reads require `status = PUBLISHED` and a null `archivedAt`. Publishing one locale copies the draft into the snapshot inside one transaction.
- Chat assignment is a shared inbox. `chat.view` can read every conversation. Assignment is metadata, not an access filter.
- Guest chat attachments stay disabled.
- TOTP enrollment exists. `MFA_REQUIRED_FOR_PRIVILEGED` defaults to false until the operator turns it on.
- Turnstile is enforced only when both keys are set. Otherwise contact and chat use a honeypot and Redis rate limits.
- Password reset email is sent only when SMTP is complete. An owner can set another staff password from the users screen.
- Presence uses Redis leases with a 15-second heartbeat, a 45-second TTL, and a 5-second reconciliation loop. Redis errors return `unknown`, never `online`.
- Business hours are informational unless `presencePolicy` is changed later. The default is `CONNECTION_ONLY`.
- The rendered JPEG falcon is archived at `assets/archive/original-logo.jpeg` and is not used in the site. The default identity is the flat geometric falcon in `assets/brand/`. Staff can still replace the displayed logo with an uploaded image from company settings.
- Local development on this machine uses Node v22.16.0, which satisfies the Prisma 7.10.1, Vitest 5, and ESLint 10 engine ranges (`^22.12` / `^22.13`). Production images use Node 24.23.0.
- Prisma config is `apps/api/prisma.config.ts`. Prisma 7 reads that filename. The database URL stays out of `schema.prisma`.
- Root `.env` is the only local secret file. The API, Prisma, seed, and bootstrap load it explicitly. Next.js reads the same file from `next.config.ts` and does not override variables already set by Coolify.
- Local Socket.IO uses `http://localhost:3001`, the same host as the site on port 3000, so the staff and visitor cookies are sent. `127.0.0.1` is a different host and would drop those cookies. Production leaves `NEXT_PUBLIC_REALTIME_ORIGIN` empty so Nginx on port 8080 upgrades `/socket.io/` on the public origin.
- Public pages are server-rendered on each request for the first release. The image build does not need a running API. The revalidation route remains for a later cache window.
- Image processing runs in the upload request with Sharp. The outbox worker is a two-second poller in the API worker process. BullMQ stays installed for a later move of those jobs; it is not on the request path yet.
- Password-reset mail is recorded and redacted by the worker. Mail is not sent until an SMTP transport is added. Staff password changes in the users screen are the supported path.
- The production gateway listens on container port 8080 and does not publish a host port. Coolify's proxy reaches that port on the Docker network. Postgres and Redis publish no host ports. Local development publishes them on 127.0.0.1. This machine already listens on 5432, so the local Postgres container is published on 5433. The database inside the container is still port 5432.
- pnpm 12 ignores `onlyBuiltDependencies`. Native builds are allowed explicitly with `allowBuilds` in `pnpm-workspace.yaml` for Prisma, Sharp, esbuild, SWC, Argon2, and the small packages they pull in.
- next-intl `alternateLinks` is off. Page metadata owns canonical, `hreflang`, and `x-default`, and `x-default` is the Arabic URL. The middleware’s own `Link` header pointed `x-default` at an unprefixed path.
- Public responses send `nosniff`, a strict referrer policy, `SAMEORIGIN`, and a camera/microphone/geolocation lock. Content-Security-Policy waits until Next.js inline scripts can use a nonce.
- The public and admin redesign is presentation only. It uses the existing palette, Lucide icons, and CMS data. It does not change the database or API contracts. The demo product image is still labeled DEMO; it now places the supplied logo inside that fixture so the catalog is not an empty frame. The chat composer shows a sending state only while the request is in flight. There is no typing indicator, because the API does not emit one.
