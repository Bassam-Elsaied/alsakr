# ALSAKR — UI/UX Design System & AI Implementation Instructions

## 1. Purpose and scope
Build a premium bilingual corporate website and custom CMS for ALSAKR (الصقر), provisionally at `alsakrtech.com`. This document governs visual design, layout, responsive behavior and interface states. It is not a requirement to build an e-commerce store. Products display images, names, prices and descriptions only; no cart, checkout, online payments or customer accounts. Use editable demo content until the company supplies verified information. Do not assume a specific industry, invent clients, certifications, testimonials, statistics or completed projects.

## 2. Brand reference
The live identity is a flat geometric falcon and an ALSAKR wordmark. The mark is a side-profile head: one swept wing, a faceted skull, and a hooked beak. It is not a trace of the earlier rendered JPEG. That JPEG is archived at `assets/archive/original-logo.jpeg` and is not a default or fallback.

Vector sources live in `assets/brand/` and are served from `apps/web/public/brand/`:

| File | Use |
|---|---|
| `logo.svg` | Primary horizontal lockup: gold falcon, ink wordmark, transparent background |
| `logo-light.svg` | Same lockup with deep gold, for small sizes on ivory |
| `logo-dark.svg` | Gold falcon and white wordmark, for charcoal surfaces |
| `logo-icon.svg` | Two-tone falcon without the wordmark, for light compact surfaces |
| `logo-monochrome.svg` | Single color via `currentColor` |
| `favicon.svg` | Simplified gold falcon for the browser tab and for charcoal compact surfaces |

- Do not add shadows, metallic texture, or a background plate behind these files.
- Do not mirror the Latin wordmark in Arabic layouts. The mark stays in its drawn direction.
- Keep clear space of at least 15% of the mark height.
- Header and drawer use the icon below 768px and the horizontal lockup from 768px up.
- Footer, admin sidebar, and login use the full lockup. Chat and the collapsed admin sidebar use the gold favicon mark. Light compact surfaces use `logo-icon.svg`.
- If company settings store a replacement image, that upload replaces the default mark. Clearing it returns the SVG set.
- Brand personality: confident, precise, professional, premium, reliable, understated.

## 3. Design tokens
The following colors are proposed UI tokens inspired by the logo, not an official sampled brand palette. Validate with the client before locking the identity.

| Token | Hex | Usage |
|---|---|---|
| Brand gold | #C89B45 | Decorative accents, icons, lines |
| Deep gold | #79531B | Accessible links and small accent text on light surfaces |
| Gold highlight | #E8C77D | Subtle metallic highlights, decorative gradients |
| Gold shadow | #89591F | Decorative depth |
| Ink | #181715 | Main text, dark sections, CTA text on light gold |
| Charcoal | #242320 | Footer, dark hero alternative |
| Ivory | #F8F6F0 | Main website background |
| Surface | #FFFFFF | Cards, forms, dashboard |
| Muted surface | #F1EEE7 | Secondary sections |
| Muted text | #625D54 | Secondary text |
| Border | #DDD8CE | Dividers, inputs, cards |
| Success | #18794E | Online, published, successful operations |
| Warning | #946200 | Pending, attention |
| Danger | #B42318 | Errors, destructive actions |
| Focus | #79531B | Visible focus outline on light surfaces |

Use ivory/white for most surfaces, charcoal for contrast, and gold sparingly. Primary buttons: ink background with white text or gold background with ink text; secondary buttons: deep-gold or ink outline. Never use pale gold text on white. Verify actual WCAG AA contrast (4.5:1 normal text, 3:1 large text and essential UI boundaries); adapt tokens for dark surfaces. Statuses need text/icons as well as color.

```css
:root {
  --brand: #C89B45;
  --brand-deep: #79531B;
  --brand-highlight: #E8C77D;
  --ink: #181715;
  --charcoal: #242320;
  --background: #F8F6F0;
  --surface: #FFFFFF;
  --surface-muted: #F1EEE7;
  --text-muted: #625D54;
  --border: #DDD8CE;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --shadow-card: 0 4px 18px rgba(24,23,21,.06);
  --container: 1280px;
}
```

Decorative gold gradient, only where useful: `linear-gradient(135deg, #89591F, #E8C77D 48%, #C89B45)`; no gradient on body text. Avoid excessive glow, glassmorphism, giant rounded cards, stock SaaS gradients and heavy shadows. Use occasional angular lines inspired by the falcon wings; do not obstruct content.

## 4. Typography and localization
- Arabic default: Cairo (or Tajawal as fallback), English: Inter. Self-host licensed WOFF2 files where practical; system sans-serif fallback.
- Set document `lang` and `dir` correctly per locale; Arabic RTL, English LTR. Use CSS logical properties and mirror directional icons, navigation, sidebar and breadcrumbs. Do not mirror logos, photos or non-directional icons.
- Desktop H1: 48–56px, H2: 32–40px, H3: 22–26px; mobile H1: 30–36px, H2: 24–30px. Body: 16–18px; captions: 13–14px. Arabic line height around 1.7; Latin around 1.5. Headings 600–700 weight, body 400–500.
- Do not letter-space Arabic or use fixed heights that clip Arabic letters. Test mixed Arabic/English text, phone numbers, prices and long names. Use bidi isolation for mixed-direction values.
- Language switcher: العربية / English; preserve the current page when a translation exists. Never silently mix untranslated content. Define explicit translation fallback and publishing rules.

## 5. Layout and responsive rules
- Maximum content width 1280px, desktop horizontal gutters 32px, tablet 24px, mobile 16px.
- Use 4/8px spacing rhythm; desktop section spacing 80–96px, mobile 40–56px.
- 12-column desktop grid; 8-column tablet; 4-column mobile. Breakpoints around 640, 768, 1024, 1280px; content drives layout.
- Cards: 10–16px radius, thin borders, low shadow, consistent image aspect ratios. Buttons at least 44px high; comfortable tap targets.
- Motion: subtle 150–250ms transitions, no scroll-jacking, respect prefers-reduced-motion. No autoplay video or intrusive animations.
- Test at 320, 375, 768, 1024, 1440 and 1920px, both languages. No horizontal page overflow.

## 6. Public website
### Header
Ivory or white header with the ALSAKR logo, navigation, language switcher and contact CTA. Arabic logo on the right, navigation central, actions on the left; mirrored in English. Sticky header with restrained shadow. Mobile menu opens as an accessible drawer, closes on navigation and restores focus.

Arabic navigation: الرئيسية | من نحن | المنتجات | الخدمات | المشروعات | معرض الصور | اتصل بنا. Previous work may be a separate route or a clearly labeled subsection of projects; retain both content types in CMS. Show active route with a gold accent.

### Homepage — section order
1. Hero: editorial split layout, text on the reading-start side and relevant company imagery on the other. Clear headline, short company introduction, primary CTA استعرض المنتجات, secondary CTA تواصل معنا. Avoid invented slogans presented as approved copy. Use an editable hero, not a compulsory rotating slider.
2. About preview: image, concise company introduction, read-more link.
3. Featured products: 4 columns desktop, 2 tablet, 1–2 mobile depending on width. Product name, image, price, brief description, تفاصيل المنتج. No purchase CTA.
4. Services: consistent line icons or real photographs, title and summary; link to service detail.
5. Projects and previous work: editorial image cards with category, title and short description; show factual metadata only if supplied.
6. Gallery preview: clean photo grid, link to gallery.
7. Contact CTA: charcoal panel with restrained gold accents and editable contact details.
8. Footer: company logo, quick links, contact information, business hours, social links, privacy policy and copyright. Hide missing contact fields rather than inventing them.

### Product catalog
- Clear title and optional intro, breadcrumbs, category filter, search by name and optional price sorting. Filters in a mobile drawer, with clear/reset action and result count.
- Cards have 4:3 or square consistent image area using object-contain when needed to preserve the full product. Show name, short description and formatted price, with detail action. No cart, stock badges, discounts or checkout unless separately authorized.
- Product detail: image gallery, thumbnails, name, price, description, optional specifications if supplied, inquiry button that opens chat with product context. Related products by category. Use price/currency from CMS; no invented amounts or currency.
- Include empty results, loading skeletons, missing-image fallback and error/retry states.

### About / Services / Projects / Gallery / Contact
- About: company story, vision and mission only where content exists; editable sections.
- Services: overview grid plus individual detail pages with image, description and inquiry CTA.
- Projects/previous work: list and detail pages with project images and available metadata; do not expose private customer information.
- Gallery: album filters, responsive grid and keyboard-accessible lightbox with close, previous/next and alt text.
- Contact: contact cards, phone, email, address, business hours, optional map only when a real location is supplied. Form: name, contact method, subject, message, validation and success/error feedback.
- Branded 404 page with return-home and product navigation.

## 7. Admin dashboard visual system
Use a professional light CMS, not a copy of the public marketing website. Shared typography and restrained gold branding; white work surfaces, muted ivory background and charcoal navigation if appropriate. Compact sidebar (248–272px expanded), collapsible on desktop and drawer on mobile. Arabic dashboard RTL by default, English available.

Navigation: Overview, Homepage, Pages, Products, Categories, Services, Projects, Previous Work, Gallery, Media Library, Live Chat, Contact Messages, SEO, Company Settings, Users & Roles, Activity Log.

- Overview: useful content counts, unread conversations, recent updates, shortcuts; no fake visitor metrics. Only show analytics when tracking is configured.
- List screens: page title, primary Add action, search, filters, responsive table/cards, pagination, image thumbnail, status, edit/delete actions. Avoid hidden critical actions on hover only.
- Editor: bilingual tabs (Arabic/English), clear required fields, image picker, preview, draft/publish controls, unsaved-changes warning, inline errors. Keep primary save action visible. Confirm destructive actions.
- Product fields: localized name/description/slug, images, category, price, currency, display order, publication status and SEO fields.
- Media library: upload/dropzone, preview, alt text per language, upload progress and error states. Prevent accidental deletion of referenced assets.
- Company settings: logo, contact channels, social links, address, business hours, chat greeting/offline message and relevant locale settings.
- Support role-based permissions; hide unauthorized navigation and enforce permissions server-side. Login screen is minimal, branded, accessible, with secure recovery flow.

## 8. Live chat UI and presence behavior
### Visitor widget
Floating chat launcher at bottom inline-end with clear accessible label and live status. Keep away from mobile navigation, cookie notices and safe-area edges. Do not auto-open or obscure main content. Desktop panel around 360–400px wide; mobile use a responsive sheet/full-screen panel with keyboard-safe message composer.

Online state: green dot + متاح الآن / Online, editable greeting, message input, send button, conversation bubbles, timestamps, sending/failed/retry states. Visitors do not need an account. Product inquiries carry product name and URL as context.

Offline state: neutral status + غير متاح حالياً, configured opening hours and alternative contact methods (WhatsApp, phone, email only if configured). Offer a leave-message form if enabled. Do not promise immediate replies or show fake availability. Preserve visitor messages when switching between states.

### Staff inbox
Desktop three-pane layout: conversation list, conversation thread, visitor/context panel; mobile uses sequential screens. Include unread badges, search, open/closed status, assignment where supported, quick replies, notification controls and clear empty/loading/error states. Gold accents should not compete with message content.

### Presence acceptance rules
- Dashboard presence is based on an authenticated, authorized staff connection, not merely a loaded page or a client-controlled flag.
- Automatically mark support available when an eligible staff member opens the dashboard and establishes presence (unless manually unavailable). Use connection heartbeat and a short expiry to handle closed tabs, lost network and abrupt exits. Suggested initial heartbeat 15 seconds, expiry 45–60 seconds; configurable implementation defaults.
- Multiple staff/tabs: remain online while at least one eligible available session is alive. Manual Away/Offline overrides that staff member's automatic state.
- Business hours are editable and shown when offline; do not force offline during out-of-hours unless the company explicitly configures that policy.
- Public widget updates without page refresh. Show reconnecting/error state honestly. Keep conversations private, use rate limits and validate any uploads server-side if attachments are implemented.

## 9. SEO, accessibility and performance requirements
- Arabic-first locale routing, e.g. `/ar/...` and `/en/...`; choose one canonical default strategy and use consistent redirects. Server-render or pre-render indexable public content; dashboard and private chat are not indexable.
- Unique localized title, description, canonical, hreflang (including appropriate x-default), Open Graph, XML sitemap and robots policy. Include published public pages only. Handle renamed slugs with redirects and correct 404 status for missing pages.
- Valid Organization, Product and BreadcrumbList structured data where factual fields exist. Do not invent ratings, availability or reviews. SEO compatibility does not guarantee search rankings.
- Semantic landmarks, one descriptive H1, logical headings, labeled fields, keyboard navigation, visible focus, accessible modal dialogs, status announcements and descriptive alt text. Target WCAG 2.2 AA.
- Optimize responsive images (WebP/AVIF where appropriate), set width/height, lazy-load below-fold images, prioritize hero image, avoid layout shift and excessive JavaScript. Target field Core Web Vitals LCP <=2.5s, INP <=200ms, CLS <=0.1 at the 75th percentile; validate with real measurements when available.

## 10. AI implementation workflow and guardrails
1. Inspect the existing repository and logo asset before making changes; preserve working functionality and existing stack unless migration is approved.
2. If greenfield, suggested stack is Next.js + TypeScript, Tailwind/design tokens, a custom CMS, PostgreSQL and a realtime backend for chat (e.g. NestJS + Socket.IO + Redis). This is a proposal, not a fixed infrastructure requirement.
3. Establish global tokens, typography, locale handling, reusable buttons/inputs/cards, layout and states before building pages.
4. Implement the homepage and product detail/catalog first to establish the visual language, then remaining public screens, CMS and chat UI. Connect real CMS/API data rather than leaving hardcoded production content.
5. Use a single icon family (e.g. Lucide), consistent imagery, native accessible controls and minimal dependencies. Do not introduce unrelated features, public registration, purchase flows or billing.
6. Never expose secrets, private messages or admin credentials in client code. Implement actual permission checks and validation; UI hiding is not security.
7. Validate all screens in Arabic/English, mobile/desktop, populated/empty/loading/error states. Test chat online/offline/reconnect with multiple staff sessions, product inquiry context and message delivery. Test keyboard operation and contrast.
8. Deliver a concise implementation report with changed files, screenshots, tests performed, outstanding issues and assumptions. Do not claim a feature works without testing it.

## 11. Approval checklist
- [x] Vector logo, dark and light lockups, icon, monochrome mark, and favicon are in the repo. Client approval of the new mark is still open.
- [ ] Client confirms proposed color palette, fonts and homepage direction.
- [ ] Actual company industry, product categories, descriptions, prices/currency, photography and contact information supplied.
- [ ] All public content editable in the bilingual dashboard.
- [ ] Website visually consistent and responsive in both directions.
- [ ] Product catalog has no commerce or checkout functionality.
- [ ] Live chat accurately reflects staff availability; offline alternatives are configurable.
- [ ] SEO metadata, sitemap, accessibility and performance checks completed.

## 12. Implemented interface standards

These rules are in the current interface and sit on top of the tokens above. They do not change the display-only catalog.

- The interface uses the geometric falcon in `assets/brand/`. The archived JPEG is not rendered.

- Icons come from Lucide only, at 18px with a 1.75 stroke. Directional arrows point along the reading direction. Icons that are not directional are not mirrored.
- Public header is a sticky ivory bar. The logo sits on ivory or white with clear space, and it is never cropped. Navigation uses a gold underline for the active route. The mobile menu is a drawer.
- Homepage sections are not one repeated card grid: an editorial hero, an about split, a featured product plus smaller product cards, service rows, a project stage, a gallery rail, and a charcoal contact band.
- Product cards use a 4:3 image well with `object-fit: contain`, the CMS price, and a detail link. There is no purchase action.
- The admin desk uses a charcoal sidebar, grouped links, a top bar with breadcrumbs, real content counts, tables, status pills, and icon actions with accessible names. Empty and loading states are shown from actual responses.
- The public chat is a circular launcher and an overlay panel. Online, offline, and reconnecting states come from the presence API. A badge counts staff replies that arrived while the panel was closed. The composer shows “sending” only during the request. There is no typing indicator, because the API does not emit one.
- Motion is a short entrance and hover lift, disabled when the user prefers reduced motion.

**Design status:** the palette and logo rules above are still proposed until the client approves them. The interface now follows those rules. Company facts, photography, and contact details still come only from the CMS.
