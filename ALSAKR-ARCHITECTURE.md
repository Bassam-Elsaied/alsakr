# ALSAKR — Software Architecture & AI Engineering Specification

Status: proposed greenfield architecture; no implementation is implied. Companion specification: `ALSAKR-DESIGN-SYSTEM.md`. Read both documents before changing code. The design document governs UI/UX; this document governs engineering. Preserve an existing working stack if one exists; report conflicts before changing it.

## 1. Scope and boundaries
Single-company corporate website and custom CMS, provisionally hosted at `alsakrtech.com`. Arabic is the default language; English is supported throughout. Public visitors browse company information, services, products (images, prices, descriptions), projects, previous work and gallery. They can contact the company and use guest live chat. Staff manage content, messages, settings and availability from a secure dashboard. No public accounts, shopping cart, checkout, payments, stock tracking, billing, SaaS tenancy or unrelated modules. Do not invent company facts, product prices, currency, addresses or contact details. Demo data must be explicitly labeled and removable.

## 2. Architectural decisions
Use a modular monolith, not microservices. Separate public and admin route groups inside one Next.js application; use NestJS as the only business API. Deploy PostgreSQL and Redis privately. Use a single public origin to simplify secure cookies and browser connections. Choose supported stable releases at implementation time, pin exact versions and commit a lockfile; do not use floating production image tags.

| Layer | Proposed technology | Responsibility |
|---|---|---|
| Web | Next.js App Router, React, TypeScript | Public server-rendered pages, admin UI |
| UI | Tailwind CSS, shadcn/ui, Lucide | Shared visual system, RTL/LTR |
| Localization | next-intl or equivalent | Locale routing and UI dictionaries |
| API | NestJS, REST, OpenAPI | Validation, authorization, domain services |
| Database | PostgreSQL + Prisma | Durable authoritative records |
| Realtime | Socket.IO | Staff/guest messaging and presence |
| Ephemeral state | Redis | Presence TTLs, rate limits, realtime fanout |
| Jobs | BullMQ or equivalent Redis-backed worker | Media processing, notifications, outbox retries |
| Media | Persistent local volume behind controlled media serving | Original files and optimized variants; S3-compatible adapter optional later |
| Edge | Coolify-managed HTTPS proxy + internal Nginx gateway | TLS termination, same-origin routing, request limits, WebSocket upgrade |
| Deployment | Docker Compose | Git-based Coolify Docker Compose deployment |

```mermaid
flowchart TD
  V[Public visitor] --> E[Coolify HTTPS proxy]
  S[Authorized staff] --> E
  E --> N[Internal Nginx gateway :8080]
  N --> W[Next.js web and admin]
  N --> A[NestJS REST API]
  N --> R[Socket.IO gateway]
  W --> A
  R --> A
  A --> P[(PostgreSQL)]
  A --> C[(Redis)]
  A --> M[(Persistent media)]
  C --> J[Worker]
  J --> P
  J --> M
```

The gateway and REST API share domain services in the same backend. The worker uses the same domain library. The database is the source of truth, never a browser or Redis cache. No direct browser access to PostgreSQL or Redis.

## 3. Repository layout
```text
alsakr/
  apps/
    web/
      src/app/[locale]/(public)/
      src/app/[locale]/(admin)/admin/
      src/components/{public,admin,chat,ui}/
      src/{i18n,lib,styles}/
    api/
      src/modules/{auth,users,roles,content,products,categories,services,projects,gallery,media,settings,seo,contacts,chat,presence,audit,health}/
      src/common/{guards,filters,pipes,interceptors}/
      prisma/{schema.prisma,migrations,seed.ts}
    worker/
  packages/{contracts,config,ui}/
  infra/{nginx,compose}/
  tests/{e2e,integration}/
  docs/
  ALSAKR-DESIGN-SYSTEM.md
  ALSAKR-ARCHITECTURE.md
  docker-compose.yml
  .dockerignore
  .env.example
  pnpm-workspace.yaml
  pnpm-lock.yaml
```
Use pnpm workspaces. Keep shared API contracts framework-neutral or generate client types from OpenAPI; do not import Prisma entities into browser code. Modules expose application services rather than reaching into each other's repositories. Maintain strict TypeScript and consistent linting/formatting.

## 4. Routing and localization
Root `/` redirects to `/ar` using a consistent permanent default redirect; explicit English URLs stay English. Public routes: `/{locale}`, `/{locale}/about`, `/products`, `/products/{slug}`, `/services`, `/services/{slug}`, `/projects`, `/projects/{slug}`, `/previous-work`, `/previous-work/{slug}`, `/gallery`, `/gallery/{slug}`, `/contact`, `/privacy` (all locale-prefixed). Admin: `/{locale}/admin/...`; login is public but non-indexable. Arabic `dir=rtl`, English `dir=ltr`; UI dictionaries separate from editable database content. Locale switch resolves corresponding translation by stable entity ID. Arabic publication requires complete mandatory Arabic fields; English publishes independently once complete. Never silently display Arabic as an English translation; omit unpublished locale links and return a proper 404 for unavailable translations. Keep localized slugs unique within entity type and locale; retain redirects for renamed published slugs. Use Unicode-safe normalization and reject reserved paths.

## 5. Data model
Use UUID primary keys, UTC timestamps (timestamptz), foreign keys, database constraints, explicit indexes, transactions and reviewed migrations. Staff-visible business hours use a configurable IANA timezone (initial proposal Africa/Cairo). Use Decimal(14,2) and ISO 4217 currency for prices; no floating point monetary calculations. Price is optional only when explicitly hidden; do not seed a real currency without approval. Use draft/published/archived lifecycle for content; published translation snapshots must not expose pending edits. Prefer archiving or soft deletion where audit/relationship integrity matters; purge only under explicit policy.

| Entity | Main fields and relations |
|---|---|
| User | id, normalized unique email, displayName, passwordHash, status, availabilityPreference, timestamps |
| Role / Permission / UserRole | role keys, permission keys, join tables |
| Session | userId, hashed opaque token, expiry, revokedAt, lastSeenAt |
| PasswordReset / MFA | hashed one-time reset tokens, encrypted MFA secrets, hashed recovery codes |
| Page / PageTranslation | page key, localized title/body/SEO, slug, revision and publication status |
| HomeSection / HomeSectionTranslation | type, sortOrder, enabled, validated localized content, media references |
| Category / CategoryTranslation | parentId optional, sortOrder, localized name/slug/description |
| Product / ProductTranslation | categoryId, price, currency, showPrice, featured, sortOrder, localized name/summary/description/slug/SEO |
| Service / ServiceTranslation | featured, sortOrder, localized name/summary/body/slug/SEO |
| Project / ProjectTranslation | type PROJECT or PREVIOUS_WORK, optional factual metadata, localized title/summary/body/slug/SEO |
| Album / AlbumTranslation | coverMediaId, sortOrder, localized title/slug/description |
| MediaAsset / MediaTranslation | random storage key, MIME, size, dimensions, processing status, localized alt/caption |
| ProductMedia / ProjectMedia / AlbumMedia / ServiceMedia | foreign keys, sortOrder, primary/cover marker where relevant |
| CompanySettings / CompanySettingsTranslation | logo, contact channels, social links, timezone, localized company name, greeting/offline message |
| BusinessHours | weekday, local start/end, closed flag; support multiple intervals |
| SeoRedirect | locale, oldPath unique, newPath, status |
| ContactMessage | guest contact fields, subject, body, status, createdAt, handledBy |
| VisitorSession | hashed guest token, expiry, createdAt; no mandatory public account |
| Conversation | visitorSessionId, state, assignedUserId, source URL, optional productId, locale, lastMessageAt |
| ChatMessage | conversationId, author type, nullable staffId, body, clientMessageId, sequence, createdAt |
| ConversationRead | conversationId, participant key, lastReadSequence |
| QuickReply / QuickReplyTranslation | label, localized reply, enabled |
| AuditLog | actorId, action, entity type/id, redacted change metadata, timestamp |
| OutboxEvent | type, payload, createdAt, attempts, processedAt |

Translation tables use unique `(entityId, locale)` and locale-scoped slug uniqueness, with a published revision or snapshot. Use typed structured content, sanitized rich text and explicit media references; avoid arbitrary executable HTML. Add indexes on publication state, category, sort order, locale/slug, conversations by state/assignee/lastMessageAt, messages by conversation/sequence, session expiry and outbox status. Make `(conversationId, author identity, clientMessageId)` unique using a non-null normalized author key to guarantee retries are idempotent. Allocate message sequence atomically per conversation. Prevent deleting referenced media and categories with dependents unless explicitly reassigned. Store localized SEO fields for each indexable entity. Never place private chat attachments in public media storage.

## 6. API contract
Base `/api/v1`; JSON; documented OpenAPI schema; consistent error envelope `{code,message,fieldErrors,requestId}`. Validate all inputs server-side; reject unknown fields and invalid IDs. Use bounded pagination (default 20, max 100), allowlisted sorting and filters. Public DTOs must be explicit projections of published data, not raw database rows. Use 401 for unauthenticated, 403 for forbidden, 404 for absent/hidden resources, 409 for conflicts, 422 for semantic validation where appropriate, 429 for throttling. Version or ETag admin edits to detect concurrent changes.

| Method and path | Purpose |
|---|---|
| GET /public/settings?locale=ar | Safe localized company settings, hours, contact links |
| GET /public/home?locale=ar | Published homepage sections and featured items |
| GET /public/{pages,products,categories,services,projects,albums} | Published list/filter/paginate |
| GET /public/{pages,products,services,projects,albums}/{slug}?locale=ar | Published details |
| POST /public/contact | Validate, anti-spam, persist inquiry |
| GET /public/chat/status | Aggregate availability only, no staff identities |
| POST /public/chat/session | Issue or renew opaque guest session |
| POST /public/chat/conversations | Start/reuse authorized guest conversation with context |
| GET /public/chat/conversations/{id}/messages | Guest-owned history, cursor pagination |
| POST /public/chat/conversations/{id}/messages | Durable fallback send, same semantics as socket |
| POST /auth/login, /auth/logout | Staff session lifecycle |
| GET /auth/me | Current user and effective permissions |
| POST /auth/password/forgot, /auth/password/reset | Secure recovery if mail configured |
| GET/POST /admin/{resource} | Authorized list/create |
| GET/PATCH/DELETE /admin/{resource}/{id} | Authorized read/update/archive |
| POST /admin/{resource}/{id}/publish | Validate and publish selected locale |
| POST /admin/media/upload | Authorized validated upload |
| GET /admin/chat/conversations | Filtered staff inbox |
| PATCH /admin/chat/conversations/{id} | Assign, close, reopen |
| GET/POST /admin/chat/conversations/{id}/messages | Authorized history/send |
| PATCH /admin/chat/availability | Manual availability preference |
| GET /admin/audit | Authorized audit listing |

Admin resources cover homepage, pages, products, categories, services, projects, previous work (project type), albums, media, settings, SEO redirects, contact messages, users, roles and quick replies. Use explicit controllers, not unrestricted dynamic table access. Generate frontend client and validate API compatibility in CI.

## 7. Authentication and authorization
Use opaque random session tokens (at least 256 bits entropy), hashed at rest, in Secure HttpOnly SameSite=Lax host-only cookies. Use distinct staff and visitor cookies and authorization contexts. Rotate sessions at login and privilege changes, expire and revoke on logout/reset/disable, implement idle and absolute limits. Protect state-changing cookie-authenticated requests with CSRF tokens and origin validation; validate WebSocket origin and session too. Argon2id for passwords with benchmarked parameters. Rate-limit login and recovery, generic recovery responses, single-use expiring reset tokens; no fixed default passwords. Bootstrap first admin with one-time CLI or secret input; no public registration. MFA for privileged accounts as a production feature, with recovery policy. Re-check permissions server-side for every endpoint, event and object access; deny by default.

| Permission group | Owner/admin | Editor | Support |
|---|---|---|---|
| Content and publishing | Yes | Assigned grants | No |
| Media | Yes | Assigned grants | No unless granted |
| Company/system settings | Yes | No unless granted | No |
| Chat and contact inquiries | Yes | No unless granted | Assigned grants |
| Users, roles, audit | Yes | No | No |

Separate `chat.reply`, `chat.view`, `chat.assign`, `content.edit`, `content.publish`, `settings.manage`, `users.manage`, `audit.read` and similar permissions. Only active users with chat.reply can count toward online presence. Record role, setting, publication and destructive changes in audit log without logging passwords, tokens or message bodies. Support staff may see only conversations allowed by the selected assignment policy; explicitly test authorization and revocation.

## 8. Live chat and presence architecture
### Presence
Dashboard-wide authenticated socket establishes presence automatically for eligible staff unless their persisted manual preference is AWAY or OFFLINE. Use a Redis expiring lease per staff connection, heartbeat every 15 seconds, lease expiry 45 seconds (configurable). Aggregate availability is true when at least one eligible AVAILABLE connection has a live lease. Disconnect removes only that connection, not other tabs. Manual away/offline overrides every session of that staff user. Revalidate permissions on changes, revoke leases and disconnect disabled/revoked staff. Use atomic Redis operations and a periodic expiry reconciliation (e.g. every 5 seconds); do not rely solely on unreliable key-expiry notifications. Publish availability changes and provide initial snapshot; clients reconnect and fetch snapshot. Redis/gateway outage: report unavailable or unknown/reconnecting, never stale Online. Business hours are display information by default; only gate availability if separately configured. Opening dashboard alone without a valid connection cannot show Online.

### Message flow
```mermaid
sequenceDiagram
  participant V as Visitor
  participant A as API/Gateway
  participant P as PostgreSQL
  participant S as Staff
  V->>A: Send with clientMessageId
  A->>A: Authenticate guest, validate ownership, rate limit
  A->>P: Transaction: message + sequence + outbox
  P-->>A: Commit
  A-->>V: Durable acknowledgement
  A-->>S: Realtime message event
  S->>A: Authorized reply
  A->>P: Persist reply and outbox
  A-->>V: Realtime reply
```
The outbox worker retries broadcasts after failures. Acknowledgement means database commit, not read or receipt by the other party. Events may deliver more than once; clients deduplicate by message ID and reconcile by sequence. On reconnect, fetch messages after last confirmed sequence, detect gaps, retry unsent messages using the same clientMessageId. Use server-assigned conversation rooms; check ownership for each join and send, never trust a room ID or guest token supplied as an arbitrary identity. Guest access comes only from its secure visitor session; staff access comes from staff session and permissions. No private conversations on broadcast channels.

Events: `presence.snapshot`, `presence.changed`, `conversation.updated`, `message.send` (ack), `message.created`, `message.read`, optional ephemeral `typing.changed`. Use validated payloads, correlation IDs, bounded body lengths and rate limits. Show unread counters and notification sound (subject to browser autoplay restrictions; allow staff to enable audio). Store read markers as monotonic sequences. Conversation lifecycle OPEN -> CLOSED -> OPEN (reopen), with assignment and audit trail. Offline mode shows configured hours, phone/email/WhatsApp and optional persisted leave-message flow; do not lose an existing conversation on status change. Contact notifications are optional SMTP jobs; chat works without email. Attachments, if enabled, require private storage, strict validation and authorized retrieval; keep disabled until verified.

## 9. CMS publishing and SEO
Maintain drafts separately from last published revisions. Publish one locale atomically, with required fields and media ready. Emit outbox event after commit for cache invalidation; retry failed invalidations. Use Next.js server-rendered or ISR public pages with bounded revalidation and internal authenticated tag/path invalidation. Admin, chat, contact submissions and presence are uncached; avoid leaking personalized data into shared caches. Preview drafts only via authorized staff and short-lived scoped preview mechanism. Return actual HTTP 404 for missing/unpublished pages; never index previews. Generate per-locale canonical, reciprocal hreflang for published equivalents, x-default to Arabic, title, description, Open Graph, sitemap and robots policy. Use truthful Organization, Product and BreadcrumbList structured data; no fake availability or ratings. Sitemap excludes admin, private paths, drafts and redirects. Admin routes use auth plus noindex; robots.txt is not security. Redirect renamed published paths without loops or open redirects. Track analytics only if explicitly configured; no fabricated metrics.

## 10. Media and security controls
Authorize uploads, enforce configurable size/pixel/count limits, inspect actual MIME/signature, decode and re-encode accepted raster formats, strip unnecessary EXIF, use random keys and prevent path traversal. Reject executable formats and untrusted SVG (approved logo SVG may use a reviewed static asset pipeline). Generate WebP/responsive sizes with Sharp in bounded jobs. Use temp/quarantine storage until validated; atomic promotion to public storage. Serve public approved assets only, with correct MIME, nosniff and caching; private assets via authenticated access. Sanitize rich text using allowlisted tags/attributes and protocols. Prevent XSS, SQL injection, SSRF, CSRF, IDOR, brute force and upload abuse. No remote URL import by default. Enforce TLS, CSP, HSTS after HTTPS confirmed, frame restrictions and secure headers; allow only required origins. Use Turnstile or equivalent for suspicious/abusive guest flows and contact forms, verify server-side and fail closed when required. Layer Nginx and app rate limits; only trust forwarding headers from the controlled proxy. Keep secrets outside repository, never in NEXT_PUBLIC variables except truly public config. Redact credentials and PII from logs. Define approved retention/deletion policies for chat, contact data, logs and backups before launch; minimize guest metadata and avoid unnecessary tracking. Publish a privacy policy based on actual processing.

## 11. Production deployment
Production deployment target: **Coolify**, using a Git repository and Docker Compose build pack. Keep the root `docker-compose.yml`, production multi-stage Dockerfiles, `.dockerignore`, lockfile and `.env.example` in Git. Compose services: gateway (Nginx), web, api, worker, postgres, redis and a one-shot migration job. Coolify owns public ingress, domain configuration and TLS certificates. Do not bind application host ports 80/443 or install a competing host proxy or Certbot. Assign the public domain to the gateway's internal HTTP port 8080 in Coolify. The gateway routes `/api/` and `/socket.io/` to api, approved `/media/` to controlled media serving, and remaining requests to web. Preserve forwarded HTTPS scheme from the trusted Coolify proxy, WebSocket upgrade headers and appropriate timeouts; validate origin and secure cookies. Bind application listeners to 0.0.0.0 inside containers. Use service DNS names for private connections; do not publish PostgreSQL, Redis, API or worker ports. Keep database and Redis on an internal network inaccessible from ingress; attach the gateway to Coolify routing as needed.

Use stable named volumes for PostgreSQL, Redis as needed, and persistent media shared only with authorized services. Do not delete or rename volumes on redeploy. Verify file ownership, backups and restoration separately; persistent volumes are not backups. Define actual health checks in Compose/Dockerfiles (include their required tools in runtime images); distinguish readiness and liveness. Use restart policies, non-root runtime where possible, pinned images and resource limits. Run `prisma migrate deploy` once per release with backup and failure gating; exclude successful one-shot jobs from overall health evaluation where supported. Never reset/seed production destructively. Store runtime secrets in Coolify environment settings; only public config may enter frontend build arguments. Use separate staging resources, credentials and volumes. Configure Git-based deployment with owner-approved branch and webhook; document rollback, migration compatibility and logs. Test HTTPS, WebSocket reconnect, presence, uploads and persistence across redeploy. Do not claim zero downtime or successful deployment without evidence. Initial single-server sizing remains provisional.

Environment template (values supplied securely): `APP_ENV`, `PUBLIC_BASE_URL`, `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `CSRF_SECRET`, `INTERNAL_REVALIDATE_SECRET`, `MEDIA_ROOT`, `COMPANY_TIMEZONE`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Document required vs optional variables and validate on startup. No real secrets in examples. DNS/domain credentials and SMTP configuration require actual access and approval; TLS is managed by Coolify.

## 12. Reliability, backups and monitoring
Structured logs with request IDs, metrics for request latency/errors, socket counts, presence, message acknowledgement, queue lag and disk usage. `/health/live` checks process; `/health/ready` checks essential dependencies without exposing sensitive diagnostics. Monitor database, Redis, certificates and backup age. PostgreSQL daily consistent backup plus media backup and configuration metadata, encrypted off-host, with retention approved by owner; test restore into isolated staging. Proposed initial targets: RPO 24h, RTO 4h, validate restore time and obtain approval; use WAL/PITR if tighter targets needed. Redis is not the durable message store; rebuild presence after restart, recover pending outbox from PostgreSQL. Document incident and recovery steps. For future scaling, introduce S3-compatible storage, Socket.IO Redis adapter, load balancer affinity if polling enabled, shared Next.js cache/invalidation and multiple API/worker instances only when measured demand justifies it.

## 13. Testing and acceptance gates
- Unit: permissions, locale publication, prices, validation, presence aggregation, schedules, redirects, sanitization.
- Integration (real PostgreSQL/Redis test instances): migrations, transactions, unique constraints, CRUD, draft/publish separation, media references, message idempotency, outbox retry, session revocation.
- E2E (Playwright): Arabic/English, mobile/desktop, staff login, create/edit/publish/archive every content type, public changes visible, translation switch, contact submission, guest chat and staff reply.
- Presence: one staff connects -> online; last closes/network loss -> offline within 50 seconds under healthy infrastructure; multiple tabs/staff remain online until last eligible lease ends; manual offline overrides tabs; revoked role disconnects; Redis failure never falsely shows online; reconnect restores history.
- Security: cross-guest access, unauthorized staff, CSRF, socket origin, session fixation, stored XSS, MIME spoof, oversized files, rate limiting, private caching, no exposed secrets.
- SEO/accessibility: inspect rendered HTML without JS, canonical/hreflang, sitemap, correct status codes, keyboard navigation, RTL and contrast. Lighthouse and real field metrics where available; target design document thresholds.
- Operations: fresh install from docs, migration and rollback rehearsal, backup restore, TLS, service restart and persistence. Do not claim passing tests without actual evidence.

## 14. Implementation order for AI developer
1. Inspect repository, read both specifications, report existing code and conflicts. If empty, scaffold workspace, Compose development stack, lint/typecheck/test scripts and environment validation.
2. Establish schema, migrations, staff auth/RBAC, audit and first-admin bootstrap. No hardcoded credentials.
3. Establish design system, locales, route structure, homepage and product visual direction with labeled fixtures as specified by design document.
4. Implement CMS modules, media, localized publishing, public read API, connect public pages to real data; remove fixture dependency from production.
5. Implement contact and live chat end-to-end including offline behavior, presence and reconnect tests.
6. Implement SEO/invalidation, hardening, backups, observability, deployment and acceptance tests.
7. Report changed files, commands run, test results, screenshots if available, blockers and remaining approval items. Commit incremental coherent changes. Do not deploy or modify unrelated infrastructure without authorization.

## 15. Open decisions and assumptions
Proposed stack, single-host model, local media storage, Arabic URL prefix, Cairo timezone, 45-second presence TTL, roles, recovery/MFA flow and backup targets are engineering defaults, not client-confirmed requirements. Actual company industry, content, currency, logo variants, hosting details, SMTP, support staff roster, working hours, retention policy, expected traffic and production credentials remain outstanding. No paid external live-chat subscription or commerce functionality is assumed. The architecture is a specification, not a deployed or tested system.
