# DESIGN.md — Folioplaten (Site #12)

> Internal design plan for Folioplaten. Excluded from production deployment via `.vercelignore` (`/DESIGN.md` returns HTTP 404).

## 1. Subject, Audience, and Job
- **Subject:** Folioplaten — a free, browser-only resume and CV builder that renders a live editable document held in a typewriter platen and exports a real, selectable, ATS-readable vector PDF on US Letter or A4.
- **Audience:** Job seekers, students, and career switchers across the US, UK, Canada, and Australia who want a clean, payment-free, sign-up-free PDF resume or CV without paywalls, trials, or watermarks.
- **Single job:** Open with a realistic, filled sample resume/CV, let the visitor edit sections, reorder entries, toggle layout/paper/wording, and download a clean text-based PDF immediately.

## 2. Peer Study & Differentiation
- **Resume.io:** Gated behind a 7-day trial that auto-renews for PDF downloads and multiple templates. Folioplaten gives every layout and unlimited PDF downloads free with zero sign-up.
- **FlowCV:** Free first resume but requires an account and saves drafts on their servers. Folioplaten runs 100% in the visitor's browser with zero account and zero upload.
- **Structural advantage:** Competitors bury the download action behind multi-step wizards or account walls. Folioplaten opens with a filled sample resume already loaded in the platen and an active ribbon-red `Download sample PDF` button at the top of the left form column (above the fold on 1440px, 375px, and 320px).

## 3. Surface Modes
- **Operate (primary workspace):** Left form column (44% on desktop) starting with the primary CTA, segmented keys, and collapsible section editors; right platen stage (56% on desktop) with live DOM sheet rising from the rubber roller.
- **Read (below the tool):** Direct 50–60 word AEO answer, single reference table, visible FAQs, and contextual links to the other 9 resume/CV presets.

## 4. Token Plan

### Color System
- `--desk: #E6EAD3` — Page field, pale olive enamel (ink 13.35:1, muted 7.34:1)
- `--sheet: #FFFDF8` — Warm white resume sheet and control panels (ink 16.15:1, muted 8.89:1)
- `--platen: #D3D8BE` — Platen housing / roller bed band (ink 11.21:1)
- `--roller: #3B4036` — Dark rubber typewriter platen roller (paper-light #F4F1E6 9.41:1)
- `--manila: #F3E3C3` — Manila backing sheet peeking behind the resume only (ink 12.97:1)
- `--ink: #1C2117` — Primary text and focus ring
- `--muted: #454B3C` — Secondary and helper text (>= 7.13:1 on all surfaces)
- `--ribbon: #8B1E3F` — Primary CTA, active selection, Classic resume name line (white 8.92:1)
- `--ribbon-hover: #6E1732` — Primary hover/active (white 11.47:1)
- `--line: #5C6350` — Input borders and meaningful UI boundaries (6.16:1 on sheet)
- `--success: #1F5C3A` — Saved / downloaded states (7.79:1 on sheet)
- `--warning: #8A3B00` — Length warnings (7.63:1 on sheet)
- `--error: #9B1C1C` — Errors (8.02:1 on sheet)

### Typography
- **Display:** Fraunces 700 (self-hosted WOFF2, OFL-1.1) — wordmark, H1, H2 only. Never used on controls, labels, or resume body.
- **UI & Body:** Outfit 400 / 500 / 700 (self-hosted WOFF2 + Outfit Regular/Bold TTF for PDF embedding, OFL-1.1) — controls, labels, tables, form fields, live resume preview, and embedded PDF text. Tabular numerals for dates.
- **Scale:** H1 `clamp(1.75rem, 2.4vw, 2.25rem)` (line-height 1.15), H2 `1.5rem`, body `1rem / 1.55` (16px minimum on mobile), inputs >= 16px, helper `0.875rem`, hard floor >= 12px everywhere including SVG platen markings and mobile preview.

### Layout & Wireframes
- Desktop (1440px): Top header (56px) -> H1 + 1 supporting line -> 2-column workspace: left form column (44%, starting with active primary CTA, secondary Print/Switch actions, wrapping segmented keys, collapsible section editors, saved versions panel) and right platen stage (56%, warm white resume sheet + manila backing sheet rising from the dark rubber platen roller with machined end knobs and paper-bail bar).
- Mobile (375px / 320px): Header -> H1 -> active primary CTA (bottom <= 240px at 375, <= 190px at 320) -> wrapping segmented keys (`flex-wrap: wrap; overflow-x: visible; gap: 8px`) -> cropped platen preview showing top of resume + platen roller + "Edit resume" jump link -> form editors -> saved versions -> AEO answer, table, FAQs.

### Signature Object
A tactile dark rubber typewriter platen roller (`#3B4036`) with machined metal end knobs and a thin paper-bail bar with two small rubber bail rollers at the bottom of the visible sheet, holding a warm white resume sheet (`#FFFDF8`) backed by an offset manila sheet (`#F3E3C3`). All sheet text is real DOM text >= 12px, with a subtle corner `Sample` tag that disappears on first edit and is never printed in the PDF.

## 5. Uniqueness & Portfolio Sameness Check
- Pale olive-enamel desk (`#E6EAD3`) + ribbon red (`#8B1E3F`) + Fraunces/Outfit + typewriter platen roller is visually distinct from Sites #1–#11 (none use olive enamel, ribbon crimson, Fraunces/Outfit, or a platen roller).
- Zero generic 3-column feature cards, zero eyebrow kickers, zero native `<select>`/`<input type="range">`/`<input type="color">`, zero `overflow-x: auto` chip rows.
