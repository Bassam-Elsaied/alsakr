# ALSAKR progress

## Phase 1 — Foundation

Status: running locally.

Verified stable versions before install: Next.js 16.4.6, React 19.3.1, next-intl 4.16.2, NestJS 12.6.3, Prisma 7.10.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, ESLint 10.16.0, Zod 4.6.7, Socket.IO 4.8.4. Local Node is 22.16.0. Production images pin Node 24.23.0.

`pnpm install` completed after native builds were allowed in `pnpm-workspace.yaml`. Postgres is on 127.0.0.1:5433. Redis is on 127.0.0.1:6379. The root `.env` is gitignored.

## Phase 2 — Schema and API

Status: migrated and seeded.

`prisma migrate` applied `20261201104313_init`. Seed wrote labeled demo content in Arabic and English with EGP prices. Public home and product list return that content.

## Phase 3 — Auth

Status: login verified.

Bootstrap created the owner `admin@alsakr.local`. `POST /api/v1/auth/login` returns 201 and sets the staff and CSRF cookies. The password is only in gitignored `data/local-admin-password.txt`.

## Phase 4–6 — Web

Status: public interface redesigned and reviewed in the browser.

The homepage, catalog, service list, product detail, footer, and floating chat use the gold, ink, and ivory system with Lucide icons. The default mark is the geometric falcon in `assets/brand/`; the earlier JPEG is archived and is not served. Arabic remains the default. A 390px and a 1440px capture of `/ar` both report `scrollWidth` equal to the viewport. English `/en` mirrors the header. The admin desk uses a charcoal sidebar, real content counts, and a product table. The web typecheck passed after the redesign.

A device-emulated capture at 390×900 and 1440×1200 reports `scrollWidth` equal to `innerWidth` for `/ar`. The Arabic homepage shows the logo, navigation, both calls to action, and the floating chat control without horizontal clipping. Desktop is RTL: logo on the right, Arabic navigation, ivory background, gold rule.

Public pages now emit a canonical URL, Arabic and English alternates, and `x-default` pointing at Arabic. Product pages include Product and BreadcrumbList JSON-LD without availability or ratings. The homepage includes Organization data from CMS settings only.

## Phase 7 — Live chat

Status: persistence verified. Presence not yet exercised with a live staff socket.

Chat status is `offline` while no staff socket is connected. A visitor session, conversation, and message were stored, and a staff reply with the CSRF cookie returned 201. The visitor history then contained `VISITOR` and `STAFF`.

## Phase 8 — SEO and headers

Status: in progress.

`sitemap.ts` and `robots.ts` exist. Public responses send `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy`. Admin routes stay `noindex`. A strict Content-Security-Policy is not set yet because Next.js needs inline scripts.

## Phase 9 — Tests and builds

Status: unit checks passed earlier. Production builds are not re-run after the latest page changes.

Earlier in this session: typecheck passed, lint passed with warnings, and unit tests passed. Playwright is not set up. The production `next build` and API image build have not been repeated since the metadata changes.

## Phase 10 — Coolify files

Status: configured for `https://alsakrtech.com`, not deployed.

`docker-compose.yml` publishes the gateway on 8080 only. The web image build argument and runtime environment use `https://alsakrtech.com`. Nothing has been deployed, pushed, or pointed at DNS.
