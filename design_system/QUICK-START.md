# Quick Start: VKBlue and Gacha UI/UX System in OpenCode

**Date:** December 31, 2026
**Main documents:** [PROMPT-UI-UX.md](./PROMPT-UI-UX.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md), [AUDIT-UI-UX.md](./AUDIT-UI-UX.md), [DESIGN-GUIDE.md](./DESIGN-GUIDE.md), [LICENSE-NOTES.md](./LICENSE-NOTES.md), [LICENSE.md](../LICENSE.md)

This guide is for using the VKBlue UI/UX system (this project's official shell, MIT license) and Gacha patterns (external repo) in new or existing projects with OpenCode or another coding agent.

---

## 1. Prepare

1. **Copy the `design_system/` folder** to the root of the target project repo. If you are working in this repo, no copy is needed.
2. **Run OpenCode at the root of the target repo:**
   ```bash
   opencode
   ```
3. **Optional — so the rules are always read.** Add to the target project's `AGENTS.md`:
   ```md
   ## UI/UX
   Before changing the UI, read and follow:
   - `design_system/PRD-UI-UX-REUSE.md` (main contract; official VKBlue shell in section 8)
   - `design_system/AUDIT-UI-UX.md` (F1–F10 defects that must not be repeated)
   - `design_system/DESIGN-GUIDE.md` (summary)
   - `design_system/LICENSE-NOTES.md` (VKBlue MIT license; this project's gate)
   ```

## 2. Pick one prompt

Open [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) section 3, then pick according to your needs:

| Code | When to use |
|---|---|
| **A** | New project from scratch |
| **B** | Retrofit an existing project (start with a pilot route) |
| **C** | Only one page or component |
| **D** | Read-only audit against the PRD |
| **E** | Extract a portable core kit without the Gacha domain |
| **F** | Derive the "Appearance" section for a product PRD |
| **G** | Release verification and blocker fixes |
| **H** | Continue pending adoption work |

For a new project, start with **A**, continue with **H**, and close with **G** before release. For an existing project: **D** (if a baseline is needed) → **B** → **H** → **G**.

## 3. Paste into OpenCode

Copy into the OpenCode chat:

1. The **Mandatory Rules Block** in `design_system/PROMPT-UI-UX.md` section 2 — always included.
2. **One selected prompt** from section 3.
3. Replace all `[...]` placeholders with the project's data. If something is not relevant, choose a default decision from the PRD.

Example for a new project:

```text
Read and follow the Mandatory Rules Block in design_system/PROMPT-UI-UX.md section 2.
Then work on Prompt A in section 3 with the following inputs:
- Project name: Cashier App
- Product and user summary: cashiers and retail store admins
- Stack and package manager: Next.js App Router + PostgreSQL + Prisma + npm
- Interface language: English; locale: en-US
- User roles: admin, cashier
- First workflow: transaction list → detail → refund
- Routes: /transactions and /transactions/[id]
- Visual identity: none yet — create a neutral project-owned placeholder
- License: MIT (VKBlue) — see design_system/LICENSE-NOTES.md
```

The official shell built by Prompt A: **the VKBlue shell** — 252 px sidebar + 56 px topbar that can collapse into a ~72 px icon rail at ≥ 961 px; drawer via the menu button at ≤ 960 px with no dock at 761–960 px; 64 px bottom dock only at ≤ 760 px.

## 4. Run and check

- Use **Build mode**, not just Plan, because the prompt asks for implementation and verification. Prompts **D** and **F** are read-only/document prompts.
- Do not stop at a plan-shaped answer. If the agent stops before the DoD, continue with **Prompt H** and mention the existing status/evidence documents.
- Check the final report: changes, files, commands + real results, evidence, deviations, and remaining risks.
- Before merge/release, run **Prompt G**.

## 5. Important notes

- **This project's license:** VKBlue is the original work of the repo owner and is licensed under **MIT** (2026, "project-man Owner"); see [LICENSE.md](../LICENSE.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md), and [LICENSE-NOTES.md](./LICENSE-NOTES.md). This project's license gate is already **MET**.
- **Other projects using Gacha/Fairlead material:** commercial/client projects require verified Foldline Premium. Do not copy or republish the Gacha/Fairlead package as a template. Gacha material is historical reference only; the Gacha repo (`app_hrd`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md`) is an **external repo that does not exist in this repo**.
- **Do not copy** logos, names, mascots, demo data (`Nusantara Group`, `Ratna Puspitasari`), PII, or Gacha HRIS domain pages.
- If the agent cannot run the server, browser, or tests, it must write down the commands that have not been run and must not claim they have been tested.
