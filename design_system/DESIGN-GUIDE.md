# Gacha & VKBlue UI/UX Design Guide

This guide explains how to use Gacha UI/UX as a reference for other projects and the **official VKBlue shell** for this project. Gacha is an Indonesian-language HRIS whose appearance references **Fairlead by Foldline**; Gacha is an external repo and does not exist in this repo. VKBlue is the original work of the repo owner (MIT license) designated as the official shell through [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) v1.1 and ADR-001 in §20.3. Product identity, content, logos, and workflows remain the property of the project using this reference.

## 1. Usage boundaries

Read [LICENSE.md](../LICENSE.md), [LICENSE-NOTES.md](./LICENSE-NOTES.md), and [vkblue/LICENSE.md](./vkblue/LICENSE.md) before copying any design. For this project, the license gate is already **MET**: VKBlue belongs to the project's copyright holder and is MIT-licensed; no Foldline/Fairlead/Gacha assets are used. Code references are in [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md); the official shell follows PRD section 8 and ADR-001, not the code as the highest authority.

- **VKBlue (this project):** MIT license; may be used, modified, and distributed while retaining the copyright notice. The Funnel Display/Funnel Sans/Archivo fonts are licensed under SIL OFL 1.1 via Fontsource.
- **Foldline/Gacha (other projects adopting Gacha material):** a Foldline Free account is only for personal and learning projects; commercial, company, or client work requires verified Foldline Premium. Do not sell, share, or republish the Gacha/Fairlead package as a template, source code, course, or other collection.
- This guide explains patterns. To use Fairlead assets or styles, make sure the target project has appropriate Foldline access. This project does not use those assets.

## 2. Design character

Gacha and VKBlue use a calm, data-dense working style.

- Primary surfaces are white or dark gray cards with rounded corners.
- A single blue color marks important items and primary actions.
- Operational data appears compactly in cards, tables, chips, and segmented panels.
- Status is not distinguished by color alone. There is always an icon or text.
- Interface language is short, plain, and oriented toward the user's work.
- Laptop views are made efficient. The home page fits in a single 1280 × 675 screen.
- Phone views are kept simple. At 390 px width there must be no horizontal scrolling and touch targets must be at least 44 px.

Avoid decorative styles that do not help the task, such as busy gradients, heavy shadows, excessive animation, or many competing status colors.

## 3. Reference stack

| Part | VKBlue choice (official shell) |
|---|---|
| Framework | Next.js 16 App Router, React 19, strict TypeScript |
| Styling | Custom CSS tokens: `src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`; Tailwind 4 is available only as an optional layer |
| Components | Self-made in `src/components`, without a ready-made component kit |
| Shell | `src/components/app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx` |
| Fonts | Archivo, Funnel Display, Funnel Sans via Fontsource |
| Icons | SVG-based `src/components/icons.tsx` |
| Charts | Self-made Canvas and SVG in `src/components/charts.tsx` |
| Quick search | `src/components/command-palette.tsx` |
| Dialog and toast | `src/components/dialog.tsx`, `providers.tsx` |
| Motion and focus | CSS transition, `prefers-reduced-motion`, ARIA attributes |
| Maps and PWA | Only in the external Gacha repo (not in this repo) |

Custom CSS is the primary source of styling; do not add a UI kit just to imitate this appearance.

## 4. Visual foundations

Tokens live in `src/app/globals.css` inside `:root` and switch via `[data-theme='dark']` on `<html>`. Gacha uses the `.fl` namespace (external repo); the target project must use its own namespace or `:root` that is not mixed with `.fl` on the same element.

### Colors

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
| `--blue` | `#0F76FC` | `#1558C8` | Blue accent |
| `--act` | `#0A6CF0` | `#0B62E4` | Primary action |
| `--tint` | `#DCEBFF` | `#14294A` | Blue highlight background |
| `--tintink` | `#0A4DAE` | `#8CC2FF` | Text on highlight |
| `--inv` | `#0C0D10` | `#0B62E4` | Inverted card |
| `--invink` / `--invmute` | `#F7F8FA` / `#A9AFB9` | `#F7FAFF` / `#D3E2FF` | Primary/secondary text on inverted card |
| `--inva` | `#7AB7FF` | `#D6E8FF` | Accent on inverted card |
| `--okbg` / `--okink` | `#DDF3E9` / `#0C6B4B` | `#112E24` / `#84E5BD` | Success status |
| `--warnbg` / `--warnink` | `#F8ECD2` / `#7A5200` | `#2F2614` / `#F4CB7D` | Warning status |
| `--badbg` / `--badink` | `#FCE5E2` / `#A8231A` | `#351A18` / `#FFA39A` | Failure status |

The full token list (including `--sky`, `--brand-teks`, `--c1`–`--c4`, `--hm0`–`--hm4`) is in `src/app/globals.css`. Use tokens, not raw hex values, in components. Status colors must remain readable in both themes and be accompanied by an icon or label.

### Typography

| Role | Token | Size |
|---|---|---|
| Title | `--title` | 15 px |
| Body | `--text` | 14 px |
| Small | `--small` | 13 px |
| Tiny | `--tiny` | 12 px |

Funnel Display is used for numbers and prominent titles. Funnel Sans for body and controls. Archivo for labels and wordmarks. Large numbers use tabular figures so columns do not jump.

Indonesian formatting must be consistent: `Rp11.289.857`, `24 Des 2026`, `08.05`.

### Shape

- Card radius `--r`: 20 px.
- Control radius `--r-kecil`: 12 px; inner element radius `--r-dalam`: 10 px.
- Pills use `--r-pil`: 999 px.
- Primary controls are 44 px tall; cards are the main container. Avoid too many levels of cards inside cards.

## 5. Page shell (official VKBlue v1.1 shell)

Use a single shell from `AppShell` (`src/components/app-shell.tsx`) and `IsiSamping` (`src/components/sidebar.tsx`). This shell is official for this project based on PRD v1.1 and ADR-001; there is no centered pill header or second tablet row.

- **Desktop ≥ 961 px:** 252 px left sidebar (`var(--side-w)`) + 56 px topbar (`var(--top-h)`). The sidebar contains the logo, workspace picker, role-based navigation, and a help card. The topbar contains quick search, a period chip, theme, notifications, and account.
- **The sidebar can collapse into a ~72 px icon rail.** State is stored in the `vk-side` cookie and read on the server to avoid a flash. The toggle button uses `aria-expanded` + `aria-controls`; when the rail is active, the topbar menu button remains available and every rail item uses `aria-label` + tooltip.
- **Tablet ≤ 960 px:** the desktop sidebar disappears; navigation goes through the topbar menu button which opens a native `<dialog>` drawer. 761–960 px has **no** bottom dock.
- **Phone ≤ 760 px:** the bottom dock is fixed at 64 px with 4 items: Overview, Attendance, Employees, Menu. For this project the items are mapped to project menus (e.g. Projects, Tasks, Members, Menu), not HRIS menus.
- **CSS breakpoints:** 960 px (sidebar → drawer), 760 px (dock), 600 px (bottom sheet/palette), 380 px (topbar compaction). Test the actual widths 1280, 1024, 900, 761, 760, 390 px.
- Menus are chosen based on role and page path. The active item is determined by the longest path-prefix match, using `aria-current="page"` and a visual/blue marker.
- `Search` is a modal dialog that can be opened with `Ctrl+K` or `/` when focus is not in an input field.
- Notifications and the account menu use a disclosure/popover with `aria-expanded`/`aria-controls`; the full focus contract is in PRD §8.3.
- 403, 404, and error pages use the project's language, have the correct HTTP status, and have exactly one `h1`.

## 6. Component patterns

VKBlue reference classes are in `src/app/globals.css`, `komponen.css`, and `overlay.css`.

### Buttons and links

- `.tombol.tombol-utama` for the primary action, generally one per area.
- `.tombol.tombol-ghost` for secondary actions; `.tombol-kecil` for compact actions without sacrificing the touch target.
- `.tautan` for text links.
- Use specific action labels, for example `Save changes`, not `OK`.
- While processing, prevent double clicks and show the appropriate status.

### Cards and grouping

- `.kartu` for one topic or one group of data.
- `.page` sets the page's vertical rhythm; `.page-kepala` for the title and actions.
- `.seg` for view or time-range selection; `.badge` for status summaries or filters.
- Openable cards use the linked-card pattern, not a decorative arrow icon without an action.

### Forms

- Wrap fields with `.form`/`.bidang` so labels and controls stay close together.
- Use `.isian` for input, textarea, and select.
- Labels must always be visible. Placeholders are examples only, not a replacement for labels.
- Validation is shown near the incorrect control with `.galat` and announced to screen readers.
- Use the appropriate input types and autocomplete attributes.
- The save button sits near the end of the flow, with a clear cancel action.
- On narrow screens, lay out the form in a single column.

### Tables and dense data

- Tables sit inside a card and use `.tabel-gulir` for internal scrolling.
- Numeric columns are right-aligned and use tabular figures when available.
- Headers stay recognizable with `th`/`scope`. Rows can become links via `.baris-klik`.
- On phones, do not force the entire table to shrink. Choose a card view, priority columns, or clear internal scrolling.
- Provide an empty state `.kosong` that explains why the data is empty and the next step.

### System states

Every list, form, and dynamic panel needs to consider:

1. Loading, using `.sk`/`.kerangka-*` or an indicator that does not shift the layout.
2. Empty, using `.kosong` with an explanation and relevant action.
3. Failure, using `.form-alert`/`.galat` with a reason and retry button.
4. Success, using a `.toast` that is brief and does not block work.
5. Unauthorized, using a restricted page that explains the access boundary.

### Dialogs, drawers, and toasts

- Use the native `<dialog>` element (`.dlg`) with `aria-labelledby`.
- Focus moves into the dialog when opened and returns to the trigger when closed.
- The close button must be clear (`aria-label="Close dialog"`). Background click and Escape close it when safe.
- Destructive actions ask for confirmation that names the consequences.
- Short toasts for confirmation; important errors remain visible in context, not just disappear as a toast.

### Motion

- Transitions are used to explain state changes, such as the active item, drawers, and cards that open a page.
- Durations are short and do not delay actions.
- Respect `prefers-reduced-motion: reduce` and the `vk-kurangi-gerak` class.
- Do not create decorative animations that distract from numbers and work status.

## 7. Writing and decision UX

- Start from the user's task. Page titles answer what work is being done.
- Use everyday words: `No tasks yet`, `Waiting for review`, `Try again`.
- Avoid internal technical terms on screen.
- Show a summary first, then details that can be drilled into.
- The primary action must be clear. Secondary actions must not compete visually.
- Status uses icons and text. Do not rely on color alone.
- Important information must not appear only on hover.
- Error messages state what happened and how to fix it.

## 8. Accessibility

These are release requirements, not optional extras.

- All functions can be used with a keyboard.
- Focus is clearly visible in light and dark themes.
- Text contrast is at least 4.5:1.
- Touch targets on phones are at least 44 px. Switches may use an additional touch area.
- Use semantic elements: `button` for actions, `a` for navigation, `label` for fields.
- Give icon buttons accessible names, including sidebar rail items and the collapse toggle.
- Use `aria-expanded`, `aria-controls`, `aria-current`, and other ARIA attributes only as needed.
- Do not move focus without a reason. Manage focus in dialogs, drawers, and menus.
- Text must remain zoomable without cutting off important information.

## 9. Applying to a new project

### Step 1. Prepare permissions

For this project, the license gate is already satisfied through [LICENSE-NOTES.md](./LICENSE-NOTES.md). For other projects using Gacha material, make sure the Foldline license and account access match the project type. Do not copy the entire Gacha package into a public repository or a commercial product.

### Step 2. Bring the foundations

Take the parts that form the visual system:

1. Import fonts in the root layout (`@fontsource-variable/...`).
2. Color, typography, and radius tokens from `design_system/vkblue/src/app/globals.css`.
3. Shell and components from `src/app/komponen.css` and `overlay.css`.
4. Basic components: buttons, cards, fields, inputs, tables, badges, dialogs, empty states, and toasts.
5. Tailwind only if the project uses it, as a utility layer on top of the tokens.

Do not immediately bring over entire domain classes such as shift schedules, payroll, or org charts. Take the patterns, then build components that fit the new project's domain.

### Step 3. Build the shell

Create the VKBlue shell: 252 px desktop sidebar + 56 px topbar with a ~72 px collapse rail (`vk-side` cookie, `aria-expanded`/`aria-controls` toggle), drawer at ≤ 960 px via the topbar menu button, and 64 px dock at ≤ 760 px. Determine the menu based on user roles. Make sure the active page is visible without fragile extra JavaScript.

### Step 4. Compose primitives

Build primitives before pages. Each primitive has default, hover, focus, active, disabled, loading, and error states where relevant. Use tokens, not loose colors.

### Step 5. Design pages from the main task

For each page define one goal, one primary action, information that must be visible without clicks, and follow-up after success. Start with the laptop and phone versions of the same flow.

### Step 6. Test

Use the checklist in the next section. Test light and dark themes, keyboard, zoom, 390 px width, a 1280 × 675 laptop, empty states, errors, and processes that fail midway.

## 10. Release checklist

- [ ] Colors and radii use tokens, with no random hex values in components.
- [ ] Light and dark themes are both readable.
- [ ] Only the primary action is most prominent in one area.
- [ ] Status uses icons or text in addition to color.
- [ ] All fields have labels and connected error messages.
- [ ] Icon buttons have accessible names.
- [ ] Keyboard focus is visible and its order is logical.
- [ ] Text contrast is at least 4.5:1.
- [ ] Phone touch targets are at least 44 px.
- [ ] 390 px width does not scroll horizontally.
- [ ] The core home page fits in 1280 × 675 without page scrolling.
- [ ] Wide tables scroll inside the card or switch to a phone pattern.
- [ ] Loading, empty, failure, and success states are available.
- [ ] Language is short, plain, and consistent.
- [ ] Currency, date, and time formats follow the project locale.
- [ ] `prefers-reduced-motion` is respected.
- [ ] Dialogs and drawers manage focus correctly.
- [ ] The VKBlue shell passes at 1280, 1024, 900, 761, 760, and 390 px: 72 px rail, drawer ≤ 960, dock only ≤ 760.
- [ ] Design and asset licenses are compliant.

## 11. Short prompt for AI or other developers

Use this prompt together with the guide file and VKBlue reference CSS:

> Study `DESIGN-GUIDE.md`, `design_system/vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, and the components in `design_system/vkblue/src/components/`. Build the [page name] page for [user type] with the main task [task] inside the VKBlue shell (252 px sidebar + 56 px topbar that can collapse into a 72 px rail at ≥ 961 px; drawer via the menu button at ≤ 960 px; 64 px dock only at ≤ 760 px). Follow the tokens, typography, radii, card patterns, single blue accent color, short English language, light and dark themes, and responsive targets 1280 × 675 and 390 px. Use existing components when they fit. Do not add a UI kit. Include loading, empty, failure, and success states. Ensure keyboard, focus, contrast, and 44 px touch targets are satisfied.

## 12. Code reference map

All files below are relative to `design_system/vkblue/`. Gacha/Foldline is an external repo and does not exist in this repo.

| Need | VKBlue reference file |
|---|---|
| Tokens, reset, utilities, shell | `src/app/globals.css` |
| Buttons, forms, cards, avatars, badges, tables | `src/app/komponen.css` |
| Dialogs, bottom sheets, drawers, toasts, palette, breakpoints | `src/app/overlay.css` |
| Overview page styles | `src/app/dasbor.css` |
| Example domain page styles | `src/app/halaman.css` |
| Fonts, metadata, root theme | `src/app/layout.tsx` |
| App shell, topbar, dock, palette | `src/components/app-shell.tsx` |
| Sidebar, workspace picker, phone drawer | `src/components/sidebar.tsx` |
| Notifications, profile menu, help | `src/components/topbar-panels.tsx` |
| Logo, Avatar, Kbd, UI primitives | `src/components/ui.tsx` |
| Native dialog | `src/components/dialog.tsx` |
| Theme and toast | `src/components/providers.tsx` |
| Charts | `src/components/charts.tsx` |
| Quick search | `src/components/command-palette.tsx` |
| SVG icons | `src/components/icons.tsx` |
| Shell, component, and QA rules | [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) v1.1 |
| This project's product rules | [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md) |
| License | [LICENSE.md](../LICENSE.md), [LICENSE-NOTES.md](./LICENSE-NOTES.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md) |
| VKBlue documentation | [vkblue/README.md](./vkblue/README.md), [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md) |
