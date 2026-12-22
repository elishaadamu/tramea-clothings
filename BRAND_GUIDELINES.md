# TRAMÉA — Brand Guidelines

> **TRAMÉA** (pronounced *trah-MAY-ah*) is a contemporary women's fashion house offering structured ready-to-wear clothing, intimate lingerie, virgin human hair extensions and wigs, and architectural fashion accessories.
>
> **Miterline** is the independent internal dropshipping orchestration engine powering TRAMÉA's sourcing, mapping, pricing, synchronization, and fulfillment operations. It is architected to evolve into a standalone multi-merchant, multi-supplier SaaS platform.

---

## 1. Name Rationale & Preliminary Availability Notice

- **Fashion Brand:** `TRAMÉA` (ASCII slug/domain candidate: `tramea`)
  - Derived from the Italian/French textile word *trame* — the crosswise weft thread woven through couture cloth.
  - Short (6 letters), international, melodic, easy to pronounce across English, French, and West African markets.
- **Dropshipping Engine:** `Miterline`
  - Derived from the 45° *miter line* used in technical drafting to transfer exact dimensions between two independent planes — symbolizing deterministic mapping between supplier SKUs and storefront variants.

> **Disclaimer on Availability (Important):** Preliminary web searches returned no major global fashion house operating under `TRAMÉA`, no live website at `tramea.com`, and no major ecommerce/dropshipping SaaS named `Miterline`. Unrelated marks exist in separate sectors (notably *Nanonis Tramea* in scientific instruments and Bottega Verde's *Tramèa* fragrance/body-care line in Class 3). **No legal or domain-availability claim is made.** Before purchasing domains or launching commercially, conduct a formal registrar WHOIS lookup and trademark clearance searches across USPTO, EUIPO, WIPO Madrid, and target regional registries (Classes 3, 25, 26, 35, and 42 for Miterline).

---

## 2. Logo System

All logo assets live under [packages/ui/assets/brand](file:///c:/Users/LightBender/Documents/ecommerce-website/packages/ui/assets/brand) and are mirrored into `apps/web/public/brand/` for direct static serving and email/Open Graph use.

| Asset | Purpose | File |
| --- | --- | --- |
| Primary Logo (Light) | Storefront header, invoices, documents on light surfaces | `tramea-logo-primary.svg` |
| Primary Logo (Inverse) | Footer, dark banners, obsidian packaging | `tramea-logo-primary-inverse.svg` |
| Secondary Stacked Lockup | Editorial cards, campaign covers, hang tags | `tramea-logo-secondary.svg` |
| Icon-Only Emblem | Compact mobile header, watermarks, app icon | `tramea-icon.svg` |
| Polygon Favicon | Browser tab icon | `favicon.svg` |
| Social Media Avatar | 1:1 square Instagram/TikTok/X profile avatar | `tramea-social-avatar.svg` |
| Packaging Identity | Rigid mailer lid & hang-tag print blueprint | `tramea-packaging-tag.svg` |
| Email Header | Solid geometric banner for transactional emails | `tramea-email-header.svg` |
| Miterline Primary Logo | Operations dashboard sidebar & docs | `miterline-logo.svg` |
| Miterline Icon | Worker logs, favicon toggle, compact sidebar | `miterline-icon.svg` |

### Construction Geometry
- **TRAMÉA Emblem ("The Faceted Loom"):** Five crisp, non-overlapping polygons forming a stylized **T** crossed by a pleated diamond knot. Light and depth are expressed strictly through **flat solid tonal planes** — never gradients or blur.
- **Miterline Emblem ("The 45° Seam"):** Two interlocking chamfered chevrons aligned along a 45° miter axis, representing supplier-to-storefront synchronization.
- **Clear Space:** Maintain a minimum clear margin equal to `0.5 × icon height` on all sides.
- **Minimum Sizes:** Primary lockup ≥ `110px` wide; icon-only mark ≥ `16px`.

---

## 3. Colour Palette (Strictly Solid Surfaces — Zero Gradients)

No `linear-gradient()` or `radial-gradient()` is permitted anywhere in UI, SVG artwork, emails, or documentation graphics.

| Token | Name | Hex | Role | Contrast Notes |
| --- | --- | --- | --- | --- |
| `--color-bg-primary` | Warm Alabaster | `#F7F4EF` | Storefront & admin canvas | Primary light background |
| `--color-bg-secondary` | Limestone | `#EDE8DF` | Card wells, bands, callouts | Subtle tonal separation |
| `--color-bg-elevated` | Chalk White | `#FFFFFF` | Inputs, modals, product frames | Crisp elevated surface |
| `--color-bg-dark` | Espresso Obsidian | `#161311` | Hero dark panels, footer, admin rail | 16.9:1 with Alabaster |
| `--color-text-primary` | Espresso Obsidian | `#161311` | Headings, body copy, prices | 16.9:1 on Alabaster (AAA) |
| `--color-text-muted` | Warm Umber | `#635A52` | Captions, metadata, helper copy | 6.1:1 on Alabaster (AA+) |
| `--color-text-inverse` | Warm Alabaster | `#F7F4EF` | Text on Obsidian panels | 16.9:1 on Obsidian (AAA) |
| `--color-accent-primary` | Terracotta Cinnabar | `#A83823` | CTAs, active nav, brand facets | 5.8:1 on Alabaster / 6.4:1 white text |
| `--color-accent-primary-hover` | Deep Cinnabar | `#8C2D1B` | Hover/active press state | 7.6:1 white text |
| `--color-accent-secondary` | Burnished Brass | `#8E6E3F` | Ornamental lines, geometric facets, badges | Use `#6E542E` (`6.2:1`) for small text |
| `--color-accent-brass-text` | Deep Brass | `#6E542E` | Small readable brass text labels | 6.2:1 on Alabaster (AA+) |
| `--color-border` | Travertine Rule | `#D6CEC2` | Hairline dividers, card borders | Crisp editorial separation |
| `--color-border-strong` | Stone Umber | `#B5AA9A` | Focused inputs, active table rules | Stronger structural line |
| `--color-border-dark` | Graphite Rule | `#2E2925` | Borders on dark Obsidian surfaces | Subtle internal admin rail grid |
| `--color-success` | Olive Moss | `#2F5D46` | In stock, paid, verified, delivered | 6.9:1 on Alabaster |
| `--color-success-bg` | Pale Sage | `#E5ECE7` | Success alert surface | Solid tint |
| `--color-warning` | Raw Ochre | `#7C4F0B` | Low stock, pending approval, mock badge | 6.2:1 on Alabaster |
| `--color-warning-bg` | Parchment | `#F5EBDC` | Warning alert surface | Solid tint |
| `--color-error` | Oxblood | `#8B1E24` | Failures, validation errors, out of stock | 7.8:1 on Alabaster |
| `--color-error-bg` | Clay Wash | `#F3E3E4` | Error alert surface | Solid tint |

---

## 4. Typography System

All fonts are self-hosted via `@fontsource` to guarantee offline build reliability, zero layout shift, and consistent cross-OS rendering.

| Role | Family | Weights | Usage |
| --- | --- | --- | --- |
| Display / Editorial Serif | **Cormorant Garamond** | 400, 500, 600, 700 (+ italic) | Storefront hero headlines, collection titles, pull quotes, editorial headings |
| UI & Body Sans | **DM Sans** | 400, 500, 600, 700 | Navigation, body text, buttons, checkout, admin dashboard headings & forms |
| Monospace / Data | **JetBrains Mono** | 400, 500 | SKUs (`TRM-CL-001-BLK-M`), order IDs (`ORD-10001`), supplier IDs (`SUP-50001`), tracking numbers, pricing audit tables, job logs |

### Typographic Rules
- Prices and dashboard KPI metrics always use `font-variant-numeric: tabular-nums`.
- Small eyebrow labels use `11px`, uppercase, `letter-spacing: 0.14em`, weight `600`.
- Sharp architectural corners (`0px`–`2px` radius) preserve the couture editorial language.

---

## 5. Polygonal Artwork & Layout Language

1. **Faceted Separators:** Subtle angled polygonal section dividers between editorial color bands (Alabaster ↔ Limestone ↔ Obsidian).
2. **Chamfered Corner Frames:** Editorial campaign banners and category cards use intentional `clip-path` bevel corners echoing woven seam notches.
3. **Faceted Emblem Patterns:** Low-opacity tessellated rhombic linework on promo banners, packaging, email headers, and admin overview header cards.
4. **Empty & Confirmation States:** Custom lightweight multi-polygon SVG compositions representing empty bags, empty wishlists, and dispatched parcels.
5. **Restraint:** Storefront photography always leads. Geometric motifs frame and punctuate content rather than competing with garments or hair textures.

---

## 6. Voice & Personality

- **Storefront (Customer):** Composed, architectural, confident, warm, international. Never hype-heavy, never exclamation-mark spam, never mentions dropshipping or AliExpress.
- **Operations Dashboard (Miterline):** Exact, auditable, candid. Clearly labels `DEMO / MOCK` supplier records, surfaces exact cost-to-margin breakdowns, highlights unconfigured integrations without pretending they are live.

---

## 7. Packaging Identity

- **Outer Mailer:** Uncoated matte `#161311` Espresso Obsidian rigid box with tonal blind-debossed geometric facet pattern and single `#A83823` Cinnabar tamper seal sticker.
- **Tissue Paper:** `#F7F4EF` Warm Alabaster acid-free tissue printed with a fine `#D6CEC2` repeating loom-diamond grid.
- **Garment & Hair Hang Tag:** Die-cut chamfered `#EDE8DF` card stock (`tramea-packaging-tag.svg`) carrying the stacked secondary logo, care QR placeholder, and order-specific batch line.
- **Hair Extension Pouch:** Matte Obsidian satin-lined drawstring pouch protecting virgin bundles and lace units from humidity during international transit.

---

## 8. Email Branding

- **Header:** Solid `#161311` Obsidian bar featuring `tramea-email-header.svg` (crisp polygonal facets in `#A83823` and `#8E6E3F`, `600px` max width, zero gradients).
- **Body:** `#FFFFFF` content slab framed by `1px solid #D6CEC2` on `#F7F4EF` outer backdrop.
- **CTAs:** Solid `#A83823` button with sharp `0px` corners and uppercase tracked `#F7F4EF` label.
- **Footer:** `#161311` strip with store links, support address (`concierge@tramea.example`), and unsubscribe placeholder for marketing dispatches.

---

## 9. Two Personalities, One Brand

| Surface | Storefront (`TRAMÉA`) | Operations (`Miterline`) |
| --- | --- | --- |
| Primary Canvas | Warm Alabaster `#F7F4EF` with full-bleed photography | Warm Alabaster `#F7F4EF` with Obsidian left rail `#161311` |
| Typography | Cormorant Garamond editorial display + DM Sans | DM Sans crisp UI + JetBrains Mono tabular metrics |
| Density | Generous gallery whitespace | Information-rich scannable operational tables |
| Geometry | Asymmetric editorial splits, chamfered frames | Hairline grids, 45° miter corner notches, solid badges |
