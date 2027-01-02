# Gacha UI/UX Audit

**Audit date:** December 31, 2026  
**Subject:** the Gacha application in the `app_hrd` folder (Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4) — **external Gacha repo, not present in this repo**  
**Type:** evidence-based UI/UX and accessibility audit, not a penetration test or production audit  
**Related documents:** [DESIGN-GUIDE.md](./DESIGN-GUIDE.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md), [PROMPT-UI-UX.md](./PROMPT-UI-UX.md), [LICENSE-NOTES.md](./LICENSE-NOTES.md), [LICENSE.md](../LICENSE.md)

> **Scope note.** This audit is a historical audit of the external Gacha repo. All Gacha code paths mentioned here (`app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md`) live in the external Gacha repo and **do not exist in this repo**; they are retained as historical findings. **VKBlue was added to this repo on December 31, 2026 and is audited separately** (not part of the 86 Gacha page loads below); findings F1–F10 about Gacha do not automatically apply to VKBlue.

---

## 1. Executive summary

Gacha has a **strong and consistent UI/UX foundation**: a calm, data-dense visual character, a single blue accent, equivalent light and dark themes, a tidy application shell on laptops and phones, and self-made components that already meet many accessibility requirements. Across 86 page loads, there are no runtime errors, console errors, horizontal overflow at 390 px, unlabeled fields, images without alt text, duplicate IDs, or positive `tabindex`.

However, the system **cannot yet be called ready to copy without fixes**. There are two High issues that users feel immediately:

1. **44 px touch targets on phones are not comprehensive.** Table row links and `.taut` links are still 18–37 px tall on several pages.
2. **The approval board keyboard flow is very expensive.** Selecting the first card and then reaching the decision panel takes about 99 Tab presses.

There are also four Medium findings (drawer/menu focus, missing `h1` and the default 404 page, visual hierarchy and truncated text on approvals, and date inputs that depend on the browser locale) and four Low findings. There are no Critical findings.

**Conclusion:** Gacha's UI/UX is worthy of being a reference for new and existing projects, **provided that** (a) the Foldline license is verified, (b) the High and Medium findings at P0 priority are fixed first or made acceptance criteria in the target project, and (c) the core parts of the system are separated from HRIS-specific classes and content. Measurable adoption rules are already formulated in [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md); ready-to-use prompts are in [PROMPT-UI-UX.md](./PROMPT-UI-UX.md).

### Maturity by dimension

These ratings are an expert synthesis of the audit evidence, not automatic scores.

| Dimension | Rating | Brief reason |
|---|---|---|
| Visual character and consistency | Strong | Tokens, typography, radii, and card patterns are consistent across light/dark themes; there is no meaningful color competition except on the approval board. |
| Shell and navigation | Strong | The header, laptop navigation pill, tablet navigation row, and phone dock work according to breakpoints; menus follow roles; active markers are clear. |
| Accessibility | Fair | The semantic foundation is good (labels, alt text, visible focus, native dialogs, labeled charts), but touch targets, board keyboard flow, drawer focus, and `h1` are not complete. |
| Interaction quality | Fair | Many good patterns (`Ctrl+K` search, native dialogs, empty/failure states, drag alternatives), but the approval detail panel and drawers do not manage focus. |
| Responsiveness | Strong at 360–1366 px; Fair at 320 px | 390 px is clean with no overflow; 1280 × 675 fits exactly; 320 px cuts off the last menu item in the dock. |
| Reuse readiness | Fair | The guide and PRD v1.1 already separate core and domain and include measurable DoD; the wrong laptop navigation description in the guide has been corrected. VKBlue was added December 31, 2026 and is audited separately. |
| Performance | Not concluded | Measured only on the development server (p50 810 ms, p95 2.103 ms); not production numbers. |
| License compliance | Met for this project | VKBlue belongs to the copyright holder and is MIT-licensed; the license gate is declared **MET** in [LICENSE-NOTES.md](./LICENSE-NOTES.md) (December 31, 2026). For other projects using Gacha/Fairlead assets, the Foldline license still applies and cannot be inferred from this audit. |

---

## 2. Method, scope, and limitations

### How testing was done

- The application was run on **port 3210** with a fresh sample database (`FOLDER_DATA=/tmp/opencode/audit/data-audit npm run dev -- --port 3210`). Port 3000 was deliberately not used because it was occupied by another application.
- Automated browser: headless Chromium via Playwright.
- Screenshots, DOM, and audit results were collected in `/tmp/opencode/audit/` (`results.json`, `interact.json`, `deep.json`, `ukur.log`, `*.png` files).
- Automated checks used **axe-core 4.10.2** with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, and `best-practice`.
- The project script `skrip/ukur.mjs` was also run against the audit server.
- Targeted manual interaction checks: keyboard focus cycles, drawer and account menu flows, search, login validation, theme button, reduced motion, font loading, and a width sweep from 320–1366 px.

### Scope

**86 page loads** = 43 combinations of route × role × viewport, each tested in light and dark themes.

| Role | Viewport | Coverage |
|---|---|---|
| HRD (`ratna.puspitasari@titiktiba.test`) | Laptop 1280 × 675 | 25 routes |
| HRD | Phone 390 × 844 | 6 routes |
| Employee (`cecep.hidayat@titiktiba.test`) | Phone | 8 routes |
| Employee | Laptop | 4 routes |

Routes include home, attendance (including recap and schedule), approvals, employees, payroll and payslips, reports (attendance and PPh 21), requests, settings (patterns, holidays, leave, rates, accounts), and employee pages such as `/saya`, `/riwayat`, `/slip`, and `/akun`. Test data used a sample database seeded from scratch, so empty states, content, and mixed statuses could be observed.

Additional sweep: 320, 360, 390, 768, 900, 1024, 1280, and 1366 px; specific topics at `/persetujuan`, `/kehadiran`, `/kehadiran/jadwal`, `/kehadiran/rekap`, `/karyawan`, `/gaji/17`, `/laporan/kehadiran`, `/laporan/pph21`, `/pengaturan/*`, `/saya`, `/ajukan/baru/cuti`, `/login`, and unknown routes.

### Limitations

- Testing used sample data and a fixed test clock around Monday, December 21, 2026 at 07:50 WIB. No testing used production data.
- No testing with real screen readers (NVDA, VoiceOver, TalkBack), real phone cameras, Safari, Firefox, or physical touch devices.
- Load times come from the development server, not a production build.
- axe-core could not decide **5,802** color-contrast items because the text sits over pseudo-elements or layered backgrounds. The absence of contrast violations is **not** proof that everything passes 4.5:1.
- This is not a security, privacy, payroll-accuracy, or production-readiness audit. Related product notes remain in `README.md` and `STATUS.md`.
- This repository is not a Git repo, so evidence is not tied to a specific commit.

---

## 3. What already works well

| Strength | Audit evidence |
|---|---|
| Runtime cleanliness | 0 task errors, 0 console errors, 0 page errors across 86 loads. |
| Semantic discipline | 0 axe label violations; 0 fields detected without labels; 0 images without `alt`; 0 duplicate IDs; 0 positive `tabindex`; 0 heading-level jumps. |
| Light and dark themes | The theme button changes `data-theme`, the `tema=gelap` cookie, `aria-checked="true"`, and the dark background; both themes were tested in all combinations. |
| Keyboard focus | The first 14 Tab stops all show a focus ring; the native search dialog returns focus; Escape closes the drawer and returns focus to the trigger. |
| Motion | `prefers-reduced-motion` results in 0-second transitions. |
| Typography | All three fonts (Archivo, Funnel Display, Funnel Sans) load. |
| Laptop home | Fits exactly in 1280 × 675 in both themes (`scrollWidth = clientWidth = 1280`, `scrollHeight = clientHeight = 675`); also fits in 1366 × 768 and 1024 × 675. |
| 390 px phone | No horizontal scrolling across all tested pages; the lowest content (732 px) is still above the dock (780 px), so it is not covered. No targets below 44 px on buttons, `.kepingan`, `.tambah`, and `.baris-link`. |
| Tablet and laptop | At 768 px navigation drops to its own row (720 px wide); at 900 and 1024 px it returns to a centered pill. |
| Mature work patterns | The approval board has a detail panel with `IsiAju` and `Putusan`; the shift schedule has a picker dialog and a `Move` button as a drag alternative; dense tables use internal scrolling and sticky headers; canvas charts have `role="img"` and slider handles operable by keyboard. |
| System states | Search, the notifications drawer, and restricted pages already consider loading, empty, failure, and retry. Login shows Indonesian errors inside the page, not just in the console. |
| Visual character | Rounded cards, a single blue accent, icon-and-text badges, tabular figures, and a calm page rhythm are consistent across many screen types. |

---

## 4. Findings list

Severity: **High** = blocks a task or violates a self-declared release requirement; **Medium** = degrades quality or creates a real risk but there is a workaround; **Low** = a small fix or manageable debt.

| ID | Severity | Finding | Area | Main evidence |
|---|---|---|---|---|
| F1 | **High** | 44 px touch targets on phones are not comprehensive | `gacha.css:348`, tables, reports | 48 row links 34 px tall at `/kehadiran/rekap`, `/karyawan`, `/gaji/17`, `/pengaturan/akun`; `.taut` 18–37 px in reports and `/gaji`. |
| F2 | **High** | Approval board keyboard path is very long | `persetujuan/papan.tsx`, `putusan.tsx` | 99 cards rendered as real buttons before the detail panel; from the selected card it takes 99 Tabs to reach the first focus in `.side`. |
| F3 | **Medium** | Focus is not managed in the notifications drawer and account menu | `kepala.tsx` | Focus stays on the trigger; 6 Tabs leave the drawer while it is still open; the trigger has no `aria-controls`; the account drawer has no role. |
| F4 | **Medium** | `h1` missing on 5 routes and state pages; root 404 still in English | Pages, `not-found`, `forbidden`, `error` | axe `page-has-heading-one` in 14 runs; `/tidak-ada-halaman` returns Next's default English 404 page. |
| F5 | **Medium** | Approval board: 80 solid blue cards dominate actions; several subtitles truncated without an alternative | `gacha.css:118–127`, cards, lists | 7 subtitles truncated at `/persetujuan`; contract warning at `/karyawan` truncated; 11 subtitles truncated at `/gaji/17` on phone. |
| F6 | **Medium** | Date inputs follow the browser locale, not Indonesian formatting | Date forms | Headless Chrome shows `mm/dd/yyyy` at `/ajukan/baru/cuti` and `12/21/2026` at `/kehadiran`, while the title uses `Senin, 21 Desember 2026`. |
| F7 | **Low** | Empty action column `<th />` in settings tables | 4 settings routes | axe `empty-table-header`; `pola/editor.tsx:38`, `cuti/daftar.tsx:18`, and similar tables. |
| F8 | **Low** | Phone dock truncated at 320 px | `gacha.css:190` | The `Laporan` label is truncated on HRD because 6 labels do not fit in the 292 px nav and `overflow: hidden`. |
| F9 | **Low** | 10.5–11 px text in several places | Calendar, shift chips, badges | 17 labels at 10.5 px in the `/riwayat` phone calendar; 35 sublabels at 11 px at `/kehadiran/jadwal`; notification badges at 11 px. |
| F10 | **Low** | Token debt, mixed legacy classes, and documentation | `gacha.css` (external Gacha), VKBlue `globals.css`–`halaman.css` (this repo), documents | Hardcoded `body` background in `gacha.css:2–4` (external Gacha); inline hex at `/saya`; legacy Fairlead classes still pile up; guide §5 used to describe laptop navigation as a side rail (already corrected). |

---

## 5. Finding details

### F1 — High: 44 px touch targets on phones are not comprehensive

**Evidence.** The mobile touch target rule in `src/app/gacha.css` line 348 only covers `.fl .tabel td button`, `.fl .kepingan`, `.fl .tambah`, and `.fl .baris-link`. Links inside table cells (`td a`) and `.taut` text links are not included. In the 390 px sweep:

- `/kehadiran/rekap`: 48 row links about 178 × 34 px.
- `/karyawan`: 48 links about 190 × 34 px.
- `/gaji/17`: 48 links about 191 × 34 px.
- `/pengaturan/akun`: 50 links about 187 × 34 px.
- `/laporan/kehadiran` and `/laporan/pph21`: many `.taut` links 18 px tall and 49–101 px wide; at `/gaji` there are also 9 `.taut` links 37 px tall.

On desktop, `.taut` links are 16 px tall at `/gaji`, `/laporan/kehadiran`, and `/laporan/pph21`; the OpenStreetMap attribution link is 85 × 14 px. The comment near that rule claims all buttons reach 44 px, even though the coverage is narrower.

**Impact.** This violates the project's own requirements ("buttons at least 44 px tall" in PRD §11 and "phone touch targets at least 44 px" in guide §8). Row links that are only 34 px tall are hard to tap on phones, especially for users with tremor or small screens. Some inline links may fall under the WCAG 2.5.8 exception (24 px), but the internal 44 px rule gives no such exception for primary targets.

**Recommendation.**
- Expand the mobile rule to cover `td a`, standalone `.taut` links, and row links; do not enlarge inline links inside paragraphs in a way that breaks text flow. Distinguish an action-link class (44 px target) from inline links (may be excepted, still ≥ 24 px).
- Make 44 px automatically testable on all `a`, `button`, `[role="button"]`, and form controls at 390 px, with an explicit exception list for links inside sentences.
- Fix the comment and documentation to match the actual coverage.

**Reference files:** `src/app/gacha.css` (lines 346–352), related list and report pages, `skrip/ukur.mjs`.

---

### F2 — High: approval board keyboard path is very long

**Evidence.** At `/persetujuan`, 99 request cards are rendered as real buttons in the DOM before the `.side` detail panel. Selecting the first card and then pressing Tab to reach the first focusable element in the detail panel (the person link) takes **99 Tab presses**. Focus stays on the selected card; there is no focus move to the detail panel or decision buttons. The `Putusan` panel containing `Approve` and `Reject` does exist and can be reached after the panel, and drag is only an enhancement, but the primary keyboard path is impractical. On phones, `scrollIntoView` only happens when opening, not when changing selection.

**Impact.** Keyboard and screen reader users must pass dozens of already-completed cards before reaching the action. This conflicts with the requirement "all functions can be used with a keyboard" and the spirit of guide §8 on focus management.

**Recommendation.**
- The active selection must be able to move focus to the detail panel title or directly to the first relevant action, with a clear status announcement. Provide a keyboard button or roving tabindex pattern so one selection does not force users past all other selections.
- Alternative: provide `Approve`/`Reject` actions inside the selected card, or place the detail panel before the board in DOM order.
- Test with keyboard only: open `/persetujuan`, select a card, and it must be possible to reach `Approve`/`Reject` in ≤ 3 focus moves.
- Ensure the same change does not break phone and drag behavior.

**Reference files:** `src/app/(app)/persetujuan/papan.tsx` (card buttons around lines 59–62), `page.tsx`, `putusan.tsx`.

---

### F3 — Medium: notifications drawer and account menu focus not managed

**Evidence.**
- The `Bell` button opens `.laci` with `role="region"` and `aria-label="Notifications"`. Focus stays on the trigger button; there is no focus check inside the drawer. After 6 Tabs, focus leaves the drawer to `Account Ratna Puspitasari` even though the drawer is still open. The trigger has no `aria-controls`. Escape closes the drawer and returns focus to the trigger.
- The account menu uses `.laci` without an appropriate role; focus is not moved into it. It contains 5 items: `My attendance and payslips`, `Account`, `Settings`, `Switch light or dark mode`, and `Sign out`.
- The native search dialog already manages focus correctly; the problem is limited to the drawer and menu.

**Impact.** Keyboard users can leave a still-open panel without knowing where they are; screen readers do not get a clear panel boundary. Guide §8 explicitly asks for focus management in dialogs, drawers, and menus.

**Recommendation.**
- Set a pattern: if the drawer is modal, use `role="dialog"`, `aria-modal="true"`, trap focus inside, close on Escape, then return focus to the trigger. If it is not modal, treat it as a *disclosure*: the trigger has `aria-expanded` and `aria-controls`, focus moves to the first item when opened via keyboard if appropriate, and Tab may leave while closing the panel.
- The account menu should use a labeled navigation list or `role="menu"` with consistent arrow-key navigation; do not mix both.
- Add automated tests for initial focus, Tab, Escape, and focus return.

**Reference files:** `src/komponen/kepala.tsx` (`pakaiLaci` around lines 64–83, the `Bell` trigger around 107–108, the `Account` menu around 148–149).

---

### F4 — Medium: missing `h1` and inadequate state pages

**Evidence.** axe reported `page-has-heading-one` in 14 runs representing 5 unique routes:

- `/kehadiran` (both viewports and themes)
- `/kehadiran/rekap` (desktop)
- `/kehadiran/jadwal` (desktop)
- `/saya` (both viewports)
- `/pengaturan/tarif` (phone only; on desktop the `Settings` `h1` comes from `MenuPengaturan` which uses `sembunyi-hp`, so it is hidden on phones)

The `(app)/forbidden.tsx`, `(app)/not-found.tsx`, and `(app)/error.tsx` pages use `.kosong` with `b`/`span` without an `h1`. The unknown route `/tidak-ada-halaman` returns a 404 status but shows Next's default English page (`404 — This page could not be found.`) with the tab title `Gacha`, because `src/app/not-found.tsx` at the root does not exist; `(app)/not-found.tsx` only catches `notFound()` inside the route group. The "No access" page for employees opening `/kehadiran`, `/gaji`, or `/pengaturan` looks friendly, but is sent with HTTP 200 and without an `h1`.

**Impact.** Heading structure is the main navigation for screen readers. The absence of an `h1` leaves every page without a heading to jump to; an English 404 page breaks language consistency and user trust. A 200 status for restricted pages also complicates monitoring and correct handling.

**Recommendation.**
- Make sure every page has exactly one visible `h1`, or `sr-only` if the design genuinely does not show a large title. Do not hide the `h1` together with the menu on phones.
- Add an `h1` to the forbidden, not-found, and error pages; create an Indonesian version of `src/app/not-found.tsx` and set the correct status. Evaluate whether restricted pages should be 403.
- Add axe `page-has-heading-one` as a CI gate for all routes, including state routes.

**Reference files:** related pages, `src/app/not-found.tsx` (missing), `src/app/(app)/not-found.tsx`, `forbidden.tsx`, `error.tsx`.

---

### F5 — Medium: approval board visual hierarchy and truncated subtitles

**Evidence.** At `/persetujuan`, 80 cards with status `Approved` are given a solid blue fill (`--s4` `#0A6CF0` with white text in the light theme; `#62ABFF` with dark text in the dark theme) via the `.kartu-aju` pseudo-element. As a result a large blue wall dominates the board, while the `Waiting` column that actually needs action looks gray and the primary `Approve` action in the detail panel competes with 80 blue areas. The guide assigns a single blue color to important things and primary actions, and secondary actions must not compete visually.

In addition, cards and rows truncate text with ellipsis without a `title` or other way to read the full content:

- 7 subtitles at `/persetujuan`, for example `28–30 Dec 2026, 3 days l...`.
- The contract warning at `/karyawan` (`Employment contract expires in 10 days, 3...`) is truncated on desktop; on phones the `Senior Application Developer` job title is also truncated.
- 11 subtitles at `/gaji/17` on phone.

**Impact.** The accent color loses meaning because it is used for 80 completed items; the user's eye is drawn to work that is already done. Important text (remaining contract, request summary) disappears and cannot be read without opening another page.

**Recommendation.**
- Replace the blue fill for the `Approved` status with a neutral surface and an icon/text status marker (for example a check and label). Reserve blue fill for selected items, primary actions, or things that truly need attention.
- For subtitles, allow wrapping up to two lines or widen the column; if still truncated, provide a `title` and ensure critical information (expiring contract) never depends on truncated text.
- Re-test contrast ratios after the color change because the old fill used a pseudo-element axe could not evaluate.

**Reference files:** `src/app/gacha.css` (lines 118–127), `persetujuan/papan.tsx`, `/karyawan` page, `/gaji/17`.

---

### F6 — Medium: date inputs depend on browser locale

**Evidence.** In headless Chrome, the native date input shows `mm/dd/yyyy` at `/ajukan/baru/cuti`; the input at `/kehadiran` shows `12/21/2026` even though the page title uses `Senin, 21 Desember 2026`. All dates controlled by the application use Indonesian formatting (`24 Des 2026`), but the value visible in the date control is determined by the browser locale, not the application locale.

**Impact.** Users can misread the month and day order, especially on leave requests that are date-sensitive. This also makes the appearance inconsistent with the Indonesian formatting promise in the PRD and guide. The impact varies by device; users with English-language browsers are most affected.

**Recommendation.**
- Set a policy: use native inputs with Indonesian-formatted helper text always visible nearby, or build a custom date control consistent with the tokens and keyboard.
- Test with browser locales `en-US` and `id-ID`; add this to the release checklist.
- Document this behavior for new projects so it is not treated as a bug that fixes itself.

**Reference files:** request forms, `/kehadiran` date filter, `formulir.tsx`, `kalender.tsx` components.

---

### F7 — Low: empty action column `<th />`

**Evidence.** axe reported `empty-table-header` on 4 routes × 2 themes: `/pengaturan/pola`, `/pengaturan/libur`, `/pengaturan/cuti`, and `/pengaturan/akun`. The action column uses an empty `<th />`, for example `pola/editor.tsx:38` and `cuti/daftar.tsx:18`, and similar patterns exist in other tables.

**Impact.** Screen readers announce a column header with no name, so users do not know that the column contains actions.

**Recommendation.** Fill it with a hidden `Actions` label (`<span className="sr-only">Actions</span>` or an appropriate `aria-label`). Enforce the same rule for all tables in the system.

---

### F8 — Low: phone dock truncated at 320 px

**Evidence.** At 320 px, the HRD dock with 6 labels does not fit in the 292 px nav width; `dockOverflow` is detected and the `Reports` label is truncated because of `.fl #nav { overflow: hidden }` (`gacha.css:190`). At 360 and 390 px there is no problem. Focus rings may also be clipped by the same `overflow: hidden`, although at 390 px they are still safe.

**Impact.** WCAG 1.4.10 requires reflow at 320 px; a missing menu item makes navigation incomplete on very narrow devices or at 400% zoom. Users can also lose the focus indicator.

**Recommendation.** At ≤ 360 px, shorten labels (icon + short label), allow the dock to scroll horizontally with an indicator, or move items into the `Account`/more menu. Add `padding` so focus rings are not clipped or use `overflow: visible` with safe layout handling. Also test 400% zoom.

---

### F9 — Low: 10.5–11 px text

**Evidence.** Below the `--tiny` 12 px token: 17 calendar labels at 10.5 px in the `/riwayat` phone view, 35 shift sublabels at 11 px at `/kehadiran/jadwal`, and notification badges at 11 px in navigation. On desktop this small size does not show up as a major problem, but on phones 10.5 px text is hard to read.

**Impact.** Reduces legibility and is inconsistent with the stated type scale. WCAG does not set a minimum size, but text this small is fragile under zoom and outdoor light.

**Recommendation.** Raise it to `--tiny` 12 px or `--small` 13 px; if space is tight, show less information instead of shrinking the letters. Add a 12 px lower bound to the tokens and test it automatically.

---

### F10 — Low: token debt, legacy classes, and documentation

**Evidence.**
- `gacha.css` lines 2–4 write the `body` background color directly, outside the tokens.
- Inline hex appears in `saya/page.tsx:53` (`#0C0D10`), `saya/absen.tsx:159,179` (`#fff`), canvas colors in `peta.tsx`, and `slip-pdf`.
- `vk-blue.css` (1,071 lines, about 42 KB) still contains many legacy Fairlead dashboard classes (hero, side, inv, deals, and others) mixed with the system core. `gacha.css` (366 lines, about 32 KB) adds table, form, board, and phone patterns.
- `DESIGN-GUIDE.md` §5 line 93 described laptop navigation as a *side rail* with the workspace on the right; in reality navigation is a centered pill in the header with the logo on the left and tools on the right. The correction has been made in the guide file.
- Existing documentation did not distinguish core components from HRIS domain components, did not give a retrofit path for existing projects, and had no measurable definition of done.

**Impact.** New projects risk copying the whole irrelevant domain CSS or copying only part without the correct tokens. Existing projects have no safe migration order. Documents with wrong descriptions mislead agents and developers.

**Recommendation.** Apply the core/domain structure and token rules in [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md); migrate inline hex to tokens; clean up legacy classes once there are no references; make this document, the guide, and the PRD mutually linked reference sources.

---

## 6. Automated check results

| Check | Result |
|---|---|
| Page loads | 86 runs; 0 task errors, 0 console errors, 0 page errors |
| Horizontal overflow at 390 px | 0 pages |
| Fields without labels | 0 axe violations; 0 problematic fields |
| Images without `alt` | 0 |
| Duplicate IDs | 0 |
| Positive `tabindex` | 0 |
| Heading-level jumps | 0 |
| axe `page-has-heading-one` | 14 runs, 5 unique routes (see F4) |
| axe `empty-table-header` | 8 runs, 4 unique routes (see F7) |
| axe `color-contrast` confirmed | 0 |
| axe `color-contrast` undecided | **5,802** items; needs manual verification (see F5) |
| `skrip/ukur.mjs` | 47 findings; mostly false positives because text sits over pseudo-elements (active nav pill, `Approved` cards) and has been checked in CSS |
| Font loading | Archivo, Funnel Display, Funnel Sans load |
| `prefers-reduced-motion` | 0-second transitions |
| Focus cycle for the first 14 Tabs | All focus rings visible; logical order on the tested pages |
| Widths 320/360/390/768/900/1024/1280/1366 | 320: HRD dock truncated; 360/390: good; 768: nav on its own row (720 wide); 900/1024: normal pill |
| Dev navigation time (warm) | p50 810 ms, p95 2.103 ms, max 2.568 ms — **development server**, not a production benchmark |
| Login validation | Native validation when empty; wrong password shows an Indonesian message about the lock after 5 attempts and stays at `/login` |
| Theme | `tema=gelap` cookie, `aria-checked="true"`, dark background; persistence works |

**Important note:** a "0 contrast violations" result must not be written as "contrast is proven". Most colored text sits over pseudo-element fills axe cannot compute; manual verification with a contrast tool or pixel measurement is still required, especially after F5 is fixed.

---

## 7. System readiness for reuse

### Ready to use now

- **Personal, learning, or internal projects** that satisfy the Foldline license: the tokens, themes, shell, primitives, and page patterns in this document can serve as references.
- **Projects wanting a gradual migration:** the PRD provides a retrofit path that does not force a simultaneous rewrite.
- **New pages inside Gacha:** the PRD and checklist can be used to prevent new debt (44 px, `h1`, drawer focus, action labels).

### Not yet "ready to share as a kit"

- The system has not been separated into a portable core and the Gacha domain. Copying `vk-blue.css` + `gacha.css` + pages means bringing legacy classes, HRIS-specific styles, and the risk of copying data or logos.
- There is no automated gate locking the 44 px, `h1`, focus, and contrast requirements.
- There are known defects in F1–F4; target projects must inherit the fixes, not the defects. At minimum, P0 fixes should be done in the source project or made the target project's first task with the criteria in the PRD.
- The wrong navigation description in the guide has been corrected, but other older documents are still thin.

### License gate

Before copying Fairlead assets or styles: make sure a Foldline Free account is only for personal/learning projects, while commercial, company, or client work requires Foldline Premium. Do not sell, share, or republish this package as a template, source code, course, or collection. Do not copy the whole Gacha package, Gacha logos, sample data, or personal data into other projects. Details are in `LICENSE.md`, guide §1, and PRD section 3.

**For this project (`project-man`):** the license gate is already **MET** as of December 31, 2026 and recorded in [LICENSE-NOTES.md](./LICENSE-NOTES.md) — VKBlue is the original work of the repo owner under MIT, and no Foldline/Fairlead/Gacha assets are used. The Foldline obligations above still apply to other projects adopting Gacha/Fairlead material. This audit does not audit VKBlue; VKBlue was added December 31, 2026 and is audited separately.

---

## 8. Remediation roadmap

This order is also the adoption prerequisite order. Application code fixes are not performed in this audit; this list is a recommended backlog.

### P0 — before being used as a release reference or used by a client project

| ID | Action | Estimate |
|---|---|---|
| F1 | Cover all mobile touch targets at 44 px; separate inline links; test automatically | Small–Medium |
| F2 | Move focus to details/actions when an approval card is selected; provide a path in ≤ 3 focus moves | Medium |
| F3 | Apply the dialog/disclosure pattern to the notifications drawer and account menu; `aria-controls`/`aria-expanded`; test focus | Medium |
| F4 | Add `h1` on 5 routes and state pages; create an Indonesian root 404; review 403 status | Small |

### P1 — before the system is considered mature for broad replication

| ID | Action | Estimate |
|---|---|---|
| F5 | Neutralize the `Approved` status; keep blue for selection/actions; prevent important information from being truncated | Small–Medium |
| F6 | Set a date input policy and test `en-US`/`id-ID` locales | Small–Medium |
| F7 | Fill action column headers with a hidden label | Small |
| F10 | Separate core/domain, remove inline hex, clean legacy classes, update the document map | Medium |

### P2 — experience improvements

| ID | Action | Estimate |
|---|---|---|
| F8 | Handle the 320 px dock and clipped focus rings | Small |
| F9 | Raise text below 12 px to `--tiny` or larger | Small |

### Gate after fixes

1. Re-run all 86 combinations and axe; target 0 `page-has-heading-one` and `empty-table-header` violations.
2. Run the 44 px test at 390 px; there must be 0 non-inline targets below 44 px.
3. Manually verify contrast on the active nav pill, approval cards, badges, and buttons; save the evidence.
4. Keyboard test: approval board, notifications drawer, account menu, search, shift dialog, and toast.
5. Re-measure load time on a production build, not the development server.
6. Test 320 px and 400% zoom.

---

## 9. Conclusion

Gacha is a good example of a UI system **designed for real work**, not just a component gallery: dense, calm, accessible to a fairly deep level, and consistent across two themes. What is missing is not design vision, but systematic completion at a few points (touch targets, focus, headings), separation between core and domain, and measurement tools that lock in the design promises.

Therefore the recommendation is neither "copy everything" nor "do not use it at all", but: **use the adoption PRD, start with the license and P0 fixes, take the core without the domain, then build pages one by one with measurable completion criteria.**
