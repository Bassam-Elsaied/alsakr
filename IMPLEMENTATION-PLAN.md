# ALSAKR implementation plan

Approved execution plan. Arabic is the default language. Products are display-only. The public chat is a floating widget. Production packaging targets Coolify. The default configurable currency is EGP.

## Phase 1 — Foundation

pnpm workspace, env validation, Docker Compose, Nginx gateway on port 8080, tracking docs, lint and typecheck scripts.

## Phase 2 — Schema and API foundation

Prisma schema, migrations, Nest modules, health checks, labeled demo seed. No commerce tables.

## Phase 3 — Authentication and permissions

Argon2id, hashed session cookies, CSRF, RBAC, audit log, one-time owner bootstrap, optional TOTP.

## Phase 4 — Design system and localization

Gold, ink, ivory, and white tokens. Cairo and Inter. `next-intl` with `/ar` and `/en`. Root redirects to `/ar`.

## Phase 5 — Admin CMS

Bilingual draft and publish for pages, homepage, products, categories, services, projects, previous work, gallery, media, settings, SEO, contacts, users, and audit.

## Phase 6 — Public website

Server-rendered corporate pages and a display-only catalog. Inquiry opens the chat widget. Homepage screenshots are captured on desktop and mobile before the remaining public pages are treated as final.

## Phase 7 — Live chat and presence

Floating guest widget, Redis presence, Socket.IO, PostgreSQL history, staff inbox. No public `/chat` page. Attachments stay off.

## Phase 8 — SEO and security

Canonical URLs, hreflang, sitemap, robots, structured data, security headers, rate limits, sanitization, noindex admin.

## Phase 9 — Tests

Unit, integration, Playwright, production builds, and recorded results.

## Phase 10 — Coolify

Production Compose, private Postgres and Redis, persistent volumes, health checks, backup and restore docs. No deploy, push, or DNS change.

## Out of scope

Cart, checkout, payments, orders, invoices, inventory, shipping, customer accounts, coupons, and paid chat services.
