# PRD: Adopting the Gacha UI/UX System for New and Existing Projects

**Version:** 1.1  
**Date:** December 31, 2026  
**Status:** Applies as the adoption reference after the license gate passes  
**Related documents:** [AUDIT-UI-UX.md](./AUDIT-UI-UX.md) (audit evidence), [DESIGN-GUIDE.md](./DESIGN-GUIDE.md) (pattern summary), [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) (ready-to-use prompts), [LICENSE-NOTES.md](./LICENSE-NOTES.md) (this project's gate compliance), [LICENSE.md](../LICENSE.md)

---

## 0. How to use this document

- **Humans:** read sections 1–6, then the section matching the adoption mode (section 17 for new projects, 18 for existing projects, 19 for definition of done). Sections 7–16 are the binding design and quality contract.
- **AI agents or developers:** read the entire document before changing code. Do not stop at a plan. Ready-to-use prompts are in `PROMPT-UI-UX.md`.
- **Keywords:** "must" means an acceptance requirement; "recommended" may be adapted to context; "must not" is a hard prohibition.

This document is a **PRD for adopting the UI/UX system**, not a PRD for Gacha HRIS features. Each project's business content, data, and workflows remain defined by its own product PRD.

> **Relationship to code.** Gacha (external repo) is the historical reference implementation for general patterns, not a quality ceiling; VKBlue (this repo) is the official shell reference adopted through PRD v1.1 and ADR-001 (§20.3). Some requirements in this PRD are stricter than the Gacha code at audit time (see F1–F10 in `AUDIT-UI-UX.md`). If code (Gacha or VKBlue) conflicts with this PRD, **the PRD wins**; VKBlue differences are recorded through an ADR. Do not copy Gacha defects into the target project.

---

## 1. Summary and goals

Gacha is an Indonesian-language HRIS application (external repo) that adopted the Fairlead style from Foldline, then added its own work patterns: dense tables, forms, an approval board, reports, personal phone home pages, a bottom dock, and a dark theme. The audit shows a strong visual foundation and shell, with a number of defects that must be avoided or fixed during adoption. For this project, the official shell uses **VKBlue** (the repo owner's original work, MIT license): a 252 px sidebar + 56 px topbar that can collapse into a ~72 px rail, a drawer at ≤ 960 px, and a 64 px dock at ≤ 760 px (section 8, ADR-001).

This PRD defines:

1. **What may and may not be brought** from Gacha into other projects, including license boundaries.
2. **A measurable design contract**: tokens, typography, shell, components, page templates, language, accessibility, and responsiveness.
3. **How to adopt** for new projects, existing projects, and single-page adoption.
4. **Definition of done and evidence** required before the UI/UX is considered successfully adopted.

### Measurable goals

| ID | Goal | Success measure |
|---|---|---|
| T1 | The appearance feels like one system | 100% of in-scope pages use the same tokens, shell, and primitives; no loose colors/radii/spacing in components. |
| T2 | Usable by everyone | 0 confirmed axe violations on in-scope routes; 0 non-inline targets < 44 px at 390 px; all main flows completed with keyboard alone. |
| T3 | Holds up on various screens | 0 page horizontal scrolling at 390 px and 320 px; the core home page fits in 1280 × 675; no content covered by the dock. |
| T4 | Fast and calm | Main pages appear < 2 seconds on a production build on target devices; no layout shifts while data loads; motion respects `prefers-reduced-motion`. |
| T5 | Safe on license and identity | License evidence matches the project type (for this project: VKBlue MIT license + `LICENSE-NOTES.md`); no Gacha logos, data, text, or domain pages are copied. |
| T6 | Maintainable | Core CSS is separate from domain CSS; adoption document and checklist are filled in; token changes are recorded. |

### Non-goals

- Not instructions to copy or republish the Gacha package, Fairlead CSS, Foldline prompts, or licensed assets.
- Not rebuilding Gacha HRIS features (attendance, payroll, leave, PPh 21) in a new project.
- Not a replacement for the product PRD, user research, or the target project's brand identity design.
- Not adding a third-party UI kit or component library to "imitate" the appearance.
- Not migrating backend, database, authentication, or business models, except small changes needed to make the UI accessible.

---

## 2. Background and reference sources

| Source | Content | How to use |
|---|---|---|
| `AUDIT-UI-UX.md` | Results of the 86 Gacha page-load audit, findings F1–F10, strengths, and roadmap. | Read to understand the real state of the Gacha reference and the risks to avoid. |
| `DESIGN-GUIDE.md` | Summary of character, tokens, shell, patterns, and checklist. | Quick human reading; if it differs from this PRD, the PRD wins. |
| `vkblue/README.md`, `vkblue/CATATAN-RUJUKAN.md` | Documentation and file map of the official VKBlue shell (this repo). | Reference implementation for the official shell and tokens. |
| `vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css` | Implementation of VKBlue tokens, components, shell, and patterns. | Implementation reference for the official shell; do not copy demo data/identity. |
| `vkblue/src/components/*` | Self-made VKBlue components (`app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx`, `ui.tsx`, `dialog.tsx`, `providers.tsx`, `charts.tsx`, `command-palette.tsx`, `icons.tsx`). | Behavior and accessibility reference; separate core from domain. |
| `PRD Project Manager App.md` | This project's product PRD (goals, flows, data, permissions, NFRs). | Source of product rules below the license and above this PRD. |
| Gacha repo (`app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md` sections 11–12) | Gacha implementation and product rules. **External Gacha repo — not present in this repo.** | Historical example only; do not treat as local files, do not copy wholesale. |
| `LICENSE.md`, `LICENSE-NOTES.md`, `vkblue/LICENSE.md` | MIT license of the project/VKBlue and gate compliance notes. | First gate before technical work. |

**Shell note:** the official shell is the **VKBlue shell** (252 px sidebar + 56 px topbar, ~72 px collapse rail; drawer ≤ 960 px; dock ≤ 760 px) as set in section 8 and ADR-001 in section 20.3. The Gacha description with a centered navigation pill in the header and a second tablet row is a characteristic of the external Gacha repo, not this project's shell. Code is not above the PRD; if code differs from the PRD, the PRD applies and the difference is recorded as an ADR.

---

## 3. License and compliance

Technical work **must not start** before the license gate passes. The license binds the use of assets, styles, and packages; compliance cannot be considered complete just because the code was rewritten.

### 3.1 Foldline permission matrix

| Type of use | Foldline account | May use the Gacha UI/UX reference? | Notes |
|---|---|---|---|
| Personal, learning, experimental projects | Free | Yes, for that scope | Do not use for clients or commercial products. |
| Commercial products, company work, client projects | Premium | Yes, after Premium access is verified | Keep evidence of the account type and verification date in the project notes. |
| Selling, sharing, or republishing the package as a template, source code, course, or collection | None | **No** | Includes re-uploading the Gacha package or Fairlead CSS as a "ready-to-use kit". |
| Public fork of a commercial project based on this package | Per the rules above | Only if Premium and without republishing the package | If in doubt, ask the license owner for clarification before publishing. |

### 3.2 Prohibitions that always apply

- Do not copy the **Gacha logo** (including the Λ emblem), product name, or mascot into other projects.
- Do not copy sample data, employee photos, CSV, NIK, bank accounts, salaries, or any personal data.
- Do not copy entire Gacha HRIS domain pages (payroll, attendance, shift schedules, approvals, PPh 21 reports) as part of another product.
- Do not copy Foldline prompts or republish them.
- Do not remove or obscure required license attribution.

### 3.3 License gate outputs

Before the technical phase, the project must record:

- [ ] Project owner and type of use (personal/learning, internal, commercial/client).
- [ ] Foldline account type and verification date.
- [ ] Names of the reference files to be studied; a statement that the Gacha package will not be copied wholesale.
- [ ] Plan for the project's own logo, name, and visual identity.
- [ ] If the license is unclear: **stop and ask**; do not continue on assumptions.

### 3.4 Note for this project (project-man)

For this project, the §3.3 gate is already **MET** as of December 31, 2026 and recorded in [LICENSE-NOTES.md](./LICENSE-NOTES.md):

- The project owner is the holder of the VKBlue Template copyright; VKBlue is original work licensed under **MIT** (see [LICENSE.md](../LICENSE.md) and [vkblue/LICENSE.md](./vkblue/LICENSE.md)).
- This project does not use any Foldline/Fairlead/Gacha assets, CSS, pages, data, logos, or prompts. Inspiration is only at the visual language level.
- The Funnel Display, Funnel Sans, and Archivo fonts use SIL OFL 1.1 via Fontsource.
- The Foldline Premium requirement **does not apply** to this project, but the §3.1–§3.3 gate obligations still fully apply to other projects adopting Gacha/Fairlead material from these documents.
- Project identity, logo, and data follow [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md); VKBlue demo data must not be brought over.

---

## 4. Definition of adoption and modes

### 4.1 What "using this UI/UX" means

Adoption is valid when it meets **at least three layers**:

1. **Foundations** — color tokens, typography, radii, spacing, light/dark themes, and fonts.
2. **Shell** — the VKBlue shell: desktop sidebar, topbar, collapse rail, drawer, dock, role-based navigation, search, notifications, theme, account, and responsive behavior.
3. **One complete vertical slice** — at least one real flow (list → detail → action, or form → validation → success) using primitives, system states, language, and accessibility per this PRD.

Other pages may follow gradually, but no page in the release scope may use another visual system without a written decision.

### 4.2 Adoption modes

| Mode | Suits | Initial scope | Minimum output |
|---|---|---|---|
| **A. New project** | No UI at all yet | Foundations + shell + all core primitives + first vertical slice | A running application with the complete shell and one main flow passing DoD. |
| **B. Full retrofit** | Running applications wanting a uniform look | All user-facing routes | All routes migrated gradually; old CSS removed after zero references. |
| **C. Gradual/pilot retrofit** | Large or high-risk applications, or wanting to test first | 1–2 pilot routes | Pilot routes pass DoD; plan and gates for the next routes are agreed. |
| **D. One page/component** | Targeted fixes in an existing application | One page or one component | Page/component passes DoD without breaking the style of surrounding pages. |

### 4.3 Retrofit principles

- **Audit first, change later.** Do not redesign pages before the baseline and inventory are known.
- **Coexistence, not big bang.** The new system lives alongside the old behind a namespace and, if needed, a route flag.
- **One finished route is better than five half-finished routes.**
- **Do not change business logic in the same PR** as visual changes, except accessibility fixes that require it.
- **Every route must be revertible** to the old appearance until that route is declared complete.

---

## 5. Roles and sources of truth

### 5.1 Roles

| Role | Responsibility |
|---|---|
| Product owner | Sets priorities, route scope, and accepts risk. |
| License owner | Verifies Foldline and records evidence before technical work. |
| Design/UI | Adapts tokens and patterns for the project identity without leaving the contract. |
| Frontend | Builds the shell, primitives, pages; separates core and domain. |
| QA/accessibility | Runs axe, keyboard tests, manual contrast, viewports, and evidence. |
| Reviewer | Rejects changes that violate license prohibitions or the DoD. |

One person may hold several roles, but **the license, quality, and review gates must not be skipped**.

### 5.2 Order of sources of truth

When there is a conflict, the following order applies from highest:

1. Licenses and applicable law.
2. The target project's product PRD (goals, flows, data, language).
3. **This PRD** (UI/UX and quality contract, including the official VKBlue shell v1.1 and ADR-001).
4. `DESIGN-GUIDE.md` (summary).
5. Code implementation (VKBlue as the official shell reference adopted through this PRD; Gacha is only an external historical example, not a mandate). Code is not a source of rules above the PRD; differences are recorded through an ADR.

Decisions that deviate from the PRD must be written as open decisions in section 20 or in a project ADR, complete with reasons and impact. Adoption of the VKBlue shell with its 72 px rail is recorded as ADR-001 in §20.3.

---

## 6. Design principles and anti-patterns

| Principle | Meaning in work | Anti-pattern |
|---|---|---|
| **Calm and data-dense** | Rounded cards, tidy rhythm, important information visible without clicks. | Excessive decoration, busy gradients, heavy shadows, cards inside cards many levels deep. |
| **One blue for important things** | The blue accent marks primary actions, active selection, or attention. | 80 completed cards in solid blue; many competing primary buttons. |
| **Status not by color alone** | Every status has a readable icon and/or text. | Green/red without labels; relying only on opacity or strikethrough. |
| **Task first** | Page titles answer the user's work; the primary action is clear. | Internal technical titles ("Entity management"), actions hidden in a three-dot menu. |
| **Keyboard and focus equal** | All functions complete without a mouse; focus is always visible and sensible. | Focus trapped on the trigger, 99 Tabs needed, focus lost outside the panel. |
| **Phone is simple** | Single column, targets ≥ 44 px, no horizontal scrolling, content not covered by the dock. | Tables forced to shrink; 18 px links; menus truncated at 320 px. |
| **Consistent, not copied** | Same tokens and patterns; identity, content, and domain belong to the project. | Copying entire Gacha pages; using Gacha logos or data. |
| **Important information not hidden** | Critical text intact, readable without hover, or explained accessibly. | Contract warning truncated with ellipsis without a `title` or alternative text. |
| **Errors help** | Messages state what happened and how to fix it, near the cause. | "An error occurred", a disappearing toast for important errors. |
| **Motion explains** | Brief transitions for state changes; respect reduced motion. | Decorative animation, skeletons that shift the layout. |

---

## 7. Visual foundations

### 7.1 Token architecture

- All tokens live under the system namespace (VKBlue uses `:root` and `[data-theme='dark']`; external Gacha uses `.fl`) and switch theme via `data-theme="dark"`. The target project **must use its own namespace** (for example `.ds`) or `:root` that is not mixed with `.fl`; do not mix two token systems on the same element.
- Components **must use semantic tokens** (`var(--card)`, `var(--ink)`, `var(--act)`, and so on), not hex values, `rgb()`, or raw color names in component TSX/CSS.
- Exceptions for direct color values are allowed only for: the token file itself; canvas/PDF that takes colors from a token map and is documented; or transparent effects derived from tokens. Every exception is recorded.
- `body` and `color-scheme` follow the active theme through tokens, not hardcoded colors.
- **Core** tokens (base colors, accents, statuses, typography, radii, spacing, focus, dock) must not be changed per page. **Domain** tokens (for example colors specific to a business segment) must go through design approval and still have light/dark pairs.
- Tailwind 4 may be used for the `theme`, `base`, `utilities` layers and `@theme inline` mapping, but custom CSS remains the primary source. Do not add a UI kit.

### 7.2 Color tokens

The values below come from VKBlue `src/app/globals.css` (the table follows the VKBlue tokens used by the official shell). Token names in the target project may differ, but **their roles and light/dark pairs must be preserved** unless the project's brand identity requires another palette; the new palette must still pass contrast and color-blindness tests. VKBlue's authoritative list is in `vkblue/src/app/globals.css` (including `--brand-teks`, `--invline`, `--invsoft`, `--c1`–`--c4`, `--hm0`–`--hm4`, `--okbg`/`--okink`, `--warnbg`/`--warnink`, `--badbg`/`--badink`).

**Surfaces and text**

| Token | Light | Dark | Function |
|---|---|---|---|
| `--bg` | `#EBECEE` | `#08090B` | Page background |
| `--card` | `#FFFFFF` | `#15171A` | Card surface |
| `--ink` | `#0C0D10` | `#F3F5F8` | Primary text |
| `--mute` | `#5C6066` | `#989DA6` | Secondary text |
| `--line` | `#E3E5E8` | `#26292E` | Divider line |
| `--grid` | `#F1F2F4` | `#1D2024` | Fill and cell background |
| `--track` | `#ECEDF0` | `#1F2226` | Track and secondary button |
| `--soft` | `#E5E7EA` | `#282C32` | Hover/soft surface |
| `--thumb` | `#FFFFFF` | `#2F343B` | Selection marker on segments |
| `--off` | `#C6CAD1` | `#41464E` | Disabled control/rail |
| `--soon` | `#DEE1E5` | `#282B30` | Upcoming marker |
| `--face` | `#ECECEE` | `#3A3C40` | Avatar background without photo |

**Blue accent**

| Token | Light | Dark | Function |
|---|---|---|---|
| `--blue` | `#0F76FC` | `#1558C8` | Accent and light-theme focus ring |
| `--sky` | `#6EB1FF` | `#62ABFF` | Bright accent in dark theme, dark-theme focus ring |
| `--pale` | `#D3E6FD` | `#17335F` | Very light blue |
| `--onsky` | `#0C0D10` | `#0C0D10` (legacy) | Text on `--sky` surfaces |
| `--act` | `#0A6CF0` | `#0B62E4` | Primary action background |
| `--lit` | `#EAF3FF` | `#13233B` | Soft highlight |
| `--tint` | `#DCEBFF` | `#14294A` | Blue highlight background |
| `--tintink` | `#0A4DAE` | `#8CC2FF` | Text on `--tint` |

**Gradients, intensity scales, and status blocks**

| Token | Light | Dark | Function |
|---|---|---|---|
| `--ga`, `--gz`, `--ga2` | `#8CC1FF`, `#0F76FC`, `#A9CEFF` | `#1B56B8`, `#7DBBFF`, `#1F4C90` | Blue gradient (from, to, soft from) |
| `--r1`, `--r2`, `--peak` | `#CFE3FC`, `#3A8EFB`, `#12357F` | `#14315C`, `#2A78E4`, `#9CCDFF` | Low–high intensity (maps, heatmaps) |
| `--s1` | `#E5E7EB` | `#25282D` | Lightest neutral block |
| `--s2` | `#D2D6DD` | `#343840` | Medium neutral block |
| `--h1` | `#B4D4FF` | `#17417F` | Light blue block |
| `--h2` | `#93C2FF` | `#184D9C` | Medium blue block |
| `--h3` | `#6EB1FF` | `#1A5DC4` | Strong blue block |
| `--s3t` | `#0C0D10` | `#FFFFFF` | Text on blue blocks |
| `--s4` | `#0A6CF0` | `#62ABFF` | Full blue block (careful: not for bulk-completed status) |
| `--s4t` | `#FFFFFF` | `#0C0D10` | Text on `--s4` |

**Inverted cards, phone dock, and special surfaces**

| Token | Light | Dark | Function |
|---|---|---|---|
| `--inv` | `#0C0D10` | `#0B62E4` | Inverted card background (one prominent card per page) |
| `--invink` | `#F7F8FA` | `#F7FAFF` | Primary text on inverted cards |
| `--invmute` | `#A9AFB9` | `#D3E2FF` | Secondary text on inverted cards |
| `--inva` | `#7AB7FF` | `#D6E8FF` | Accent on inverted cards |
| `--invb` | `#1478FB` | `#FFFFFF` | Secondary accent on inverted cards |
| `--invoff` | `#32353B` | `#3C83EE` | Dimmed elements on inverted cards |
| `--invmiss` | `#575C65` | `#5E9CF3` | Missing elements on inverted cards |
| `--invrun` | `#FFFFFF` | `#0C0D10` | Running text/icons on inverted cards |
| `--dock` | `#0C0D10` | `#2C3036` | Phone bottom dock background |
| `--dockmute` | `#B4B9C2` | `#B4B9C2` | Inactive icons/labels in the dock |
| `--dockon` | `#0A6CF0` | `#62ABFF` | Active item marker in the dock |
| `--dockink` | `#FFFFFF` | `#0C0D10` | Text on the dock active marker |

**Gacha-specific tokens (external repo, not in VKBlue):** the tokens `--pale`, `--onsky`, `--lit`, `--ga*`, `--r1`/`--r2`/`--peak`, `--s1`–`--s4t`, `--h1`–`--h3`, and `--dock*` exist only in the external Gacha repo. VKBlue uses `--c1`–`--c4` and `--hm0`–`--hm4` for charts/heatmaps. This project is not required to bring Gacha-specific tokens.

**Color rules:**

- Status **must not** be distinguished by color alone; there must be an icon and/or text.
- Solid blue `--s4` must not be used to fill a board with completed statuses. Completed status uses a neutral surface with an icon/text; accent color is reserved for active selection, primary actions, or attention.
- Tokens `--h1`–`--h3` for charts/data blocks follow intensity order and must not be used as approval status without a label.
- All text colors must meet contrast 4.5:1 (normal text) and 3:1 (large text) in both themes. If text sits over a pseudo-element, the effective background color to test is that pseudo-element's color.

### 7.3 Typography

| Role | Font | Token | Laptop | Phone (≤ 760 px) | Notes |
|---|---|---|---|---|---|
| Page/card title | Funnel Display / Funnel Sans | `--title` | 15 px | 16 px | `h1`/`h2` heading; weight 600, line height ~1.3. |
| Body | Funnel Sans | `--text` | 14 px | 15 px | `body` base: 400, line height 1.35. |
| Small | Funnel Sans | `--small` | 13 px | 14 px | Metadata, tables, help. |
| Tiny | Funnel Sans | `--tiny` | 12 px | 13 px | **Absolute lower bound 12 px.** |
| Display number | Funnel Display | `--display` | `clamp(30px, 5.2vh, 44px)` | 34 px | Large title/hero; `letter-spacing: -.03em`; tabular figures. |
| Label/logo | Archivo | — | as needed | as needed | Special width/letter-spacing for wordmarks and brand labels. |

- Font names refer to Fontsource Variable: `Archivo Variable`, `Funnel Display Variable`, `Funnel Sans Variable`. Projects may use other legitimate font sources with the same roles.
- KPI numbers, currency, and numeric columns use `font-variant-numeric: tabular-nums`.
- There must be no UI text below 12 px. Badges, calendars, and shift chips must use `--tiny` minimum.
- Indonesian format for Indonesian-language projects: currency `Rp11.289.857`, date `24 Des 2026`, time `08.05`. Projects with other locales must define equivalent formats in the product PRD and use them consistently, including in PDFs/exports.
- Native date inputs follow the browser locale. Projects must choose a policy: (a) native input + project-formatted date helper text always visible, or (b) a custom date control. Test in `en-US` locale and the target locale.

### 7.4 Shape, spacing, and density

| Token/size | Value | Usage |
|---|---|---|
| `--r` | 20 px | Card, dialog, drawer radius. |
| `--r-dalam` / `--ri` | 10 px | Inner element, list item, cell radius. |
| `--r-kecil` | 12 px | Input, select, textarea, message box. |
| `--r-pil` | 999 px | Pill buttons, chips, badges, segments, dock. |
| Chip radius | 8–9 px | Schedule chips, board cards. |
| `--top-h` | 56 px | VKBlue topbar height (official shell). |
| `--side-w` | 252 px | VKBlue desktop sidebar width; collapse rail ~72 px. |
| Round button | 42 px (44 px on phone) | VKBlue `.ikon-btn`; minimum touch target 44 px on phones. |
| `--gap` | 14 px | Spacing between cards and main columns. |
| `--pad` | 20 px | Card padding; card horizontal padding 22 px. |
| Page padding | `12px` shell + `.page` `6px 8px 32px` | VKBlue `.shell`/`.page`; on phones `.page` uses 108 px bottom padding for the dock. |
| Control height | 44 px | All fields, action buttons, menu/drawer items; on phones all non-inline targets. |
| Small height | 34 px | Desktop only; on phones must rise to 44 px. |
| Switch height | 26 px + touch area | Additional touch area at least 44 px on phones. |

- Prefer subtle dividers (`--line`, `--grid`) and neutral backgrounds over shadows.
- Avoid three levels of nested cards. One main topic = one card.
- Vertical spacing between sections inside a card is about 18–22 px; spacing between elements in a form is 6 px label–control.

### 7.5 Icons, logos, and images

- Icons use the project's own SVG components, default size 18 px, `aria-hidden="true"` when decorative, and icon buttons must have accessible names (`aria-label` or hidden text).
- **The target project's logo must be its own.** Do not use Gacha logos, names, or emblems. Projects may use a simple text wordmark with the label font.
- Informative images must have meaningful `alt`; avatars without photos use initials on a `--face` background.
- Status icons must be consistent with status text, not contradictory decoration.
- Charts and maps must have textual alternatives (summary, table, or list).

### 7.6 Motion

- Transitions explain state changes: active pill, drawer, dialog, card, toast. Short duration (about 0.2–0.45 seconds), not delaying actions.
- `prefers-reduced-motion: reduce` must disable non-essential animations and transitions; transitions become 0 seconds or equivalent.
- There must be no endless repeating animation that distracts from work, except a subtle loading indicator.
- Do not move focus as an animation effect.

### 7.7 Light and dark themes

- The theme is chosen by the user and stored (cookie and/or `localStorage`); the initial preference is read on the server or before paint to prevent a flash of the wrong theme.
- The theme switch is a single control with role `switch`, the appropriate `aria-checked`, and a label that names the current theme/next action. In Gacha it is 90 × 48 px; minimum touch target 44 × 44 px.
- Both themes are tested for all pages, states, dialogs, toasts, charts, boards, and PDFs. The dark theme is not an automatic inversion; dark tokens are defined.
- `color-scheme: dark` is enabled in the dark theme so native controls (including date inputs) match.

---

## 8. Application shell

### 8.1 Anatomy

The official shell is the **VKBlue shell** (`AppShell`, `IsiSamping`, `DialogNavPonsel`) set through PRD v1.1 and ADR-001 (§20.3):

- **Desktop ≥ 961 px:** `.shell` is a grid `var(--side-w) minmax(0, 1fr)` (252 px sidebar + main area) with 12 px padding and 12 px gap. The left **sidebar** is sticky at viewport height and contains the logo, workspace picker, role-based navigation, and a help card. The 56 px **topbar** (`--top-h`) sits above the workspace and contains quick search, a period chip, the theme switch, notifications, and account.
- **The sidebar can collapse into a ~72 px icon rail.** State is stored in the `vk-side` cookie and read on the server so there is no layout flash on load. The toggle button has `aria-expanded` and `aria-controls`; while the rail is active, the topbar menu button remains present, and every rail item uses `aria-label` + tooltip.
- **Tablet ≤ 960 px:** the desktop sidebar is hidden; navigation opens via the topbar menu button as a native `<dialog>` **drawer** (focus enters, Escape closes, focus returns to the trigger). At 761–960 px there is **no bottom dock**.
- **Phone ≤ 760 px:** primary navigation uses a fixed 64 px **bottom dock**; the topbar contains the logo, search, theme, notifications, and compact account.
- **Settings pages** may use a 220 px left menu column on desktop; at ≤ 960 px the menu becomes navigation above the content/drawer, not a header pill.
- **There is no Gacha-style second tablet navigation row** and no centered pill header.

### 8.2 Breakpoints

| Range | Name | Required behavior |
|---|---|---|
| ≥ 961 px | Desktop | 252 px sidebar (or ~72 px rail) + 56 px topbar; dense multi-column layout; core home page fits in 1280 × 675. |
| 761–960 px | Tablet | Sidebar hidden; navigation via the topbar menu button + drawer; **no dock**; single-column content; no page horizontal scrolling. |
| ≤ 760 px | Phone | 64 px bottom dock with 4 items; single-column content; non-inline targets ≥ 44 px; no page horizontal scrolling at 320 and 390 px. |

VKBlue's main CSS breakpoints are **960 px** (sidebar → drawer) and **760 px** (dock); 600 px (bottom sheet/dialog/palette) and 380 px (topbar compaction) are supporting breakpoints. These values are the CSS implementation reference; testing is still done at actual widths 1280, 1024, 900, 761, 760, and 390 px (section 14).

### 8.3 Header and sidebar tools

| Tool | Required contract |
|---|---|
| **Logo** | Link to home with an accessible name; the project's own logo. On desktop it sits in the sidebar; at ≤ 960 px it appears in the topbar. |
| **Sidebar toggle** | Accessibly labeled button (`aria-label`, `aria-expanded`, `aria-controls`) that collapses the sidebar into a ~72 px rail and restores it; the `vk-side` cookie state is read on the server (no flash); while the rail is active, items use tooltip + `aria-label`. |
| **Topbar menu** | The menu button appears at ≤ 960 px and remains available while the rail is active; it opens a native `<dialog>` navigation drawer with focus entry, Escape, and focus return. |
| **Theme switch** | `role="switch"` with `aria-checked` or a button with a clear state label; target ≥ 44 × 44 px; theme stored via the `vk-tema` cookie without flash; icon is not the only indicator. |
| **Search** | A labeled button opens a native `<dialog>` (or equivalent modal dialog). Shortcut `Ctrl+K`/`Cmd+K` and `/` when focus is not in a field. `combobox` + `listbox` combination; up/down arrows, Enter selects, Escape closes; focus returns to the trigger. Empty and failure result states are clear. |
| **Notifications** | Accessibly named button (including the unread count if any) with `aria-expanded` + `aria-controls`. The panel uses a **non-modal disclosure** or a declared **modal dialog**; if a disclosure, Tab may leave and the panel closes. Must have loading (skeleton), empty, and failure + retry states. |
| **Account** | Button with the user's name and `aria-expanded` + `aria-controls`; the panel is a labeled navigation list or `role="menu"` with consistent arrow-key navigation (do not mix). Focus is managed per the panel pattern. Destinations include account items, settings, switch theme (on phones), and sign out. Confirm sign out if the action destroys the active session. |

**Defects that must not be inherited:** in Gacha (external repo), notifications drawer focus stays on the trigger and Tab can leave a still-open drawer; the account menu has no role and focus is not moved (F3). Target projects must apply the contract above from the start, including for VKBlue's drawer and panels.

### 8.4 Primary navigation and roles

- Menus are determined by **user role and page area**. Management menus must not appear for regular employees.
- Users with multiple roles may see menus matching their areas; do not mix them in one dock without clear rules.
- The active item is determined by the **longest path-prefix match** and marked with `aria-current="page"` plus a strong visual marker (`.nav-item.aktif` / `.dock-item.aktif`).
- Menu labels use everyday verbs/nouns matching the project domain, not internal technical terms.
- In the collapse rail, every item still has an accessible name and tooltip; menus visually hidden on phones must not also hide the page `h1` or important information.

**Gacha mapping example (external repo, not a requirement for other projects):**

| Role/area | Gacha desktop navigation | Gacha phone navigation |
|---|---|---|
| Employee (personal pages) | — (does not use the management menu) | Home (`/saya`), History, Request, Payslip, Account |
| Supervisor/HRD/Leadership on management pages | Navigation pill in the header | The same six destinations in the dock; at 320 px they must be shortened to fit |

**This project's mapping (Project Manager App):** the 4-item VKBlue dock is mapped to project menus, not HRIS — **Projects** (project list), **Board** (active project task board), **Members** (team members), and **Menu** (opens a drawer with full navigation + account). The desktop sidebar contains the same destinations with full labels.

### 8.5 Phone bottom dock

- Follows VKBlue: fixed at the bottom, 10 px left/right, bottom `max(10px, env(safe-area-inset-bottom))`, 64 px tall, 5 px padding, 22 px radius, semi-transparent `--card` background with a `--line` border (not Gacha's `--dock`). Only shown at **≤ 760 px**; at 761–960 px there is no dock.
- Contains **4 items**. The VKBlue default is Overview, Attendance, Employees, and Menu; for this project it is mapped to project menus (Projects, Board, Members, Menu), not HRIS menus. Each item is a link/button at least 48 px tall with an icon and a readable label; labels must be ≥ 12 px (fix VKBlue's default 10 px label). The active marker uses `--tint`/`--tintink` or equivalent tokens with an icon + text/aria.
- **Do not use `overflow: hidden` to clip items.** If 4 items do not fit at 320 px, shorten labels or move secondary destinations into Menu; no destination may be unreachable.
- Content must have at least 108 px bottom space so the last element and its focus ring are not covered. Toasts sit above the dock (VKBlue default `bottom: 84px`).
- Test: 320, 360, and 390 px, 400% zoom, keyboard focus on the first and last items, and the longest label.

**Defects that must not be inherited:** in Gacha (external repo) the 320 px dock truncates the `Reports` label (F8). Projects with more destinations must resolve this before release.

### 8.6 Focus, navigation, and orientation

- Provide a "Skip to main content" link to `<main id="konten">` as the page's first focus (VKBlue: `.lewati`).
- Every page has `<header>`, `<nav aria-label="Main navigation">`, `<main>`, and `<footer>` when relevant.
- After client-side navigation, move focus to the destination page's `h1` or to `<main>` and announce the page title; do not leave focus on the old link. The mobile drawer closes when the route changes.
- The document title (`<title>`) is unique per page and contains the page name + application name.
- Unknown routes, denied access, and errors must use the project language and sit inside the shell or a proper state page. **Do not** let the framework's default foreign-language 404 page appear to users.
- Unauthorized pages return the correct HTTP status (403) and still show an explanation and a way back; 404 pages return 404.
- Every page, including state pages, has **exactly one `h1`** visible or available to screen readers.

### 8.7 Shell checklist

- [ ] The VKBlue shell is tidy at 1280 × 675, 1024, 900, 761, 760, and 390 px: 252 px sidebar + 56 px topbar at ≥ 961 px; drawer via the menu button at ≤ 960 px; 64 px dock only at ≤ 760 px.
- [ ] The sidebar can collapse into a ~72 px rail; `vk-side` cookie state without flash; `aria-expanded`/`aria-controls` toggle; topbar menu button remains present while the rail is active; rail items have `aria-label` + tooltip.
- [ ] No centered pill header or second tablet navigation row.
- [ ] The 4-item dock works at 320, 360, and 390 px without clipped items; 761–960 px has no dock.
- [ ] Menus match roles; the active item is correct for nested paths and `aria-current` is set.
- [ ] Search, notifications, account, and theme meet the focus contract in section 8.3.
- [ ] A skip-to-content link exists; focus after client navigation is managed.
- [ ] 404, 403, error, and empty pages use the project language and have an `h1`.
- [ ] No `h1` is lost because of a mobile `display: none` rule.

---

## 9. Components

### 9.1 Core primitives that must be available

The following components are the **portable core**. Class and file names may differ; behavioral and visual contracts must be equivalent.

| Component | VKBlue reference (this repo) | Required contract |
|---|---|---|
| Application shell | `app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx` | 252 px sidebar + 56 px topbar, ~72 px rail, drawer ≤ 960 px, dock ≤ 760 px, header tools per section 8. |
| Icons | `icons.tsx` | Internal SVG, consistent size, decorative `aria-hidden`, named icon buttons. |
| Buttons | `.tombol`, `.tombol-utama`, `.tombol-ghost`, `.tombol-kecil` | One primary action per area; specific action label; hover, focus, active, disabled, loading states (`aria-busy`, prevent double click); target ≥ 44 px on phones. |
| Cards and grid | `.kartu`, `.page`, `.bagian` | Main container, radius `--r`, not excessively nested; collapses to one column on phones. |
| Status badge/chip | `.badge` | Icon + text; adequate contrast; not color alone. |
| Segment/tab | `.seg` | Clear single/multi selection; `aria-pressed` or the correct tab pattern; target ≥ 44 px on phones; internal scroll when long. |
| Tables | `.tabel`, `.tabel-gulir`, `.baris-klik` | Inside a card; recognizable headers (`scope`), action column with a hidden label; internal scroll, not page scroll; numeric columns right-aligned and tabular; linked rows or 44 px links on phones; empty state. |
| Forms | `.form`, `.bidang`, `.isian`, `.galat` | Labels visible and connected via `htmlFor`; help via `aria-describedby`; errors via `aria-invalid` + `role="alert"`; correct `autocomplete` and input types; save button near the end, clear cancel; single column on phones; `aria-busy` and disabled while processing. |
| Dialogs | `dialog.tsx` (`.dlg`, native `<dialog>`) | `aria-labelledby`, named close button, Escape closes when safe, background click closes when safe, focus enters and returns to the trigger, focus trapped natively. |
| Drawers/panels | `sidebar.tsx` (`DialogNavPonsel`), `topbar-panels.tsx` | Follow the drawer/panel pattern in section 8.3; must not rely on trigger behavior without focus management. |
| Toasts | `providers.tsx` (`.toast`) | `role="status"`/`aria-live="polite"`; at most 3 visible; auto-dismiss after about 4.5 seconds; not the only place for important error messages; do not cover the dock; can be paused/copied when containing important information. |
| Empty states | `.kosong` | Explain why it is empty and the next step; relevant action if any; use `h1` when the whole page is empty/a state. |
| Skeleton | `.sk`, `.kerangka-*` | Reserve space equivalent to the final content to prevent layout shift; `aria-hidden` or announce "Loading" once politely. |
| Calendar/date picker | Native date input (policy 7.3); Gacha `kalender.tsx` is external repo only | Full keyboard navigation, today/selected day labels, targets ≥ 44 px on phones, text ≥ 12 px; native input follows the date policy in section 7.3. |
| Avatar/photo | `ui.tsx` (`Avatar`) | Initials when no photo; meaningful `alt` when the photo is informative; never contains another project's personal data. |
| Charts | `charts.tsx` | Canvas/SVG with `role="img"` and a textual label/summary; slider handles operable by keyboard (arrows, Home/End) and named; table/text alternative for important values. |
| Maps | External Gacha repo only (`peta.tsx`); not in VKBlue | Equivalent textual location list; visible and reachable attribution; controls do not trap focus; do not rely only on pin color. |
| Quick search | `command-palette.tsx` | Dialog + combobox/listbox contract in section 8.3. |

### 9.2 Component state matrix

Every interactive component must define the relevant states:

| State | Requirement |
|---|---|
| Default | Function is recognizable; contrast and label are clear. |
| Hover | Subtle change that does not shift layout; not the only indicator. |
| Focus | `:focus-visible` visible: 2.5 px solid `--blue` ring (dark theme `--sky`), 3 px offset; not clipped by `overflow: hidden`; indicator contrast ≥ 3:1 against the background. |
| Active/selected | `aria-pressed`, `aria-selected`, `aria-current`, or `aria-checked` per the pattern; visual + nonvisual markers. |
| Disabled | Cannot be focused or activated; reason available when needed; opacity is not the only differentiator. |
| Loading | Preserves layout; `aria-busy`; prevents double clicks; skeleton/indicator can be announced. |
| Error | Near the control or in context; text explains the problem and fix; connected via `aria-describedby`/`role="alert"`. |
| Empty | Explanation + next step; no empty table without a message. |
| Success | Brief feedback (toast/inline status) that does not block the next task. |

### 9.3 Core vs domain components

| Category | May be brought to other projects | Example |
|---|---|---|
| **Portable core** | Yes, as patterns and code detached from the domain after the license is satisfied. | Tokens, shell, buttons, cards, forms, dialogs, toasts, tables, search, theme, calendar, charts, maps. |
| **Adapted patterns** | Yes, after separation from HRIS logic. | Status boards/progress cards, filtered reports, settings pages, payslips/PDFs, status badges. |
| **Gacha domain** | **Must not be copied wholesale**; build your own for the project domain. | Attendance, shift, leave, overtime, claims, cash advance, payroll, PPh 21, org chart, employee data pages and logic. |
| **Identity and data** | **Not allowed.** | Gacha logos, names, mascots, photos, CSV, test data, domain text, Foldline prompts. |
| **Legacy classes** | Do not copy. | Legacy Fairlead dashboard classes in `vk-blue.css` (external Gacha repo, not in this repo) unused by the core. |

### 9.4 Components not present in Gacha

New projects may need pagination, table sorting, action dropdowns, tooltips, file uploads, multi-step forms, custom date pickers, or text editors. That is normal. Requirements:

- Build them from the same principles and tokens, **without a new UI kit**.
- Meet equivalent accessibility contracts: name, role, keyboard, focus, 44 px targets on phones, dark theme, reduced motion.
- Add those components to the project catalog and record them in the adoption document.

---

## 10. Page templates

Templates are pattern arrangements, not files to copy. Every in-scope page must map to one template (or a declared combination).

### 10.1 Dashboard / home

- **Goal:** answer "what do I need to know and do now" at a glance.
- **Laptop:** a summary/hero with the main numbers and one prominent card, a row of KPIs, trend charts with range handles, and an activity or action list. The core home page must fit in 1280 × 675 without page scrolling.
- **Phone:** rearrange into one column; the most important card on top; do not shrink charts until unreadable. On phones, personal home pages may follow template 10.6.
- **Required:** one clear primary action per area; charts labeled and with a text summary; skeletons preserve size; empty data has an explanation and action link.
- **Anti-patterns:** five competing blue buttons; charts without numbers/legends; cards that jump when data arrives.

### 10.2 List + detail

- **Goal:** find one item, inspect the summary, then open details or perform an action.
- **Laptop:** a dense table inside a card with a sticky header and internal scroll; a detail panel (`.side`) shows the selected item's summary, status, and actions; the initial empty panel state must explain how to select an item.
- **Phone:** choose a card/priority-column pattern or clear internal scrolling; details become a separate page/sheet; row and link touch targets at least 44 px.
- **Required:** action column with a hidden header; the selected row is marked visually and with `aria-selected`; after selecting an item, focus can reach details/actions in ≤ 3 moves; search/filter have labels and can be reset.
- **Anti-patterns:** the whole table shrinks until text is 10 px; 34 px row links; details change without announcement and focus stays on the row; empty column headers.

### 10.3 Approval board / status board

- **Goal:** view the queue by stage, select an item, and decide quickly and safely.
- **Laptop:** stage columns with titles and counts; compact cards; a detail panel with the request content and clear decisions (`Approve`, `Reject`, other actions).
- **Phone:** show the board in a pattern that remains usable (horizontally scrolling columns with an indicator, or a list view per stage) along with a reachable detail panel.
- **Required:** completed status uses a neutral surface + icon/text, not a solid blue fill; active selection uses the accent; keyboard path to select a card then reach actions in ≤ 3 focus moves; drag (if present) always has a button/dialog alternative; rejection reason visible and connected to validation; counts and statuses announced.
- **Anti-patterns:** 80 blue cards dominating the board; cards operable only by drag; important summaries truncated with ellipsis without another way; progress color as the only stage differentiator.

### 10.4 Reports

- **Goal:** inspect aggregate data, filter periods, and export.
- **Laptop:** a filter row (date, range, segment) + export button; a dense report table with internal scroll, sticky first column, right-aligned tabular numbers; totals in the table footer.
- **Phone:** priority columns or summary cards; wide tables scroll inside the card; export remains reachable; `.taut` links inside reports use ≥ 44 px targets when standalone.
- **Required:** period filters use labels and project-formatted date helper text; zero numbers and empty data are distinguished; exports use the project's name/identity, not Gacha; export buttons have processing and error states.
- **Anti-patterns:** 18 px text links in report cells; `mm/dd/yyyy` dates without explanation; export files containing the Gacha logo.

### 10.5 Settings

- **Goal:** change configuration without risk and without losing changes.
- **Laptop:** left settings menu (220 px) + forms/cards on the right; clear section titles; save near the end of the form; clear cancel.
- **Phone:** the menu becomes navigation above the content or a drawer (not a header pill); single-column form; 44 px buttons; `h1` remains available even when the left menu is hidden.
- **Required:** every field labeled; per-control validation; confirmation for destructive actions naming the consequences; brief success status; buttons disabled while processing; settings tables have labeled action column headers.
- **Anti-patterns:** `h1` coming only from a menu that disappears on phones; buttons without action labels; saving directly without confirmation for destructive actions.

### 10.6 Personal home page on phones

- **Goal:** complete an individual's daily work one-handed: view status, check in/main action, view a summary, and open history.
- **Phone:** large clear clock/status, one prominent primary action button, summary cards (for example today's status, schedule, announcements), an inverted prominent card when needed, a 7-day strip, bottom dock, bottom padding ≥ 92 px.
- **Laptop:** if the same route is opened on a laptop, show a still-worthy version (not just an empty page).
- **Required:** status not by color alone; 44 px targets; minimum 12 px text; the primary action has processing, success, and failure states in context; location/camera permissions requested with an explanation and denial handling.
- **Anti-patterns:** primary action button without feedback; the clock takes so much space that important content is pushed far down; the dock covers the last card.

### 10.7 Request form (mobile-first)

- **Goal:** collect data with minimum effort and easily fixable errors.
- **Phone:** single column; labels visible above controls; controls ≥ 44 px; group sections with headings; summary before submit for long flows; full-width submit button near the bottom of the flow; clear cancel.
- **Laptop:** two columns allowed for paired short fields; wide columns for long text.
- **Required:** validation near the control and announced; focus to the first error or a linkable error summary; dates follow policy 7.3; uploads explain type/size and show file names; prevent double clicks; after success, direct to a clear success page/state.
- **Anti-patterns:** placeholder as label; errors only in a toast; disabled buttons without a reason; date inputs without project-formatted helper text.

### 10.8 Sign in / authentication

- **Goal:** sign in quickly, safely, and clearly when it fails.
- **All sizes:** a compact centered card; project logo and name; title and brief instructions; labeled controls; primary button; help/privacy policy links when relevant.
- **Required:** empty validation and credential errors shown inside the page with `role="alert"`; messages do not leak whether the email is registered; lockout messages explain the next step; focus visible; correct `autocomplete` (`username`, `current-password`); buttons loading and disabled while processing.
- **Anti-patterns:** English framework error messages; relying on red alone; a card without an `h1`.

### 10.9 State pages (403, 404, error, empty, offline)

- **Goal:** tell the user what happened and what they can do.
- **Structure:** clear `h1`, a short sentence, one or two relevant actions (back, try again, contact admin). May sit inside the shell or on a standalone page that still uses the tokens and theme.
- **Required:** 404 for unknown routes at the application root and in the project language; 403 for denied access; `error` provides retry; offline mode explains limitations; all are keyboard accessible and have a document title.
- **Anti-patterns:** the framework's default 404 page; `b`/`span` without a heading; a "No access" message without a way back.

### 10.10 PDF export / print (if any)

- **Goal:** produce an official document consistent with the application.
- **Required:** project-owned identity, logo, and data; number/date formats per locale; readable, non-truncated text; clear file names; preview or processing status; do not copy the Gacha payslip template.
- **Anti-patterns:** using Gacha logos/names; another project's test data in documents.

### 10.11 Cross-template rules

- Every page: exactly one `h1`, unique document title, one prominent primary action.
- Loading, empty, failure, and success states are considered for every list, form, and dynamic panel.
- No important information appears only on hover or is truncated without an alternative.
- At 390 and 320 px there is no page horizontal scrolling; wide tables scroll inside their card.
- All non-inline targets on phones are ≥ 44 px, including table row links and action links.
- Charts, maps, and canvases have textual alternatives reachable by keyboard.

---

## 11. System states and feedback

| State | Component | Rule | Example message |
|---|---|---|---|
| Loading | Skeleton `.rangka` / indicator | Reserves space; does not replace the whole page when only one section loads; `aria-busy` on the container. | "Loading data..." (announced politely, not repeatedly). |
| Empty | `.kosong` | Explains the cause and next step; relevant action; `h1` when the whole page. | "No requests yet. Submit a leave request from the button below." |
| Failure | `.galat` / `.form-alert` | Appears near the context; states what happened and how to fix it; retry button; not only a toast. | "Data failed to load. Check your connection and try again." |
| Success | Toast / inline status | Brief, non-blocking; not the only record of important changes. | "Changes saved." |
| Unauthorized | 403 page | Explains the access boundary and way back; correct HTTP status. | "This page is for managers only. Back to home." |
| Not found | 404 page | Project language; home link; 404 status. | "Page not found." |
| Unexpected error | Error page | Stays within the design; retry button; no technical details leaked. | "Something went wrong opening this page. Try again." |
| Processing | Button | `aria-busy`, disabled, clear text/indicator; prevent double clicks. | "Saving..." |

**Toast:** at most 3 visible, `role="status"`/`aria-live="polite"`, disappears after about 4.5 seconds, positioned above the dock (not covering it), does not contain destructive actions that cannot be undone. Validation errors and important failures must stay on the page until fixed.

---

## 12. Language, content, and format

### 12.1 Language principles

- Use the project language (English by default) that is short, plain, and work-oriented. Avoid internal technical terms on screen.
- Consistent address form (for example "you" or a neutral form); do not mix Indonesian and English within one flow.
- Buttons use specific verbs: `Save changes`, `Submit request`, `Try again`, not `OK` or `Submit`.
- Page titles answer the user's work: `Request leave`, `Request approvals`, `Attendance recap`.
- Status uses everyday words: `Not checked in`, `Waiting for supervisor`, `Approved`, `Rejected`, `Failed to send`.
- Style guide for projects in other languages: translate these principles, not word for word; make sure text lengths are tested on buttons and the dock.

### 12.2 Message patterns

- **Validation errors:** what is wrong + how to fix it, near the control. Example: "End date cannot be before start date."
- **System errors:** what happened + next step. Avoid codes and technical traces. Example: "Data failed to load. Check your connection and try again."
- **Destructive confirmation:** state the consequences and scope. Example: "Delete this pattern? Schedules using this pattern will return to the default pattern."
- **Empty:** cause + action. Example: "No data yet for this month."
- **Success:** brief and specific. Example: "Request sent and waiting for supervisor."

### 12.3 Number, date, and text format

- Indonesian format: `Rp11.289.857`, `24 Des 2026`, `08.05`; consistent short month names (`Jan`, `Feb`, `Mar`, `Apr`, `Mei`, `Jun`, `Jul`, `Agu`, `Sep`, `Okt`, `Nov`, `Des`).
- Numbers in columns and KPIs use `tabular-nums`; units and symbols do not separate across lines.
- Date inputs: mandatory policy in section 7.3. Never rely on the browser locale to convey the format to users.
- Critical text (contract warnings, request summaries, deadlines, status) must not be truncated without a readable alternative, including on touch devices. `title` is only supplementary, not the only way.
- File names, downloads, and PDFs use the project name and date formats users understand.
- Do not display personal data, full NIK, bank account numbers, or salaries in URLs, logs, or error messages. Mask/omit per product policy.

---

## 13. Accessibility — WCAG 2.2 Level AA

Accessibility is a **release requirement**, not an optional extra. All of the following criteria must be met for every in-scope route, in both themes.

### 13.1 Measurable criteria

| ID | Criterion | How to prove it |
|---|---|---|
| **A11Y-01** | Every page and state page has **exactly one `h1`** visible or available to screen readers; `h1` is not lost due to mobile rules. | axe `page-has-heading-one` = 0; DOM inspection at 390 and 1280. |
| **A11Y-02** | Complete landmark structure: `header`, labeled `nav`, `main`, `footer` when needed; a "Skip to main content" link; unique, descriptive `<title>`. | Inspection + keyboard test + screen reader. |
| **A11Y-03** | Logical heading order without level jumps; DOM order matches visual order. | axe `heading-order`; inspection. |
| **A11Y-04** | All functions can be completed with keyboard alone; logical focus order; no focus traps outside legitimate modals. | Manual keyboard test of every main flow. |
| **A11Y-05** | Focus is always visible: 2.5 px solid `outline` (`--blue`; `--sky` in dark theme), 3 px offset; indicator contrast ≥ 3:1; not clipped by `overflow: hidden`. | Focus screenshots in both themes; measure contrast. |
| **A11Y-06** | Modal dialogs/drawers: focus enters the panel when opened, is trapped inside, Escape closes when safe, focus returns to the trigger; the trigger has `aria-controls`/`aria-expanded` per the pattern. | Keyboard test + axe `aria-*`; focus script. |
| **A11Y-07** | Non-modal panels/menus: appropriate role and name, can be closed with Escape, do not make focus "disappear"; trigger and panel connected via ARIA. | Keyboard test + screen reader. |
| **A11Y-08** | Lists/boards: after selecting an item, actions in the detail panel can be reached in **≤ 3 focus moves**, or actions are available directly on the item; drag always has a keyboard/button alternative. | Keyboard test: select the first item, count Tabs to the action button. |
| **A11Y-09** | After client-side navigation, focus moves to the destination page's `h1`/`main` and the page change is announced sensibly. | Keyboard test + screen reader. |
| **A11Y-10** | Semantic elements: `button` for actions, `a` for navigation; every field has a connected visible label; correct `autocomplete` and input types; errors use `aria-invalid` + `aria-describedby` + `role="alert"`; focus is directed to the error. | axe `label`, `form-field-multiple-labels`; form test. |
| **A11Y-11** | Icon buttons have accessible names; decorative icons `aria-hidden`; informative images have `alt`; avatars without photos use readable initials. | axe + inspection. |
| **A11Y-12** | Tables use `th`/`scope` (or `aria-label`/`caption`); action columns have a hidden label; sort state (if any) is announced; wide tables scroll inside the card. | axe `empty-table-header`, `th-has-data-cells`; inspection. |
| **A11Y-13** | Status/toast messages are announced (`role="status"`/`aria-live="polite"`); validation errors and important failures do not appear only as toasts. | Screen reader test + inspection. |
| **A11Y-14** | At ≤ 760 px width, **all non-inline targets are at least 44 × 44 px**: buttons, navigation links, menu/drawer items, form controls, table row links (`td a`), `.taut` action links, export links, targets in reports. Links inside sentences may use the WCAG 2.5.8 exception (≥ 24 px or adequate spacing) and must be registered as exceptions. | Automated 44 px report at 390 px = 0 non-inline violations; manual test at 320 and 360 px. |
| **A11Y-15** | No function depends on complex motion/drag; every drag/slide has a button/dialog alternative; nearby targets do not overlap. | Test boards, schedules, charts. |
| **A11Y-16** | Reflow at 320 px (equivalent to 400% zoom at 1280 px): no page horizontal scrolling, no clipped navigation/dock items, no lost content/focus. | 320 px sweep + 400% zoom; screenshots. |
| **A11Y-17** | Text contrast ≥ 4.5:1 (normal) and ≥ 3:1 (≥ 18.66 px bold or ≥ 24 px); UI components/focus indicators ≥ 3:1; measured against the **effective background**, including pseudo-elements, in both themes. | Manual contrast evidence sheet per color pair; review every axe `color-contrast` "incomplete" item. |
| **A11Y-18** | Status not by color alone: icons and/or text; links not distinguished by color alone (underline when inline); charts use patterns/labels besides color. | Inspection + color-blindness test. |
| **A11Y-19** | No UI text below 12 px; 200% text zoom and text spacing settings do not lose content/function; critical information is not truncated with ellipsis without an alternative. | Font-size inspection; 200% zoom test; long-text check. |
| **A11Y-20** | Charts, maps, and canvases have `role="img"`/equivalent with a textual summary; keyboard controls (sliders, handles) have names, values, and can be operated with arrows/Home/End; maps have an equivalent location list. | axe + keyboard test + screen reader. |
| **A11Y-21** | `prefers-reduced-motion: reduce` disables non-essential animations/transitions; no content flashing > 3 times per second. | CSS media emulation test; inspection. |
| **A11Y-22** | No automatic context changes on focus/input without warning; destructive actions ask for confirmation explaining the consequences. | Manual flow test. |

### 13.2 Verification method

1. **axe-core** on all routes × roles × viewports (at least 390 and 1280) × both themes, with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`. Target: **0 confirmed violations**. `color-contrast` violations marked *incomplete* must be reviewed manually, not ignored.
2. **44 px target test** automatically at 390 px: collect all `a`, `button`, `[role="button"]`, `input`, `select`, `textarea`, `[role="switch"]`, `[tabindex="0"]`, excluding inline links inside paragraphs with an explicit list. Target: 0 violations.
3. **Manual contrast sheet**: list token pairs and specific components (active sidebar/rail/dock items, status cards, badges, primary buttons, focus in both themes, inverted cards, dock, text on `--tint`, `--act`, `--c1`–`--c4`). Save the ratio values.
4. **Manual keyboard script** for every main flow: Tab from the start (skip-to-content link → header), open/close search, open/close bell and account, select a list/board item then reach actions, fill a form with errors then fix them, confirmation dialog, Escape at every layer.
5. **Basic screen reader test** (NVDA on Windows or VoiceOver on macOS/iOS, at least one combination): heading list, landmarks, form labels, error/toast announcements, dialog names, tables.
6. **200% text zoom and 400% page zoom** at 1280 px; **prefers-reduced-motion**; both themes.

### 13.3 Audit defects that must be prevented

| From the audit | Required prevention |
|---|---|
| F1 row/`.taut` links below 44 px | The 44 px test covers `td a` and action `.taut`; not just `td button`. |
| F2 board needs 99 Tabs | A11Y-08 test for every board/list with a detail panel. |
| F3 drawer/menu focus | Apply A11Y-06/07 from the first shell. |
| F4 missing `h1`, English 404 | Test `page-has-heading-one` for all routes including state pages; project-language root 404. |
| F7 empty action header | All action columns use a hidden label. |
| F8 320 px dock truncated | Test 320 px and 400% zoom. |
| F9 10.5–11 px text | 12 px lower bound tested automatically. |
| F5 contrast over pseudo-elements | Manual effective-background test. |

---

## 14. Responsive and QA viewport matrix

### 14.1 Required viewport matrix

| Width × height | Reference device | Pass requirement |
|---|---|---|
| 320 × 568 | Very small phone / 400% zoom at 1280 | No page horizontal scrolling; all navigation destinations reachable; no labels truncated without an alternative; text ≥ 12 px; 44 px targets. |
| 360 × 800 | Common Android phone | Same as 320; dock fits; no content covered. |
| 390 × 844 | Reference phone (Gacha audit) | No horizontal scrolling; all non-inline targets ≥ 44 px; last content and its focus above the dock; single-column forms. |
| 760 × 900 | Phone upper bound | 64 px 4-item dock visible; 0 horizontal scrolling; all non-inline targets ≥ 44 px; last content above the dock. |
| 761 × 1024 | Tablet lower bound | Sidebar gone; topbar menu button opens the drawer; **no dock**; no page horizontal scrolling. |
| 900 × 900 | Tablet | Drawer via the menu button; no dock; single-column content; header does not collide. |
| 960 × 1024 | Tablet upper bound | Drawer via the menu button; no dock; transition to sidebar happens right after 960. |
| 1024 × 675 | Small laptop | 252 px sidebar + 56 px topbar; also test the ~72 px rail (`vk-side` cookie) without flash; dense content readable; no horizontal scrolling. |
| 1280 × 675 | Reference laptop | Sidebar/rail + 56 px topbar; core home page fits without page scrolling (content height ≤ viewport height); tables scroll inside the card; one primary action visible. |
| 1366 × 768, 1440 × 900 | Common laptops | Layout widens sensibly; no overly long text lines; components do not stretch excessively. |

### 14.2 Data and state scenarios

Test each template with: empty data; large data (at least 50 rows or 80 cards); long text (person names, job titles, request summaries); no photos; large numbers; mixed statuses; slow loading; network errors; and low access rights. These states often reveal problems invisible with tidy sample data.

### 14.3 Evidence to store

- Screenshots at 390, 760, 900, 1024, and 1280 px for each in-scope route, both themes (may be combined into one file per route); include a screenshot of the 72 px sidebar rail at 1280 px.
- axe results (JSON) and a 0-violation summary.
- 44 px target test report at 390 and 320 px.
- Manual contrast sheet.
- Checked keyboard checklist with tester notes.
- Production build performance report.
- Record of approved deviations (if any).

---

## 15. Performance and technical quality

### 15.1 Measurable targets

| Aspect | Target | How to measure |
|---|---|---|
| Main page load | Main content visible **< 2 seconds** on a laptop with a production build and target network conditions. | Lighthouse/WebPageTest/local production build measurement; record device, network, route. |
| Layout stability | CLS < 0.1. | Lighthouse/Performance panel; skeleton reserves space; fonts do not shift text. |
| Interaction response | INP < 200 ms for main interactions (select card, open dialog, save). | Lighthouse/Performance panel on a production build. |
| Charts | Smooth motion; does not block input; `prefers-reduced-motion` respected. | Manual test + Performance panel. |
| Theme | No flash of the wrong light/dark theme on load; preference stored. | Reload test with dark theme and slow network. |
| CSS | Core and domain separated; domain is not loaded on routes that do not need it. | Measure file/bundle size; inspect `<link>`/imports. |
| Fonts | Number of families as needed; `font-display: swap` or equivalent; preload when needed. | Lighthouse/Network panel. |
| Dependencies | No UI kit; new dependencies must be justified and reviewed for license/size. | Dependency list in the PR. |

**Important:** development server times (such as p50 810 ms/p95 2.103 ms in the Gacha audit) are **not proof** of meeting production targets. Performance audits are done on a production build.

### 15.2 Implementation principles

- Do not trade accessibility for speed: hiding focus, removing labels, or delaying important content rendering must not be optimizations.
- Use `loading="lazy"` for below-the-fold images and avoid loading heavy maps/charts before needed.
- Slow data may load progressively with skeletons that preserve layout; do not hold the whole page for one widget.
- Animations use only properties that do not trigger excessive layout recalculation; respect reduced motion.
- Avoid `!important` as a primary tool; if forced to override old styles, comment the reason and record the debt.
- Do not add large date/format libraries just for `Rp`/Indonesian date formats; small tested utils are better.

---

## 16. File architecture and governance

### 16.1 Recommended structure

The following structure is a reference; folder names may follow project conventions. What is binding is **core–domain separation** and **a single token source**.

```text
src/
├─ app/
│  ├─ globals.css              # light/dark tokens, reset, utilities, shell (the only core hex file)
│  ├─ komponen.css             # buttons, forms, cards, badges, tables
│  ├─ overlay.css              # dialogs, drawer, toast, palette, breakpoints 960/760/600/380
│  └─ <domain>/                # pages/domain; domain CSS loaded only when needed
├─ components/                 # VKBlue equivalent; core components do not import domain/business actions
│  ├─ app-shell.tsx            # shell: sidebar, topbar, rail, dock
│  ├─ sidebar.tsx              # sidebar, workspace picker, phone drawer
│  ├─ topbar-panels.tsx        # notifications, account menu, help
│  ├─ dialog.tsx, providers.tsx
│  ├─ command-palette.tsx, icons.tsx, ui.tsx, charts.tsx
│  └─ <domain>/                # project domain-specific components
├─ lib/
│  └─ format.ts                # currency, dates, numbers per locale
├─ aksi/                       # project business logic (unknown to core components)
└─ uji/ or tes/                # unit, E2E, a11y tests
```

### 16.2 Dependency rules

- `komponen/ds` **must not** import `aksi`, databases, domain models, or domain components.
- Domain components **may** import core primitives.
- Core tokens are defined only in `tokens.css`; domain files must not redefine base colors or write hex values for components.
- One class prefix per system (Gacha: `.fl`). Target projects choose their own prefix, for example `.ds`, and do not mix it with `.fl` on the same element.
- Projects using Tailwind 4: keep the layer order `theme`, `base`, `components`, `utilities`; import core CSS inside `components`; map tokens to utilities via `@theme inline` if needed.
- Projects on other stacks (Vue, Svelte, Laravel, Django, and so on) are still bound by the visual and behavioral contract of this PRD; port tokens and components manually, do not treat Next/React as mandatory.

### 16.3 Retrofit on Gacha or old projects

- Split old CSS into: **tokens**, **core** (shell + primitives), **domain patterns**, and **legacy**. Do not delete classes that are still referenced before the inventory shows zero references.
- Replace inline hex (external Gacha: `gacha.css` lines 2–4, `/saya`, maps, PDFs) with tokens or a documented token map.
- Do not move all old rules to a new file with a new name; that moves debt, not solves it.
- Remove legacy rules only after the last route using them passes DoD and there are no references in code.

### 16.4 Change governance

- Changes to core tokens must include: reason, light and dark values, contrast evidence, screenshots of affected pages, and a change note in the adoption document.
- Adding a core component must include: behavior contract, complete states, keyboard test, and usage example.
- Changes to documents: update the version and record them in section 21 (change history).
- License review is repeated if the project's type of use changes (for example from learning to commercial).
- The target project's adoption document should contain: the PRD version followed, list of in-scope routes, added components, approved deviations, and latest QA results.

---

## 17. Adoption plan for new projects

Phases may be combined for small projects, but **exit gates must not be skipped**. Each phase produces an inspectable artifact.

| Phase | Work | Output | Exit gate |
|---|---|---|---|
| **0. License and decisions** | Verify Foldline; choose mode A; set the first route scope, roles, language/locale, project identity/logo; assign owners. | License note; route and role list; stack decision; logo plan. | All §3.3 items filled; no unanswered license questions. |
| **1. Foundations** | Set up the project; light/dark tokens; fonts; Tailwind layer (if used); format utils; theme switch; `tokens.css` as the only source of core colors. | `tokens.css`, `globals.css`, format utils, stored theme. | Tokens complete and equivalent; no hex outside token files; theme does not flash; main color pair contrast measured. |
| **2. Shell** | Build the VKBlue shell: 252 px sidebar + 56 px topbar with a ~72 px rail (`vk-side` cookie, `aria-expanded`/`aria-controls` toggle), drawer ≤ 960 px via the topbar menu button, 64 px dock ≤ 760 px, role navigation, search, notifications, account, skip-to-content link, 403/404/error pages; focus after navigation. | Application shell + state routes. | Checklist 8.7 passes; 1280/1024/900/761/760/390 tested; rail without flash; focus contract 8.3 passes. |
| **3. Primitives** | Build the core components in section 9.1 and state matrix 9.2; create an internal component lab route (not needed for users) or sample page. | Core component catalog. | Every component passes keyboard, axe, 44 px on phones, both themes; no core component imports the domain. |
| **4. First vertical slice** | Choose one main flow from the product PRD (for example list → detail → action, or form → validation → success); implement with real data and all states. | One complete flow usable by users. | Page DoD 19.3 passes; flow completed with keyboard; 44 px; 320/390/1280; empty/error/loading/success states; production build performance evidence. |
| **5. Page expansion** | Apply section 10 templates to the next routes; recommended order: list+detail → form → settings → dashboard → reports → board → PDF. | All in-scope routes. | Every route passes 19.3 before the next route starts; adoption document updated. |
| **6. QA and handover** | Run matrices 14 and 13.2; complete evidence; clean dead code; write adoption and risk notes. | QA evidence pack; handover document. | Checklist 19.2 passes; no open High findings; remaining risks recorded. |

**Phase 4 rule:** do not start a big dashboard or decorative charts before one complete workflow passes. A beautiful dashboard whose forms cannot be used by keyboard is not a successful adoption.

---

## 18. Retrofit plan for existing projects

Retrofit means **replacing appearance and interaction without changing business contracts**. Data, URLs, authentication, authorization, and workflows must keep working during and after migration.

### 18.1 Principles

- **Audit-first.** The baseline is taken before touching code.
- **Coexistence.** New styles live under their own prefix/namespace; old styles are not changed globally.
- **Vertical slices.** One route is finished and released, then the next.
- **Reversible.** Every route can be reverted until declared stable.
- **No permanent style mixing.** Old pages may exist temporarily, but there must be a migration list and schedule.

### 18.2 Retrofit stages

| Stage | Work | Output | Exit gate and rollback |
|---|---|---|---|
| **R0. Baseline and permission** | Verify license and type of use. Inventory user-facing routes, roles, components, CSS files, old tokens. Take 390 and 1280 screenshots (both themes), baseline axe results, production build load times, and the main flow list. Group routes into section 10 templates and priorities. | Baseline document; route map; license note. | Baseline comparable; license passes. Rollback: no code changes. |
| **R1. Token and CSS isolation** | Create a new namespace/prefix; move core tokens into a separate file; limit `body`/reset so it does not leak; import layers in the right order; prepare format utils. | `tokens.css`, `core.css`, import rules. | Old pages are visually unchanged (compare baseline screenshots); new tokens pass contrast. Rollback: remove the new CSS imports. |
| **R2. Shell island** | Build the new VKBlue shell in a route group/layout or feature that can be enabled per route; mount the 252 px sidebar + 56 px topbar (~72 px rail), drawer ≤ 960 px, dock ≤ 760 px, search, notifications, account, theme, state pages. Do not move all routes at once. | New shell behind a flag; at least one empty/test route can be opened. | Menus match roles; no CSS leakage into old pages; focus contract 8.3 passes; 404/403 available. Rollback: turn off the route flag. |
| **R3. Primitives and adapters** | Build core components; for old controls, create wrappers/adapters or map old classes to new primitives (buttons, fields, cards, tables, dialogs, toasts, states). Do not change business logic. | Core primitives + adapters; internal lab page. | Every primitive passes keyboard, axe, 44 px, both themes, reduced motion. Rollback: old components remain until adapters are stable. |
| **R4. Pilot vertical slice** | Choose 1–2 pilot routes (see 18.3). Migrate the whole flow: appearance, loading/empty/error/success states, validation, focus, text. Measure before–after. | Pilot routes passing DoD + comparison report. | DoD 19.3 passes; axe 0 confirmed violations; 44 px targets; 320/390/1280; production build performance; no functional regression. Rollback: route flag returns to the old appearance. |
| **R5. Gradual page migration** | Continue per route or small group; order: list+detail → form → settings → dashboard → reports → board → PDF; update navigation only after routes are ready; record progress. | Migrated route list + QA evidence per route. | Every route passes 19.3 before the next; no half-old-half-new route on one page. Rollback: per route. |
| **R6. Full QA and cleanup** | Run all matrices 13 and 14 on migrated routes; remove old classes/components with zero references; update the adoption document; hand over risk notes. | Complete QA evidence; clean old CSS; handover document. | Checklist 19.2 passes; no references to legacy CSS in new routes; emergency rollback documented. |

### 18.3 Choosing a pilot route

Choose the route with the best score on these criteria:

| Criterion | Weight | Notes |
|---|---|---|
| User value | High | Frequently used flows with known UI complaints. |
| Template representativeness | High | Covers list+detail or forms with complete states. |
| Change risk | Low–medium | Does not touch critical calculations without adequate tests; does not block money/payroll flows. |
| Dependencies | Low | Few custom components; data ready. |
| Rollback ability | High | Can be isolated with a flag/route. |

Avoid choosing a decorative home page as the first pilot if no complete workflow exists yet. Avoid choosing the most sensitive calculation page as the first experiment.

### 18.4 What must not be done during retrofit

- Copying entire Gacha pages or deleting old domain logic "because the appearance already exists".
- Changing routes, API contracts, or authorization rules just to fit a template.
- Injecting new global CSS that changes unmigrated pages.
- Keeping two shells/navigations for routes declared complete without a written decision.
- Removing old CSS before proving zero references.
- Postponing accessibility tests until the end; every route must pass when merged.

### 18.5 Rollback strategy

- Keep a flag per route or route group (config/route group) that can select the old or new shell.
- Separate core and domain CSS files so removing imports restores the old appearance without changing logic.
- Do not remove old components until the last route using them is migrated and a stable period has passed.
- Record rollback steps in every migration PR.

### 18.6 Single-page or component adoption (mode D)

For projects that only want to fix one page:

1. Run a brief R0 specific to that page.
2. Create styles/namespace **scoped** to the page/component (do not touch global `body` or other pages' resets).
3. Take only the tokens and primitives needed; rebuild the page with the matching template.
4. Make sure DoD 19.3 passes for that page; test that other pages are unchanged.
5. Record that this page uses the new system while others do not yet; decide whether follow-up migration will happen.

---

## 19. Definition of done, acceptance, and evidence

### 19.1 Three levels of done

1. **Done per page/route:** passes checklist 19.3, merged, evidence stored.
2. **Done per wave:** all routes in the wave pass 19.3, no regression on completed routes, documents updated.
3. **Adoption done:** all in-scope routes pass, release checklist 19.2 passes, legacy CSS clean, documentation and remaining risks handed over.

### 19.2 Release checklist

**License and identity**

- [ ] Type of use and license match (this project: VKBlue MIT + `LICENSE-NOTES.md`; projects using Gacha/Fairlead material: Foldline account per §3.1).
- [ ] Logo, name, and identity belong to the project; no Gacha logo/name.
- [ ] No Gacha sample data, photos, CSV, NIK, bank accounts, salaries, or PII in code, database, screenshots, or PDFs.
- [ ] No Gacha HRIS domain pages copied wholesale.

**Foundations**

- [ ] Light and dark tokens complete; no core color hex/rgb outside `tokens.css` (documented exceptions).
- [ ] `body` and `color-scheme` follow the theme through tokens.
- [ ] Typography, radii, spacing, and number/date formats per section 7.
- [ ] No UI text below 12 px.
- [ ] `prefers-reduced-motion` respected.
- [ ] Tailwind (if present) only for the defined layers; no new UI kit.

**Shell and components**

- [ ] VKBlue shell: 252 px sidebar + 56 px topbar at ≥ 961 px; ~72 px rail with `vk-side` cookie without flash, `aria-expanded`/`aria-controls` toggle, topbar menu button remains present, rail items have `aria-label` + tooltip; drawer ≤ 960 px; no dock at 761–960 px; 64 px 4-item dock at ≤ 760 px.
- [ ] Role-based menus; active item per longest prefix and `aria-current`.
- [ ] Search, bell, account, and theme meet the focus contract in section 8.3.
- [ ] Skip-to-content link exists; focus managed after client navigation.
- [ ] Core primitives and new components meet state matrix 9.2.
- [ ] Core components do not import domain, business actions, or databases.

**Accessibility**

- [ ] axe: 0 confirmed violations on all in-scope routes, both themes, 390 and 1280 px.
- [ ] All `color-contrast` *incomplete* items manually reviewed; contrast sheet filled.
- [ ] Exactly one `h1` on every page, including 403, 404, error, and empty states.
- [ ] 0 non-inline targets < 44 px at 390 and 320 px; inline link exceptions listed.
- [ ] All main flows completed with keyboard; dialogs/drawers/menus manage focus; boards/lists reach actions in ≤ 3 focus moves.
- [ ] All fields labeled and errors connected; icon buttons named; images have `alt`.
- [ ] Action column headers labeled; tables use `scope`.
- [ ] Status not by color alone; inline links not by color alone.
- [ ] 200%/400% zoom tests, reduced motion, and basic screen reader tests completed.

**Responsive and performance**

- [ ] No page horizontal scrolling at 320 and 390 px; dock not clipped and does not cover content/focus.
- [ ] Core home page fits in 1280 × 675; tables scroll inside the card.
- [ ] 761, 760, 900, 960, 1024, 1366 px pass matrix 14.1; no centered pill header or second tablet row.
- [ ] Production build: main page < 2 seconds, CLS < 0.1, INP < 200 ms on target devices; evidence recorded.
- [ ] Dark theme does not flash on reload.

**Content and documentation**

- [ ] Consistent language; buttons use verbs; errors explain the problem and fix.
- [ ] Critical text not truncated without an alternative; dates follow policy 7.3.
- [ ] 404/403/error pages use the project language and correct HTTP statuses.
- [ ] Adoption document contains PRD version, in-scope routes, added components, deviations, QA results, and remaining risks.
- [ ] Rollback notes available for retrofits.

### 19.3 DoD per page/route

A new route may be considered complete when **all** of the following are true:

- [ ] The page goal and one primary action are clear; it maps to a section 10 template.
- [ ] Exactly one `h1`; unique document title; landmarks and skip-to-content link work.
- [ ] All relevant states are available and tested: loading, empty, failure + retry, success, unauthorized, large data, long text.
- [ ] Keyboard: the whole flow completes without a mouse; focus visible and ordered; initial/final focus in dialogs, drawers, menus, item selection is correct.
- [ ] 390 px: 0 horizontal scrolling; 0 non-inline targets < 44 px; text ≥ 12 px; dock does not cover content.
- [ ] 320 px: 0 horizontal scrolling; all navigation/destinations reachable.
- [ ] 1280 × 675: tidy laptop layout; for dashboards, fits without page scrolling.
- [ ] 761/760/900/960/1024 px: sidebar/rail, drawer, dock, and content do not collide.
- [ ] Light and dark themes both pass contrast and readability; axe 0 confirmed violations.
- [ ] Critical text intact; dates/numbers follow project formats; no internal technical terms.
- [ ] Charts/maps/canvas (if any) labeled and have keyboard/text alternatives.
- [ ] Performance does not degrade the experience: skeletons preserve layout; no excessive data requests; production build measured for heavy routes.
- [ ] No imports from the Gacha domain or sample data; no hex outside token files.
- [ ] Evidence stored: 390/1280 screenshots in both themes, axe results, keyboard notes.

### 19.4 QA commands and evidence

Target projects use their own commands; agents or developers **must run commands that actually exist** and report results, not claim without running. Minimum pattern:

| Check | Command/tool | Pass requirement |
|---|---|---|
| Lint and types | `npm run lint`, `npm run typecheck` (or equivalent) | 0 errors; new warnings explained. |
| Unit/integration tests | `npm run test` (or equivalent) | All pass; accessibility/format tests added when relevant. |
| Production build | `npm run build` | Success; bundle size recorded. |
| E2E | `npm run test:e2e` / Playwright | Main flows pass at 390 and 1280. |
| axe | Audit script (axe-core) for all routes × themes × viewports | 0 confirmed violations; *incomplete* reviewed. |
| 44 px targets | Measurement script at 390 and 320 px | 0 non-inline violations. |
| Reflow | `scrollWidth <= clientWidth` check at 320/390/760/761/900/960/1024/1280 | 0 page overflow. |
| Contrast | Manual sheet / contrast tool | All pairs ≥ threshold. |
| Keyboard and screen reader | Manual checklist | All flows pass; tester notes. |
| Performance | Lighthouse/measure production build | Targets 15.1 met or deviations approved. |

If a command is not available in the project (for example no E2E tests yet), write down that unavailability and create the closest substitute; do not silently skip it.

### 19.5 Release stop-ship conditions

Do not release or merge a route to production if any of the following occurs:

- License status is unclear or there are Gacha/Foldline assets not authorized for use.
- There is an unfixed confirmed axe violation.
- There is a main flow that cannot be completed with a keyboard.
- There are non-inline targets < 44 px on phones, horizontal scrolling at 390/320 px, or unreachable navigation items.
- There is a measurable text/indicator contrast failure.
- There is personal data/sample data from another project, a Gacha logo, or Gacha domain pages copied over.
- 404/403/error pages show the framework's default foreign-language page or lack an `h1`.

### 19.6 Mandatory final report

Every adoption task (done by a human or an agent) ends with a report containing:

1. What changed and why, per route/component.
2. Main files touched.
3. Verification commands run and their actual results.
4. Evidence (screenshots, axe, 44 px, contrast, keyboard, performance) and its location.
5. Approved deviations from the PRD, with reasons.
6. Limitations, remaining risks, and follow-up work.

---

## 20. Risks and open decisions

### 20.1 Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Wrong license or forbidden assets copied | Legal and reputational problems | Gate 3.3 before code; identity/data prohibitions; review before publication. |
| Gacha HRIS domain carried over | New product depends on irrelevant logic; data risk | Core–domain separation section 16; prohibition lists 3.2 and 9.3. |
| Defects F1–F10 inherited | Poor user experience and accessibility | PRD wins over Gacha code; 44 px, board focus, drawer, `h1`, 320 px, effective contrast tests. |
| axe "0 violations" misinterpreted | Undetected contrast/ARIA passes | Mandatory *incomplete* review, manual keyboard tests, screen reader, contrast sheet. |
| Global styles leak during retrofit | Old pages break | Namespace/prefix; controlled imports; compare baseline screenshots; per-route flag. |
| Scope creep (big bang) | Work not finished, regressions | Pilot 1–2 routes; one route finished before the next; written route list. |
| Agent stops at a plan or claims without evidence | No verified results | Prompts demand implementation and evidence; report 19.6; stop-ship 19.5. |
| Dev times treated as production performance | < 2 second target unproven | Measure production builds only; record conditions. |
| Date inputs depend on locale | Date misreading | Policy 7.3; test `en-US` and target locale. |
| Critical text truncated | Wrong decisions | Rule 12.3; long-text tests; two lines/width/title as supplement. |
| Documents and code drift | Reference becomes untrustworthy | Checklist review; record PRD version; update section 21. |
| Fonts fail to load | Inconsistent/shifting text | System fallback; `font-display`; measure CLS. |

### 20.2 Open decisions and default recommendations

| Decision | Default recommendation | Decision owner |
|---|---|---|
| Project stack | Next.js App Router + React + strict TypeScript + PostgreSQL + Prisma + npm (final stack for this project, see product PRD); old projects keep their stack | Tech lead |
| Application shell | **Official VKBlue shell**: 252 px sidebar + 56 px topbar, ~72 px rail; drawer ≤ 960 px; dock ≤ 760 px (ADR-001, §20.3). Not Gacha's centered pill | Product owner + design |
| Token/class namespace | VKBlue uses `:root`/`[data-theme='dark']`; target projects choose their own prefix (for example `.ds`) and do not mix with `.fl` | Frontend |
| Language | Project language (default English); number/date formats follow the project locale | Product owner |
| Logo/identity | New project wordmark/logo; no VKBlue demo, Gacha, or Foldline elements | Product owner/design |
| Dark theme | Mandatory for all projects; may be postponed only with a written decision | Product owner |
| Retrofit pilot route | Main list+detail or form with low–medium risk | Product owner + tech lead |
| Date controls | Native input + project-formatted date helper text; custom control only when proven necessary | Design + frontend |
| New components outside VKBlue/Gacha | Build your own with tokens and a11y contract; record in the catalog | Frontend |
| Core token changes | Through design review + contrast evidence; recorded in changelog | Design |
| This project's license | MIT for VKBlue (owner = copyright holder); `LICENSE-NOTES.md` records the gate as met | Project owner |
| License for other projects using Gacha/Fairlead material | Foldline Premium for commercial/client; stop if not verified | License owner |

### 20.3 ADR-001: VKBlue shell with a collapsible sidebar

**Status:** Accepted — December 31, 2026 (product owner)
**Supersedes:** the Gacha shell description (centered navigation pill + second tablet row) as this project's shell
**Related:** §8, §14, §19.2, [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md)

**Context**

- This project uses VKBlue as its visual reference. VKBlue already uses a 252 px sidebar + 56 px topbar on desktop, a drawer at ≤ 960 px, and a 64 px dock at ≤ 760 px.
- The Gacha shell description in PRD v1.0 (navigation pill centered in the header, second row at 761–899 px, breakpoints 760/900/1000 px) differed from VKBlue and prompted the assumption that code applies above the PRD. That assumption conflicts with the document hierarchy: license → product PRD → UI/UX PRD → guide → code.
- Users with many menus need a collapsible navigation area so the Board/project list content stays wide, without losing accessibility.

**Decision**

1. **This project's official shell is the VKBlue shell** as described in §8: desktop ≥ 961 px uses a 252 px sidebar (`var(--side-w)`) + 56 px topbar; the sidebar can collapse into a ~72 px icon rail with the `vk-side` cookie state read by the server (no flash); the toggle uses `aria-expanded`/`aria-controls`; while the rail is active the topbar menu button remains present; rail items use tooltip + `aria-label`.
2. **≤ 960 px:** sidebar gone; navigation via the topbar menu button + `<dialog>` drawer; **761–960 px without a dock**.
3. **≤ 760 px:** 64 px bottom dock containing 4 items mapped to project menus (Projects, Board, Members, Menu), not HRIS menus.
4. **CSS breakpoints:** 960 (sidebar → drawer), 760 (dock), 600 (bottom sheet/palette), 380 (topbar compaction). No Gacha-style second tablet row.
5. This adoption is recorded in PRD v1.1 and derived documents (DESIGN-GUIDE, PROMPT, QUICK-START, AUDIT, LICENSE-NOTES). Code is not above the PRD; if VKBlue code differs from the PRD, the difference is recorded as an ADR or fixed.

**Rejected alternatives**

- **Centered navigation pill + second tablet row like Gacha:** rejected because it is not the VKBlue shell, adds breakpoint complexity 760/900/1000, and makes navigation hard to collapse when content is dense.
- **Fixed sidebar without a rail:** rejected because it takes 252 px while the user works on the Board; the rail gives more space without losing main destinations.
- **Relying on code as a source of rules above the PRD:** rejected because it violates the source-of-truth hierarchy (§5.2); shell changes must go through the PRD + ADR.

**Consequences**

- Projects must re-verify 1280, 1024, 900, 761, 760, and 390 px for focus, overflow, drawer, and dock, including the rail state (`vk-side` cookie) without flash.
- The existing VKBlue implementation needs to add the rail, `vk-side` cookie, toggle, tooltip/`aria-label`, and fix dock labels < 12 px; code changes are recorded in the repo separately from this document.
- The Gacha shell remains valid as historical reference for other projects that do adopt Gacha; this PRD does not remove other projects' license obligations.
- If the shell changes in the future, a new ADR and a PRD version bump are required.

---

## 21. References and change history

### References

- [AUDIT-UI-UX.md](./AUDIT-UI-UX.md) — Gacha audit evidence, findings F1–F10, roadmap; VKBlue audit notes are separate.
- [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md) — file map and rules for using VKBlue code copies (official shell, CSS, components, pages).
- [vkblue/README.md](./vkblue/README.md) — VKBlue documentation (tokens, features, structure, license).
- [DESIGN-GUIDE.md](./DESIGN-GUIDE.md) — pattern summary; official VKBlue shell in §5.
- [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) — ready-to-paste prompts for new projects, retrofits, single pages, audits, core extraction, and appearance feature PRDs.
- [QUICK-START.md](./QUICK-START.md) — quick steps for using these documents in OpenCode or another coding agent.
- [LICENSE-NOTES.md](./LICENSE-NOTES.md) — this project's license gate compliance.
- [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md) — this project's product PRD.
- [LICENSE.md](../LICENSE.md) and [vkblue/LICENSE.md](./vkblue/LICENSE.md) — MIT license of the project/VKBlue.
- `vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`, `vkblue/src/components/*` — official shell reference implementation.
- External Gacha repo (not present in this repo): `app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md` sections 11–12 — historical reference only.

### Change history

| Version | Date | Changes |
|---|---|---|
| 1.0 | December 31, 2026 | Initial version: adoption standard for new projects and retrofits, based on the Gacha UI/UX audit; correction of the laptop navigation description in the guide. |
| 1.1 | December 31, 2026 | Adoption of the official VKBlue shell (252 px sidebar + 56 px topbar, ~72 px rail with `vk-side` cookie, drawer ≤ 960 px, 64 px dock ≤ 760 px, breakpoints 960/760/600/380) via §8 and ADR-001 §20.3; MIT license + provenance + [LICENSE-NOTES.md](./LICENSE-NOTES.md) in §3.4; reaffirmation that the PRD is above code; fixing all broken file references (Gacha marked as external repo, real VKBlue files); synchronization of §9, §10, §14, §17, §19, §20.2, §21. |

---

**End of PRD.** This document is used together with `AUDIT-UI-UX.md` and `PROMPT-UI-UX.md`. To start working, pick the appropriate prompt in `PROMPT-UI-UX.md`, fill in the placeholders, and paste it to the agent or developer.
