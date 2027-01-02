# Ready-to-Use Prompts: Gacha UI/UX Adoption

**Date:** December 31, 2026  
**Companion documents:** [AUDIT-UI-UX.md](./AUDIT-UI-UX.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) (v1.1), [DESIGN-GUIDE.md](./DESIGN-GUIDE.md), [LICENSE-NOTES.md](./LICENSE-NOTES.md), [LICENSE.md](../LICENSE.md)  
**Quick usage guide:** [QUICK-START.md](./QUICK-START.md)

This collection of prompts is for humans or coding agents who want to **use the official VKBlue shell and Gacha UI/UX patterns** in a new project, an existing project, or a single page. VKBlue (the `design_system/vkblue/` folder, MIT license) is the official shell reference adopted through PRD v1.1 and ADR-001; Gacha is an external repo not present in this repo and is historical reference only. All prompts refer to `PRD-UI-UX-REUSE.md` as the contract, `LICENSE-NOTES.md` for this project's license status, and `AUDIT-UI-UX.md` as the list of Gacha defects that must not be inherited.

---

## 1. How to use

1. **Place the reference files at the root of the target project repo** (or in a folder the agent can read): the `design_system/` folder containing `PRD-UI-UX-REUSE.md`, `AUDIT-UI-UX.md`, `DESIGN-GUIDE.md`, `LICENSE-NOTES.md`, `PROMPT-UI-UX.md`, `QUICK-START.md`, `LICENSE.md`, and `vkblue/` (VKBlue code and `LICENSE.md`), plus `LICENSE.md` at the repo root. Do not copy the entire Gacha application (external repo) into the new project; see prompt E for extracting the portable core.
2. **Satisfy the license gate first.** The prompt will stop work if the license is unclear. For this project, VKBlue is MIT-licensed and the license gate is already **MET** (see `LICENSE-NOTES.md`; evidence `LICENSE.md` + `design_system/vkblue/LICENSE.md`). For other projects using Gacha/Fairlead material and for commercial/client use, make sure a verified Foldline Premium account is in place.
3. **Pick one prompt** in section 3 according to your needs:

| Code | Prompt | When to use | Main output | Changes code? |
|---|---|---|---|---|
| **A** | New project from scratch | No UI/application yet | Foundations + shell + primitives + first vertical slice | Yes |
| **B** | Retrofit an existing project | Application exists, want gradual UI/UX adoption | Baseline, isolation, shell, pilot, migration | Yes |
| **C** | Migrate one page/component | Want one screen or component to follow the system | Page/component that passes DoD | Yes |
| **D** | UI/UX audit against the PRD | Want to assess readiness without changing code | Evidence-backed audit report | No (read-only) |
| **E** | Extract a portable core kit | Want the system core clean of the Gacha domain | Core kit without Gacha logos/data/domain | Yes |
| **F** | Derive the "Appearance" section for a product PRD | Want UI rules in a new product PRD | Ready-to-use PRD section | No (document) |
| **G** | Release verification | Near release/merge, want quality gates | Pass/fail report + release blocker fixes | Yes (limited) |
| **H** | Continue adoption work | Half-finished work or a new session | Next slice up to DoD + updated status | Yes |

4. **Paste the Mandatory Rules Block (section 2) before or after your chosen prompt.** Prompts A–H are written to work with that block; do not remove relevant parts.
5. **Fill in all placeholders** `[PROJECT NAME]`, `[STACK]`, `[PILOT ROUTE]`, and so on. Remove irrelevant placeholders by making a default decision from the PRD.
6. **Ask the agent to work until verified, not stop at a plan.** Every prompt already states "do not stop at a plan". If the agent cannot continue because of license, access, or environment, it must report that blocker explicitly.
7. **Check the final report** using the format in PRD section 19.6: changes, files, commands + results, evidence, remaining risks. Do not accept "already tested" claims without commands and results.

### Tips for good results

- For new projects, **do not start with a decorative dashboard**. Start with one real workflow (prompt A already requires this).
- For retrofits, do not ask to "migrate all pages at once". Use prompt B limited to a pilot route first, then continue with prompt H.
- If the agent has no access to run the server or browser, ask it to write the verification commands that have not been run and not claim visual results.
- Never ask the agent to copy entire Gacha pages, Gacha logos, or sample data into another project.

---

## 2. Mandatory Rules Block (paste together with the chosen prompt)

Copy the following block verbatim. This block applies to all prompts A–H, except parts stated to be irrelevant (for example, read-only prompt D must still report, but does not change code).

```text
MANDATORY RULES — VKBLUE & GACHA UI/UX ADOPTION

Role and reference sources:
- Read LICENSE.md, LICENSE-NOTES.md, PRD-UI-UX-REUSE.md, and AUDIT-UI-UX.md before changing anything. DESIGN-GUIDE.md is a summary; if they differ, PRD-UI-UX-REUSE.md wins. The official shell is the VKBlue shell (PRD section 8, ADR-001 §20.3); Gacha is an external repo, not present in this repo.
- Gacha code (external repo) is a historical implementation example, not a quality ceiling. Do not copy defects F1–F10 from AUDIT-UI-UX.md. If Gacha code conflicts with the PRD, the PRD wins; VKBlue code is not above the PRD either. Differences in VKBlue code are recorded via an ADR.
- Do not copy logos, names, mascots, sample data, photos, CSV, NIK, bank accounts, salaries, HRIS domain pages, legacy classes, or Foldline prompts into the target project. Identity and domain belong to the target project; VKBlue demo data (`Nusantara Group`, `Ratna Puspitasari`) must not be brought over either.
- Do not add a third-party UI kit or component library to imitate the appearance. Tailwind is only allowed for layers and utilities per the PRD.
- Do not copy or republish the Gacha package or Fairlead CSS as a template, source code, course, or collection. If the license status is unclear for the project's type of use, STOP before copying assets and ask; continue only with parts that do not depend on the license if asked. For this project, VKBlue is MIT-licensed and the license gate is already MET (LICENSE-NOTES.md).

Visual and technical contract:
- Tokens are the source of color, radius, typography, and spacing. Do not write core color hex/rgb values in components. The only place for core hex values is the token file; exceptions (canvas/PDF) must be documented.
- Separate core and domain: core components must not import business actions, databases, or domain models. Do not move business logic during UI migration.
- Light and dark tokens must be complete. The theme follows the stored preference; there is no flash of the wrong theme.
- Typography follows the PRD (Funnel Display/Sans, Archivo for labels; UI text lower bound 12 px; tabular figures; project currency/date/time formats).
- One blue accent for primary actions/selection/attention. Bulk-completed status does not use a solid blue fill; status always has an icon and/or text, not color alone.
- Shell (official VKBlue shell): desktop ≥ 961 px uses a 252 px sidebar (`--side-w`) + 56 px topbar (`--top-h`); the sidebar can collapse into a ~72 px icon rail with the `vk-side` cookie read by the server without a flash, `aria-expanded`/`aria-controls` toggle, the topbar menu button remains present while the rail is active, rail items use tooltip + `aria-label`. ≤ 960 px: the sidebar disappears, navigation goes through the topbar menu button + `<dialog>` drawer; 761–960 px WITHOUT a dock. ≤ 760 px: 64 px bottom dock containing 4 items mapped to project menus (not HRIS). CSS breakpoints 960/760/600/380. No centered pill header or Gacha-style second tablet navigation row. Menus follow roles and the longest prefix. Do not hide the h1 together with the mobile menu.
- All pages use one system. Do not mix two visual styles on one page.

Accessibility (WCAG 2.2 AA, release requirement):
- Exactly one h1 per page, including 403, 404, error, and empty states. 404/403/error pages use the project's language and have the correct HTTP status; do not leave the framework's default foreign-language 404 page.
- All functions can be completed with a keyboard. Focus is visible (2.5 px outline, 3 px offset, contrast ≥ 3:1 in both themes) and not clipped.
- Modal dialogs/drawers: focus enters, is trapped, Escape closes when safe, focus returns to the trigger; the trigger uses aria-controls/aria-expanded per the pattern. Non-modal panels/menus: appropriate role and name, Tab does not make focus disappear without closing.
- Lists/boards with detail panels: after selecting an item, actions can be reached in ≤ 3 focus moves, or actions are available directly on the item. Drag always has a keyboard/button alternative.
- At ≤ 760 px, ALL non-inline targets are at least 44 × 44 px, including table row links (td a), `.taut` action links, dock/menu/drawer items, and form controls. Inline links inside sentences may use the WCAG 2.5.8 exception (≥ 24 px) and must be listed. Do not repeat a rule that only covers td button.
- Reflow at 320 px without page horizontal scrolling; the dock/targets must not be clipped by overflow hidden. At 390 px there is also 0 horizontal scrolling.
- All fields have visible, connected labels; errors use aria-invalid + aria-describedby + role=alert and focus is moved sensibly. Icon buttons are named; informative images have alt; tables use scope and action columns have hidden labels.
- Text contrast ≥ 4.5:1 (large ≥ 3:1) and components/focus ≥ 3:1, measured on the effective background including pseudo-elements, in both themes. axe "0 violations" is not proof of contrast: manually review every color-contrast incomplete item.
- Critical text must not be truncated with ellipsis without an alternative. prefers-reduced-motion is respected. Charts/maps/canvas are labeled and have text/keyboard alternatives.

Responsive and states:
- Test 320, 360, 390, 760, 761, 900, 960, 1024, 1280 × 675, 1366 px; both themes. The core home page fits in 1280 × 675 without page scrolling; wide tables scroll inside their card. Make sure the sidebar rail, drawer (≤ 960), and dock (≤ 760) work at their boundary widths.
- Every list, form, and dynamic panel has loading (skeleton does not shift layout), empty (cause + next step), failure (reason + retry), success, and unauthorized states. 404/403 pages are available.
- Toasts max 3, role=status/aria-live=polite, about 4.5 seconds, above the dock; important errors are not only in toasts.

How to work and report:
- Work directly in the repo. Do NOT stop at a plan, summary, or code example in the answer; implement and verify. Do not change unrelated user work; do not commit/push unless asked.
- Run commands that actually exist in the project (lint, typecheck, test, build, E2E, axe, 44 px/overflow measurement, screenshots). If a command is unavailable or the environment does not allow it, write exactly what could not be run and why; do not claim it was tested.
- The final report must contain: (1) what changed and why, (2) main files touched, (3) verification commands and their actual results, (4) evidence produced and its location, (5) deviations from the approved PRD, (6) limitations, remaining risks, and follow-up work.
- If you find a license, access, or personal-data issue that cannot be resolved, stop and report it; do not hide it.
```

## 3. Optional prompts

Each prompt below is meant to be pasted **together with the Mandatory Rules Block in section 2**. Replace all `[...]` with your project's values. If a placeholder is not relevant, decide it explicitly; do not leave it empty.

### Prompt A — New project from scratch

**Used for:** projects with no UI yet or still an empty scaffold. Follows PRD section 17 phases 0–4.

```text
Role: lead frontend engineer building the product's UI/UX from scratch.

Project context:
- Project name: [PROJECT NAME]
- Product and user summary: [BRIEF DESCRIPTION]
- Stack and package manager: [STACK, e.g. Next.js App Router + PostgreSQL + Prisma + npm]
- Interface language: [LANGUAGE]; format locale: [LOCALE]
- User roles: [LIST OF ROLES]
- First real workflow to turn into a vertical slice: [FLOW, e.g. request list → detail → approve/reject]
- Routes for that flow: [ROUTES, e.g. /requests and /requests/[id]]
- Project visual identity (logo/name/accent color if already available): [ASSET OR "NONE YET — create a neutral project-owned placeholder"]

Task:
Build the UI/UX foundation for this new project following PRD-UI-UX-REUSE.md and the Mandatory Rules Block. Do not stop at a plan or code example in the answer; implement directly in the repo until the first workflow passes DoD 19.3. Do not copy Gacha pages, logos, names, data, or domain.

Steps to complete:
1. Phase 0 — verify the PRD 3.3 license gate and read LICENSE-NOTES.md. For this project VKBlue is MIT-licensed and the gate is already MET; if the project uses Gacha/Fairlead material for commercial/client use and the Foldline Premium account is unclear, stop and report before copying visual assets. Record the license decision, roles, routes, language, and project identity in an adoption document (e.g. docs/ui-ux-adoption.md).
2. Phase 1 — prepare complete light/dark tokens, fonts per PRD 7.3, the Tailwind layer if the stack uses it, number/date formatting utils, and a stored theme switch without theme flash. tokens.css is the only source of core colors.
3. Phase 2 — build the official VKBlue shell: desktop ≥ 961 px with a 252 px sidebar (`--side-w`) + 56 px topbar (`--top-h`), the sidebar can collapse into a ~72 px icon rail (the `vk-side` cookie read by the server without a flash, `aria-expanded`/`aria-controls` toggle, the topbar menu button remains present while the rail is active, rail items have `aria-label` + tooltip); ≤ 960 px the sidebar disappears and navigation goes through the topbar menu button + `<dialog>` drawer; 761–960 px WITHOUT a dock; ≤ 760 px 64 px bottom dock containing 4 items mapped to project menus (not HRIS). CSS breakpoints 960/760/600/380. Add role-based menus, search, notifications, account, skip-to-content link, post-navigation focus, and project-language 403, 404, and error pages with the correct HTTP status and one h1. Follow the PRD 8.3 focus contract and do not repeat defect F3.
4. Phase 3 — build the PRD 9.1 core primitives and the 9.2 state matrix as needed for the first flow, with a core namespace that does not import the domain. Test keyboard, axe, 44 px targets on phones, and both themes. Do not repeat F1, F2, F5, F6, F7, F8, F9.
5. Phase 4 — implement the first workflow end to end with real data or the project's data adapter: list/content, detail, actions, validation, plus loading, empty, failure + retry, success, unauthorized, large-data, and long-text states. Choose the template that fits PRD section 10. If using a board/list+detail, make sure actions are reachable in ≤ 3 focus moves.
6. Add reasonable tests/automation for this project (unit for utils/validation, E2E for the main flow at 390 and 1280 px, axe and overflow checks when tooling is available). Do not claim a pass without running them.

Completion criteria for this task:
- The [FLOW] flow can be completed with keyboard and mouse, in both themes, without horizontal scrolling at 320/390 px, and passes DoD 19.3. The VKBlue shell passes at 1280, 1024, 900, 761, 760, and 390 px (rail, drawer, dock).
- 403/404/error pages are available and do not use the framework's default foreign-language page.
- No core color hex in components, no UI text < 12 px, no non-inline targets < 44 px at ≤ 760 px.
- The lint, typecheck, test, build, and E2E commands available are run; results are reported as-is.

End with the six-point report per PRD 19.6.
```

### Prompt B — Retrofit an existing project

**Used for:** legacy applications that want to adopt this UI/UX without changing business contracts. Limit the first wave to a pilot route; continue other pages with Prompt H. Follows PRD section 18 stages R0–R4.

```text
Role: lead frontend engineer leading a gradual UI retrofit on an existing application.

Project context:
- Project name: [PROJECT NAME]
- Stack and package manager: [STACK]
- Type of use and license status (this project: MIT VKBlue + LICENSE-NOTES.md; Gacha/Fairlead project: Foldline): [PERSONAL/LEARNING or COMMERCIAL WITH VERIFIED PREMIUM]
- Pilot route: [PILOT ROUTE, e.g. /requests]
- Roles using the pilot route: [ROLES]
- Flag/rollback mechanism available or to be created: [FLAG/ROUTE GROUP/CONFIG]
- Pages/components that MUST NOT change in this wave: [LIST]

Task:
Retrofit the pilot route to the UI/UX in PRD-UI-UX-REUSE.md for real in the repo, stages R0 through R4, until the pilot route passes DoD 19.3. Do not migrate the whole application at once, do not stop at a plan, and do not change data, URLs, authentication, authorization, calculations, or business flows. Do not copy Gacha pages or domain.

Steps to complete:
1. R0 — take a baseline before changing code: inventory user-facing routes, roles, components, legacy CSS/tokens; 390 and 1280 px screenshots in both themes; baseline axe; production build load times; list of main flows; map the pilot route to a PRD section 10 template. Save as documents/evidence files in the repo. Verify the PRD 3.3 license gate; stop if unclear.
2. R1 — isolate foundations: a new namespace/prefix for core tokens and CSS, ordered imports, limit reset so it does not leak into old pages. Show via screenshot comparison that unmigrated pages are unchanged. Rollback at this stage must only require removing the new imports.
3. R2 — mount the official VKBlue shell (252 px sidebar + 56 px topbar that can collapse into a ~72 px rail with the `vk-side` cookie; drawer via the menu button at ≤ 960 px; 64 px dock only at ≤ 760 px; role navigation, search, notifications, account, theme, 403/404/error pages) as an island behind a flag for the pilot route. Make sure the PRD 8.3 focus contract passes and CSS does not leak. Do not move all routes.
4. R3 — build the needed core primitives and adapters/wrappers for legacy controls without changing business logic. Test keyboard, axe, 44 px on phones, both themes, and reduced motion.
5. R4 — migrate the entire pilot route flow: appearance, loading/empty/failure/success/unauthorized states, validation, focus, language, date/number formats, and board/list actions in ≤ 3 focus moves. Preserve business behavior and API contracts. Measure before–after (axe, 44 px, overflow, load times, screenshots).
6. Make sure per-route rollback is possible by turning off the flag and restoring the old appearance; document the steps.

Prohibited:
- Changing routes, APIs, authorization rules, or the data schema just to fit a template.
- Injecting global CSS that changes unmigrated pages.
- Removing old components/CSS before zero references and a stable period.
- Keeping two shells for a pilot route declared complete without a written decision.
- Postponing accessibility tests until the end.

Completion criteria for this wave:
- Route [PILOT ROUTE] passes DoD 19.3 and all its business functions do not regress (show the tests/flows run).
- Unmigrated pages are unchanged visually or functionally.
- Rollback is documented and tested as far as safe.
- Six-point report per PRD 19.6 with before–after evidence.
```

### Prompt C — One page or component

**Used for:** adoption mode D (PRD 18.6), when only one page or component may be touched.

```text
Role: frontend engineer migrating one page/component in isolation.

Context:
- Project name and stack: [PROJECT NAME], [STACK]
- Target page/route/component: [ROUTE OR COMPONENT]
- Best-matching PRD section 10 reference template: [TEMPLATE, e.g. 10.2 List + detail]
- Behavior/data that must be preserved exactly: [BEHAVIOR, API, VALIDATION, AUTHORIZATION]
- Other pages that must be proven unchanged: [LIST OF ROUTES]
- Type of use/license: [STATUS]

Task:
Migrate only [ROUTE OR COMPONENT] to follow PRD-UI-UX-REUSE.md and the Mandatory Rules Block, without changing other pages and without changing business logic. Implement directly in the repo, do not stop at a plan.

Steps:
1. Quick audit of the target: current structure, affected CSS classes, data/action contracts, existing states, and baseline evidence (screenshots + axe + overflow + 44 px targets at 390/1280 px, both themes).
2. Apply the needed tokens/primitives with a strict namespace or scope. Do not touch global body, global reset, or other pages' CSS. If isolation is impossible without leaking styles, stop and report options and their impact.
3. Rebuild the page/component appearance using PRD templates and primitives; complete all relevant states (loading, empty, failure + retry, success, unauthorized), one h1 for the page, form labels/errors, dialog/drawer/menu focus, non-inline targets ≥ 44 px at ≤ 760 px, and text ≥ 12 px. Prevent defects F1–F10 in AUDIT-UI-UX.md.
4. Preserve contracts and business behavior; add or adjust tests next to existing tests.
5. Verify: run the available lint/typecheck/test/build; compare target page screenshots before–after and other pages after the change; run axe in both themes; measure 44 px and overflow at 320/390/760/761/900/960/1024/1280 px; make sure the VKBlue shell rail, drawer, and dock are not broken.
6. Record the adoption status of this one page and determine whether follow-up migration is needed; do not mark the whole application complete.

Completion criteria:
- The target page/component passes DoD 19.3 with evidence.
- Other pages are unchanged (screenshot/test evidence).
- No Gacha domain imports, sample data, or hex outside token files.
- Six-point report per PRD 19.6.
```

### Prompt D — UI/UX audit against the PRD (read-only)

**Used for:** assessing readiness/compliance without changing code. This prompt may be run on an old project before a retrofit or on migration results.

```text
Role: independent UI/UX and accessibility auditor.

Context:
- Project name: [PROJECT NAME]
- Stack and how to run the application: [COMMAND/URL]
- Route coverage: [LIST OF ROUTES OR "ALL MAIN ROUTES"]
- Roles tested: [ROLES]
- Available tools: [e.g. Playwright, axe-core, Lighthouse, screen reader]
- Output report file: [e.g. docs/UI-UX-ADOPTION-AUDIT.md]

Task:
Audit the coverage above against PRD-UI-UX-REUSE.md and the Mandatory Rules Block. This is a READ-ONLY task: do not change application code, configuration, or data. The only file you may write is the audit report at [REPORT FILE].

Steps:
1. Read the PRD, AUDIT-UI-UX.md (especially F1–F10), and the project adoption document if any. Record the version/commit audited.
2. Check foundations: complete light/dark tokens, hex outside tokens, minimum 12 px typography, theme without flash, fonts, and core–domain separation.
3. Check the VKBlue shell at 320, 390, 760, 761, 900, 960, 1024, 1280×675, 1366 px: 252 px sidebar + 56 px topbar (≥ 961 px), ~72 px rail (`vk-side` cookie without flash; `aria-expanded`/`aria-controls` toggle; topbar menu button remains present; rail items have `aria-label` + tooltip), drawer via the menu button at ≤ 960 px, NO dock at 761–960 px, 64 px 4-item dock at ≤ 760 px, role menus, search/notifications/account, focus, skip-to-content link, 403/404/error pages. There must be no centered pill or second tablet row as the official shell.
4. Test accessibility against all A11Y-01..22 criteria in PRD 13.1: axe in both themes at 390 and 1280 px, manually review all color-contrast incomplete items, measure non-inline 44 px targets, keyboard for all main flows, dialog/drawer/menu focus, ≤ 3 focus moves on boards/lists, labels/errors, headings, and critical text.
5. Check states (loading, empty, failure, success, unauthorized), language/format, production build performance if possible, license/identity, and the absence of Gacha data/logos/domain.
6. For each finding, write: ID, severity (High/Medium/Low), violated PRD/A11Y criterion, concrete evidence (route, viewport, theme, file/line if available), reproduction, and suggested fix. Separate "verified", "cannot verify", and "out of scope"; do not conclude a pass just because axe reports 0 violations.

Completion criteria:
- The report contains an executive summary, readiness score per area, prioritized findings table, evidence produced with locations, unaudited routes, and recommended fix order.
- No application file is changed; verify with a repo change check and report it.
- End with the six-point report per PRD 19.6 (for an audit, the "changes" item says "no code changes").
```

### Prompt E — Extract a portable core kit

**Used for:** taking tokens, core primitives, and shell patterns clean of the Gacha domain for reuse in a target project. This prompt does not allow republishing the package or template.

```text
Role: frontend engineer preparing a portable core UI kit.

Context:
- Target project and kit location: [PROJECT NAME], [TARGET FOLDER/PACKAGE]
- Target stack and package manager: [STACK]
- Kit prefix/namespace: [PREFIX, e.g. ui-]
- Reference source: the Gacha repo at [GACHA REPO LOCATION] (token, primitive, and shell files per PRD sections 7–9)
- Type of use and license status (this project: MIT VKBlue + LICENSE-NOTES.md; Gacha/Fairlead project: Foldline): [PERSONAL/LEARNING or COMMERCIAL WITH VERIFIED PREMIUM]
- Kit distribution plan: [INTERNAL ONLY / WILL BE PUBLISHED — if it will be published, answer the license questions in step 1 first]

Task:
Extract a portable core kit clean of the Gacha domain into [TARGET FOLDER/PACKAGE], following PRD-UI-UX-REUSE.md and the Mandatory Rules Block. Do not stop at a plan; implement and verify. Do not copy the entire Gacha application.

Steps:
1. License gate: verify permission to copy, modify, and distribute. For this project VKBlue is MIT-licensed and the gate is already MET (LICENSE-NOTES.md). The Foldline license prohibits selling/republishing as a template, source, course, or collection; if the distribution plan's permission is unclear, stop before copying assets and report. Do not remove or change required attribution.
2. Inventory only core material from PRD 9.1, tokens 7.2, typography 7.3, shape/spacing 7.4, and shell patterns 8: light/dark color tokens, base styles, buttons, fields/forms, cards, tables, dialogs/drawers, menus, toasts, status badges, empty/error/loading states, and format utils. Do not include HRIS domain components or pages, business actions, database calls, or domain models.
3. Copy or rewrite (preferred when dependencies need cleaning) into the [PREFIX] namespace. Remove all imports to the Gacha domain; replace sample data with neutral project-owned data. Do not include logos, names, mascots, photos, CSV, NIK, bank accounts, salaries, Foldline/Gacha text, or prompts.
4. Make sure tokens are the only source of core colors; complete light/dark themes; respect reduced motion; apply the PRD 8.3 focus contract fixes and prevent F1–F10 in AUDIT-UI-UX.md, especially non-inline 44 px targets at ≤ 760 px, h1 headings, form labels, and status not by color alone.
5. Create an internal page/lab to inspect all primitives in both themes and states (default, hover, focus, disabled, error, loading, empty). Add component/a11y tests that fit the stack.
6. Write the kit README: provenance, PRD version, component list, props/state contracts, license limits, how to use tokens, and things deliberately excluded (Gacha domain/assets). Note if the kit is for internal project use only.
7. Run the available lint, typecheck, test, build, axe, and 44 px/overflow measurements. Prove there are no references to the Gacha domain/assets (grep/imports).

Completion criteria:
- The kit can be built and used without the Gacha repo; there are no imports to the Gacha domain or data.
- All primitives pass keyboard, confirmed axe, both themes, and 44 px targets on phones.
- README and license notes are available; no package is published publicly without permission.
- Six-point report per PRD 19.6.
```

### Prompt F — Derive the "Appearance" section for a product PRD

**Used for:** drafting the appearance/UI-UX section of a new product PRD based on PRD-UI-UX-REUSE.md, without writing code.

```text
Role: product designer/technical writer translating the UI/UX system into product requirements.

Context:
- Product name: [PRODUCT NAME]
- Product, problem, and user summary: [SUMMARY]
- User roles and access rights: [LIST OF ROLES]
- Main workflows and planned routes: [LIST OF FLOWS/ROUTES]
- Planned stack: [STACK]
- Brand/identity constraints: [LOGO, COLOR, FONT, LANGUAGE, LOCALE]
- New project or retrofit: [NEW/RETROFIT]
- Output file: [e.g. docs/PRODUCT-PRD.md or the section to insert]

Task:
Write the PRD section titled "Appearance and Experience" for [PRODUCT NAME] ready to paste into the product PRD. This is a documentation task: do not write application code and do not change files other than [OUTPUT FILE]. Use PRD-UI-UX-REUSE.md and the Mandatory Rules Block as sources; do not invent product facts that were not provided.

Required content:
1. Experience goals and non-goals specific to this product.
2. Design principles used, including things not to do (PRD 6 anti-patterns) and defects F1–F10 that must be prevented.
3. Identity and license decisions: license status (this project: MIT VKBlue + LICENSE-NOTES.md; or Foldline Premium if the project uses Gacha/Fairlead material), language, locale, date/number/currency formats, and the project's visual identity.
4. Shell: official VKBlue shell per breakpoint (252 px sidebar + 56 px topbar with a ~72 px rail at ≥ 961 px; drawer via the menu button at ≤ 960 px without a dock at 761–960 px; 64 px dock only at ≤ 760 px), menu list per role, search, notifications, account, theme, 403/404/error pages, and focus.
5. Visual foundations: tokens/colors, typography, radii, spacing, icons, motion, light/dark themes — reference the PRD values or state product decisions if different.
6. Route map → PRD section 10 templates, core components used, domain-specific components to be built, and required states per screen (loading, empty, failure, success, unauthorized, large data, long text).
7. Measurable accessibility acceptance criteria (derived from A11Y-01..22) and a QA viewport matrix (320, 360, 390, 760, 761, 900, 960, 1024, 1280×675, 1366; both themes).
8. Adoption plan: new project phases (PRD 17) or retrofit stages + pilot route + rollback (PRD 18), relevant DoD checklist, and evidence to be delivered.
9. List of open decisions and product assumptions. Mark every assumption with [ASSUMPTION] and every decision needing confirmation with [NEEDS DECISION]; do not disguise them as facts.

Completion criteria:
- The PRD section is consistent with PRD-UI-UX-REUSE.md, uses the same terminology and reference numbers, and can be used directly by product/engineering teams.
- No Gacha-specific requirements (logo, data, HRIS domain) are carried over except as prohibitions.
- End with a summary of changed files and a list of open questions; no need to claim code verification because no code was changed.
```

### Prompt G — Release verification and blocker fixes

**Used for:** the gate before merge/release. This prompt runs checks, fixes stop-ship violations on a limited basis, then reports pass/fail.

```text
Role: release-quality engineer for UI/UX and accessibility.

Context:
- Project, stack, and package manager: [PROJECT NAME], [STACK]
- Route coverage to verify: [LIST OF ROUTES]
- Roles tested: [ROLES]
- How to run the production build and URL/preview: [COMMAND/URL]
- Safe test-data authentication mechanism (do not use production data/PII): [HOW]
- Allowed fix scope: [e.g. release blockers only; do not refactor architecture]

Task:
Run the PRD section 19 release gate against the coverage above. Fix in the repo only violations that are stop-ship conditions in PRD 19.5 or release criteria failures, then re-run verification. Do not stop at a report; do not lower thresholds, disable rules/axe, skip tests, or hide failures to make the report green. Do not change business logic beyond what UI fixes require.

Steps:
1. Inspect project scripts and config; determine the real commands for lint, typecheck, tests, production build, E2E, axe, 44 px target measurement, and reflow. Record commands that are unavailable.
2. Run automated checks: lint, typecheck, tests, build; route × theme (light/dark) × viewport 390 and 1280 for axe; non-inline targets ≥ 44 px at 320 and 390; horizontal overflow at 320, 360, 390, 760, 761, 900, 960, 1024, 1280, 1366; home page fit at 1280×675. Manually review all color-contrast incomplete findings.
3. Perform manual checks: keyboard for all main flows; initial/restored focus and trap in dialogs/drawers/menus; VKBlue shell passes at 1280, 1024, 900, 761, 760, 390 (~72 px rail + `vk-side` cookie without flash + `aria-expanded`/`aria-controls` toggle; topbar menu button remains present while the rail is active; rail items tooltip + `aria-label`; drawer ≤ 960 without dock at 761–960; 64 px 4-item dock only at ≤ 760 px); ≤ 3 focus moves to actions on boards/lists; form labels and errors; exactly one h1 per route including 403/404/error; state page language; status not by color alone; critical text not truncated; dates/numbers per locale; reduced motion; 200%/400% zoom if possible.
4. Check license and cleanliness: no Gacha logos/names/sample data/domain or PII in code, screenshots, PDFs, or test data. If there is an unresolvable license or PII issue, STOP and report it as stop-ship.
5. Fix release blockers with the smallest correct change consistent with project patterns; add/update regression tests for every fix. Do not fix cosmetic findings outside scope without recording them.
6. Re-run all affected checks and save evidence (390/1280 screenshots in both themes, axe results, keyboard notes, 44 px/overflow measurements, performance results). If a test cannot run because of the environment, write the exact command and error.

Completion criteria:
- Pass/fail table per PRD 19.2 and 19.3 criteria with evidence; no "pass" status without evidence.
- No PRD 19.5 stop-ship conditions remain; if any cannot be fixed, declare the release NOT READY and explain.
- Six-point report per PRD 19.6, including warnings/remaining risks and commands that could not be run.
```

### Prompt H — Continue in-progress adoption work

**Used for:** continuing a paused adoption session/work, for new projects or retrofits, without repeating crawlers or audits already completed.

```text
Role: lead frontend engineer continuing UI/UX adoption from the current state.

Context:
- Project name and stack: [PROJECT NAME], [STACK]
- Status/baseline/rollback documents: [ADOPTION DOCUMENT LOCATION]
- Last stage/phase reported complete: [e.g. R4 pilot / Phase 4 first flow]
- Next requested work: [NEXT SLICE, e.g. migrate /requests/new or finish F3/F4]
- Routes already complete that must not regress: [LIST OF ROUTES]
- Known constraints: [CONSTRAINTS OR "NONE"]

Task:
Continue this project's UI/UX adoption following PRD-UI-UX-REUSE.md and the Mandatory Rules Block. Start by checking the real state of the repo, do not just trust previous summaries. Implement the next slice until it passes DoD 19.3, then update the status document. Do not stop at a plan. Do not repeat a full audit/crawl if the baseline and evidence exist and are still relevant.

Steps:
1. Verify actual status: read the adoption document, inspect repo changes/related files, run quick available checks, and confirm completed routes. If the document status does not match the code, record the difference and base work on the real code.
2. Re-verify the license gate if the project's type of use or assets changed; stop if there is an unresolved license/PII issue.
3. Determine the smallest next slice per PRD 17/18 order. Choose [NEXT SLICE] if it still makes sense; if not, explain the replacement choice. For retrofits, do not add page scope without updating the flag/rollback mechanism.
4. For the route/component being continued: take a baseline as needed, implement per PRD templates and primitives, complete all relevant states, fix any F1–F10 defects that appear, preserve business contracts, and keep the official VKBlue shell (~72 px rail, drawer ≤ 960 px, 64 px dock only at ≤ 760 px, no dock at 761–960 px). Do not copy Gacha assets/domain.
5. Run real verification: lint, typecheck, tests, build, flow E2E, axe in both themes at 390/1280, non-inline 44 px at 320/390, reflow across the viewport matrix, keyboard, manual contrast, and regression of already-complete routes.
6. Update the adoption document: completed routes, new evidence, PRD deviations, open decisions, remaining risks, rollback, and next steps. Do not mark a route complete if the DoD is not proven.

Completion criteria:
- [NEXT SLICE] passes DoD 19.3 with evidence and does not regress completed routes.
- The adoption document reflects the current code and latest evidence.
- Six-point report per PRD 19.6, plus overall adoption status (completed routes / total, current stage, risks).
```

## 4. Sequential usage pattern

- **New project:** A → H for each next slice → G before release.
- **Existing project:** D (baseline, if none yet) → B for the pilot route → H for the next wave → G before release.
- **One page/component:** C → G limited to that page.
- **Preparing material for the product team:** F; if you need to assess an existing project first, run D.
- **Extracting the core for another project:** E after the license gate passes, then continue with A, B, or C.

Every prompt must still be pasted together with the **Mandatory Rules Block (section 2)**. If the agent stops before the completion criteria, ask it to continue with Prompt H and show the existing status/evidence documents.
