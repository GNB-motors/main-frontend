# Recent frontend pages: design audit

Window: 29 November–2 December 2026, inclusive, Asia/Kolkata. Compared frontend main `a57d4ac7` through `5fd1085a`, including merges #239, #240, #243, #247 and #249. Reference: `frontend/.claude/skills/gnb-ui-design/SKILL.md` and Vehicle360.

The audit covers newly added pages and the new panels attached to existing pages. The underlying Trip Operations kit already used the correct tokens. Its page and table composition, and several host pages' inherited styles, still differed from the skill.

| Page or new surface                    | Where to find it                      | Audit and resulting change                                                                                                                             |
| -------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E-way bills, unlinked loads, passes    | `/trip-ops/eway-bills`                | Adopted PageShell and shared DataTable, preserving filters, location scope, actions and load more.                                                     |
| Fleet costs                            | `/trip-ops/costs`                     | Adopted PageShell and DataTable; retained independent cursor bodies and refund presentation.                                                           |
| Downtime board and history             | `/trip-ops/downtime`                  | Adopted PageShell and DataTable for history; retained evidence drawer and owner verdict permissions.                                                   |
| Rate cards, document packs, tags       | `/trip-ops/setup`                     | Adopted PageShell and DataTable; retained editing, cursor loading and tag hierarchy.                                                                   |
| Trip loads, papers, parties, gate, P&L | Trip detail tabs                      | Existing new cards already use the Trip Operations token recipes. Improved shared missing-reading contrast.                                            |
| What we know                           | `/intelligence?tab=coverage`          | Fixed inherited table headers, numeric font, controls, page heading and tab bar. Kept feature coverage as a table.                                     |
| Cruise                                 | Intelligence → Driving → Cruise       | Replaced bespoke results table with DataTable; aligned Intelligence frame and card styling.                                                            |
| Fair comparison                        | `/driving-dna`                        | Corrected page heading, table headers, numeric columns and controls inherited from legacy shared CSS.                                                  |
| Vehicle compliance and driving         | Vehicle detail → Compliance / Driving | Retained token-based compliance cards and review panels; fair-comparison tables inherit the corrected scoped recipe.                                   |
| Driver profile                         | `/drivers/:id`                        | Added shared table scope, corrected header-card spacing and meaningful-text contrast.                                                                  |
| App usage                              | `/superadmin/usage`                   | Replaced support-ticket layout with PageShell, scoped DataTable and accessible search control.                                                         |
| BD Oil & DEF report                    | Reports → BD Oil & DEF                | Kept ReportFrame; adopted tokens, heading size, selected controls, responsive actions and warning tint.                                                |
| Owner digest extras                    | Daily Digest                          | Aligned cards, typography, spacing and table headers; added loading/retry, visible missing/partial-reading explanations and honest unavailable states. |
| GST registration settings              | Settings → Locations → GST            | Scoped card, button, form spacing and focus styling to the new GST section.                                                                            |
| Fuel-drop reviews                      | Trips list / trip detail              | Retained existing token-based incident rows; isolated review buttons from legacy trip-shell colours and hover transforms.                              |
| Place preview map / map attribution    | Places preview and map footer         | Existing additions already use design tokens, native controls and focus styles; retained.                                                              |

## Implementation boundary

`DesignPage` opts selected pages into the PageShell recipe. `designScope.css` corrects the inherited shared styles only within adopted surfaces. No rules were added to `index.css`.

DataTable's optional composed `body` supports existing cursor streams. Those bodies retain responsibility for loading, errors and load-more controls. Column visibility and automatic totals are omitted for composed bodies, so a partial cursor result is never presented as a complete list.

## Validation

- Full suite: 683 files, 5,391 tests passed, including new cursor-body and unknown-reading regression coverage.
- ESLint: no errors; existing warnings remain.
- Production Vite build and repository bundle budgets pass.
- Local browser review uses real page components and mocked API responses, at desktop and 390px mobile widths. It checks computed heading/table typography, viewport overflow and the Costs load-more interaction. This does not verify production API availability or deployment promotion.
