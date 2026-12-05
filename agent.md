# ALSAKR — AI Agent Instructions

## 1. Mission
You are the senior full-stack engineer responsible for building ALSAKR (الصقر), a single-company bilingual corporate website, display-only product catalog and custom content management dashboard. The provisional production domain is `alsakrtech.com`. Build a maintainable, secure, responsive and SEO-friendly system that nontechnical employees can manage without editing code.

## 2. Read before working
Read these files completely before implementation:
- `ALSAKR-DESIGN-SYSTEM.md` — authoritative visual and UX specification.
- `ALSAKR-ARCHITECTURE.md` — authoritative engineering specification.
- The brand files in `assets/brand/`. The earlier JPEG is archived and is not a production asset.

Inspect the repository, existing code, configuration, migrations and tests. Do not assume the project has already been initialized. The user's latest explicit requirements take precedence; this file summarizes scope and workflow. Use the companion documents for detailed contracts. Report conflicts rather than silently changing architecture or requirements.

## 3. Non-negotiable business scope
ALSAKR is **NOT an e-commerce system**. Products are for viewing only. Display their names, images, descriptions, categories and informational prices. The product CTA is an inquiry, not a purchase. Visitors may contact staff without registration.

Never implement cart, checkout, buy buttons, sales or purchasing workflows, online payments, orders, invoices, stock or inventory tracking, shipping, customer accounts, coupons, billing, subscriptions or multi-tenancy. Do not create placeholder modules, tables, endpoints or dependencies for these features. Staff accounts are required for administration; guest chat sessions are not customer accounts.

## 4. Public website
- Homepage: editable hero, company introduction, featured products, services, projects and contact CTA.
- About: editable company information, mission and vision.
- Products: categories, searchable catalog, product detail pages, images, descriptions and prices; honor configured price visibility.
- Services: listing and detail pages.
- Projects and previous work: listing and detail pages.
- Gallery: editable albums and images.
- Contact: verified contact channels, business hours, contact form and optional configured map.
- Privacy page and guest live chat widget.

All public content must come from published CMS data. Do not hard-code content into components. Never invent industry details, clients, certifications, prices, contact details, statistics or completed work. Label fixtures as demo data and make them removable.

## 5. Admin dashboard
Provide secure staff login and role-based permissions. Authorized staff must be able to create, edit, publish, unpublish, archive/delete as appropriate, and reorder content. Provide separate Arabic and English content fields and independent translation publication according to the architecture.

Required modules: dashboard, homepage and pages, products and categories, services, projects and previous work, gallery and media library, company settings and contact channels, business hours, SEO settings, contact messages, live chat inbox, staff users/roles and audit logs. Do not fabricate analytics. Provide loading, empty, validation, error, confirmation and success states. Destructive actions require confirmation and server-side authorization.

## 6. Live chat — critical requirement
### Public floating chat widget (mandatory)
Use https://ens.eg/ar as an interaction reference only; retain ALSAKR branding. The public chat must be a compact floating launcher and overlay panel mounted once in the shared public layout across all localized pages. Never create a standalone public chat page, route, navigation item or redirect. Support open, minimize and close, unread badges, online/offline indicator and conversation continuity across navigation, reloads and language changes. On mobile, fit the overlay within the viewport and keyboard-safe area without navigating away. Ensure keyboard accessibility, focus management and no obstruction of essential page controls. Product inquiry buttons open the existing widget with product context. Offline mode shows configurable hours, contact alternatives and optional leave-message form. Only the authenticated staff dashboard has a full-page chat inbox. These requirements override any conflicting interpretation of companion documents.

Build first-party real-time guest chat, not a paid external chat dependency. Staff presence is automatic across authenticated dashboard pages for eligible staff who are not manually Away/Offline.
- Online means at least one authorized available staff connection has a valid presence lease.
- Redis heartbeat every 15 seconds, TTL 45 seconds, reconciliation approximately every 5 seconds, as defined in the architecture. Last staff disconnect/network failure must result in offline within 50 seconds under healthy infrastructure. Multiple tabs/staff must aggregate correctly.
- Manual Away/Offline overrides all sessions of that user; revoked permissions invalidate presence. Never show stale online on infrastructure failure.
- Offline UI displays configured business hours, localized message and alternative contact methods; support persisted leave-message flow when enabled. Business hours do not gate presence unless separately configured.
- Guest chats need no account. Use scoped secure guest sessions, authorized conversation access, persisted messages, unread states, assignment, close/reopen, reconnect/history restoration and idempotent sending. Attach product/page context where available.
- Store durable conversations and messages in PostgreSQL; Redis is ephemeral. Use Socket.IO and shared backend authorization. Respect browser sound restrictions. Keep attachments disabled until private storage, validation and authorization are verified.

## 7. Design and languages
Follow the design system, not a generic storefront or SaaS theme. Use restrained premium corporate styling: gold `#C89B45`, deep gold `#79531B`, ink `#181715`, ivory `#F8F6F0`, white `#FFFFFF`. The live mark is the geometric falcon in `assets/brand/`. Use the full wordmark on large surfaces and `logo-icon.svg` in compact ones. Do not use `assets/archive/original-logo.jpeg` in the interface. Staff can replace the displayed logo from company settings; until they do, the SVG set is the default.

Arabic is the default, RTL; English is fully supported, LTR. Use Cairo (Tajawal fallback) and Inter as specified. Use locale-aware navigation and CSS logical properties; localize UI, messages, forms, validation, CMS and SEO fields. Do not silently substitute Arabic content for unpublished English translations. Test mobile, tablet and desktop, keyboard navigation, focus, readable contrast and mixed-direction text. Avoid excessive animation and decorative effects.

## 8. Engineering architecture
Use the proposed modular monolith architecture unless existing working code or explicit user direction requires a reviewed change:
- One Next.js App Router/TypeScript application with public and admin route groups, Tailwind CSS, shadcn/ui and locale routing.
- NestJS REST/OpenAPI API as sole business authority, Prisma/PostgreSQL, Socket.IO, Redis and BullMQ worker.
- Shared contracts/config/UI packages, persistent media storage and optimized image variants.
- Docker Compose, Nginx reverse proxy, HTTPS, single public origin; private PostgreSQL and Redis.
- Root redirects to `/ar`; public routes use `/ar` and `/en`; admin under `/{locale}/admin`. Follow exact routes and data model in architecture.
- Pin supported stable dependency versions and commit lockfile. Validate environment variables, use `.env.example` without secrets, and provide reproducible setup and migration commands.
- Use Decimal prices, explicit currency configuration, UTC timestamps, database constraints, transactions and reviewed migrations. Do not choose real currency or prices without approval.
- Keep drafts separate from published revisions; publish per locale atomically, invalidate caches, and prevent public access to draft or private records.

## 9. SEO and performance
Implement server-rendered or ISR public pages, truthful metadata per entity and locale, canonical URLs, reciprocal hreflang, Arabic x-default, localized slugs, redirects, XML sitemap, robots policy, Open Graph, image alt text and relevant structured data. Product schema must reflect real displayed information; no fabricated stock, reviews or ratings. Return real 404 responses for unavailable translations and unpublished content. Exclude admin, previews and private routes from indexing. Optimize images, responsive sizing, loading and caching; never cache private chat or admin responses publicly. SEO implementation does not guarantee rankings.

## 10. Security and operational rules
Use secure HttpOnly cookies, Argon2id, CSRF protection as applicable, server-side RBAC, session expiry/revocation, input validation, rate limits, anti-spam protections, safe media upload and sanitized rich text. Protect REST and WebSocket resources against IDOR and cross-user access. Do not expose secrets, raw credentials or private chat data in logs or client bundles. Use least privilege. Follow architecture for MFA/recovery, backups, restore tests, health checks and audit logging. No destructive database operations, production deployment, DNS changes or real outbound messages without appropriate authorization. Never overwrite unrelated working code or user changes.

## 11. Execution order
1. Inspect repository and specifications; identify conflicts and missing inputs. Establish foundation, workspace, configuration, Docker, database/Redis, migrations, authentication and permissions.
2. Establish design tokens, locale infrastructure and reusable components; implement homepage/catalog visual direction using labeled fixtures.
3. Implement CMS modules, media, draft/publish and public rendering end-to-end.
4. Implement contact and live chat, presence and reconnect flows.
5. Implement/verify SEO, accessibility, performance, security, backup/restore and deployment configuration.
6. Run acceptance tests and prepare a deployment checklist. Deploy only when authorized.

Work in small coherent increments. Inspect before editing. Avoid unrelated refactors, speculative features and mock-only implementations. Do not disable security checks merely to make tests pass. Where a minor reversible decision is needed, document the assumption and proceed; ask for essential credentials or approval only when genuinely blocked.

## 12. Definition of done
A feature is complete only when its UI, backend, persistence, authorization, validation and relevant tests work together. Verify both languages, responsive layouts, real CMS edits reflected publicly, draft isolation, guest chat persistence and reconnect, multi-staff/tab presence, offline fallback, unauthorized resource access, SEO routes, upload restrictions and build/lint/typecheck. Run the companion architecture's acceptance gates. No claims of passing tests unless actually run; distinguish failed, skipped and unverified checks.

## 13. Reporting protocol
At the end of each implementation task report:
- Completed functionality and relevant changed files.
- Commands run and actual test/build results.
- Decisions and deviations from specifications, with reasons.
- Blockers, known limitations, unverified behavior and remaining tasks.
- Recommended next implementation step.

Do not claim work is deployed or operational unless verified. Keep the project documentation updated when an approved architectural change is made. Never put secrets in documentation.

## 14. Outstanding client inputs
Actual industry and product content, currency, approved logo variants and brand palette, company contact details, business hours, staff roster, retention requirements, SMTP, hosting capacity, production credentials and expected traffic are not yet confirmed. Use clearly labeled placeholders or configuration where safe. Do not invent production business facts. The companion documents are specifications, not evidence of implementation.

## 15. Mandatory Coolify deployment target
Production must be deployable through Coolify as a Git-based Docker Compose Application. Follow the updated architecture section 11. Provide root Compose, production Dockerfiles, `.dockerignore`, `.env.example`, health checks and a documented deployment/rollback procedure. Coolify manages public domain routing and HTTPS; never bind host 80/443, install a competing host proxy or run Certbot. Use a private HTTP gateway on port 8080 for same-origin web/API/media/Socket.IO routing. Keep database and Redis private; persist database and uploaded media across redeploys. Store secrets in Coolify runtime environment settings, never Git. Gate releases on successful Prisma migrations; verify WebSocket upgrades, secure cookies, real chat reconnect, uploads, health checks and data persistence. Do not deploy or alter DNS without authorization. Coolify version, server access, repository and final domain settings remain unverified. This section overrides any older manual-deployment instructions.
