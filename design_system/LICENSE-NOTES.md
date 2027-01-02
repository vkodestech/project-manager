# License Notes and Gate Compliance

**Decision date:** December 31, 2026
**Applies to:** the `project-man` repo and the Project Manager App project
**Related documents:** [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) §3, [DESIGN-GUIDE.md](./DESIGN-GUIDE.md) §1, [LICENSE.md](../LICENSE.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md), [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md)

## 1. Gate statement

The license gate **PRD-UI-UX-REUSE.md §3.3 (line 71 in version 1.0) is MET** for this project.

Compliance is not inferred from the UI/UX audit; this gate is satisfied through the owner's decision dated December 31, 2026 and the file evidence below.

## 2. Owner decision (FINAL, December 31, 2026)

| §3.3 gate item | Decision for this project | Evidence |
|---|---|---|
| Project owner and type of use | Owner of `project-man` (also holder of the VKBlue Template copyright); internal/commercial project owned by the repo owner | This document |
| Reference license used | **VKBlue Template** is the original work of the repo owner (copyright holder) and is licensed under **MIT** | [LICENSE.md](../LICENSE.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md) |
| Foldline account type | **Not relevant** — this project does not use any Foldline/Fairlead/Gacha assets, CSS, or prompts | Provenance statement §3 |
| Names of reference files studied | `design_system/vkblue/` (CSS, components, README), `PRD-UI-UX-REUSE.md` v1.1, `AUDIT-UI-UX.md` | [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md) |
| Statement that no entire Gacha package was copied | No Gacha package, pages, data, or assets were copied | Provenance statement §3 |
| Logo, name, and visual identity plan | Identity belongs to the project itself; VKBlue is used as the official shell and base tokens, with the brand/logo replaced by the project's own | [PRD Project Manager App.md](../PRD%20Project%20Manager%20App.md) |

## 3. VKBlue provenance

- **VKBlue was written from scratch** by the repo owner. The code and CSS in `design_system/vkblue/` are original work, not copies of CSS or assets licensed by third parties.
- **Visual inspiration** comes from Gacha/Fairlead/Foldline at the visual language level (blue/neutral palette, large-radius cards, Funnel + Archivo typography), **not** a copy of CSS, components, or assets.
- **No Gacha assets, data, logos, names, mascots, or sample text** exist inside VKBlue. The names "Nusantara Group" and "Ratna Puspitasari" are VKBlue's own fictional demo data and must not be brought into the target project.
- **Fonts:** Funnel Display, Funnel Sans, and Archivo are bundled via Fontsource packages under the **SIL Open Font License 1.1**.
- **Icons:** self-made inline SVGs in `design_system/vkblue/src/components/icons.tsx`.
- **VKBlue license:** MIT, copyright 2026 the VKBlue copyright holder ("project-man Owner"). The license text is available in [LICENSE.md](../LICENSE.md) at the repo root and its copy in [vkblue/LICENSE.md](./vkblue/LICENSE.md).

## 4. Boundaries that still apply

- This project **does not use** any Foldline/Fairlead/Gacha assets, CSS, pages, or data. Therefore the Foldline Premium requirement does not apply to this project.
- **Other projects** that adopt Gacha/Fairlead material from the `design_system/` documents must still satisfy the license gate in PRD-UI-UX-REUSE.md §3.1–§3.3, including Foldline Premium verification for commercial/client use. This note does not remove that obligation.
- VKBlue may be used, modified, and distributed under MIT while retaining the copyright notice; each project's identity and data remain the property of that project.
