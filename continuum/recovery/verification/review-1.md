# Independent review: recovered model of axiom at e69cc4d

## Verdict
**Sound with corrections.** The structure, dependencies, bindings and most rules match the code, and the project's checks pass. However, four rules claim more than the code does, and none of those four contradictions is in the gap ledger. One recorded gap (G-011) is false. I would correct findings 1-5 before accepting.

"Probed" means I ran it in my own copy, in Chromium, Firefox and WebKit unless stated. "Read" means by reading only. Paths are relative to `<clone>`.

## Material findings

**1. A value can run as script inside an SVG `<script>`, in WebKit.** (probed)
- **Model:** `TemplatesAreStaticMarkup` (`continuum/recovery/model/axiom.adl`) says values in script and style are refused. `HostileValuesDoNotExecute` (AC12) says hostile values execute no script. `docs/GUIDE.md:110` says the same.
- **Cause:** `packages/axiomjs/src/template.ts:152-168` refuses a value only when the marker is not parsed as a comment. SVG content is parsed as markup, so the marker does become a comment and is accepted.
- **Result:** `` html`<svg><script>${value}</script></svg>` `` ran the value in WebKit, both on first render and on a later update, with no error reported. Chromium and Firefox inserted it without running it. A plain HTML `<script>` was refused in all three.
- **Styles:** `<svg><style>${value}</style></svg>` and `<style .textContent=${value}>` were both applied in all three engines.
- **Limit:** the template author must put the value there; hostile data alone cannot.
- **Why the tests miss it:** `binding.test.ts:369-394` tries only HTML script and style.
- **Harm:** a reader would treat this as a complete safety boundary.
- **Repair:** record a `contradiction` gap citing GUIDE.md:110, AC12 and template.ts:152-168, and narrow the rule. Fixing the code is a separate decision.

**2. An error handler that throws stops updates for every application on the page.** (probed)
- **Model:** `FailuresStayLocal` says a failure "does not stop the others". `IndependentApplications` (UC05) promises isolated errors.
- **Cause:** `flush()` sets `flushing = true` with no `try/finally` (`reactive.ts:310-337`), and `report` calls the application's `onError` unguarded (`reactive.ts:384-391`).
- **Result:** one application's `onError` threw during an update. A second application then stayed at "1" when it should have shown "2". A newly mounted application also stopped updating. Same in all three engines.
- **Ledger:** O-008 notes that the scheduler is shared, but no gap records this. `InstanceSuite` uses a handler that does not throw.
- **Repair:** add a `contradiction` gap citing USE-CASES.md:16, GUIDE.md:381 and reactive.ts:310-337 and 384-391. Qualify the rule.

**3. `GuardsDecideFirst` is false for back, forward and first load.** (back probed, rest read)
- **Model:** "The URL and the view change only after every guard on the route has allowed it." GUIDE.md:276 and IMPLEMENTATION-REPORT.md:125 say the same.
- **Cause:** on back or forward the browser changes the address first, then guards run (`router.ts:266-274`). A denial is undone afterwards (`router.ts:203-208`).
- **Result:** with an undecided guard, the address was `/app/secret` while the view was still "Other". After denial the address returned to `/app/other`. The protected view never appeared.
- **Evidence cited for the rule:** "restores the address after a denied back" (`router.test.ts:152-172`) itself shows the address changing first.
- **Also:** "A denied first page shows the not-found route" holds only if a `*` route exists; otherwise the chain is empty (`router.ts:209-213`, read).
- **Repair:** limit the URL half of the rule to pushes, replaces and links, describe the undo, and record the document disagreement as a `contradiction`.

**4. `UnusableSavedDataIsIgnored` is overstated.** (probed in Node)
- **Model:** saved data with "the wrong shape" is ignored. GUIDE.md:238 says the same, and AC26 depends on it.
- **Cause:** `persist.ts:54-57` compares only top-level types and accepts `null` for any property.
- **Result:** for a store whose `tasks` is an array of strings and with no `validate`, both `{"tasks":null}` and `{"tasks":[{"id":7}]}` returned status "restored" and were loaded.
- **Evidence cited for the rule:** the nested case in `store.test.ts:386` passes only because it supplies `validate`.
- **Harm:** a list read from such a store can break the view after a reload. The todo example supplies `validate`, so it rejects bad entries.
- **Repair:** state that only top-level types are checked, `null` is accepted, and deeper checks need `validate`. Record the GUIDE disagreement.

**5. All 36 `verifies` edges: *claims verification; no run evidence*.** (read)
- No activity in `activities.json` names test output in its `artifacts`. The only run evidence is prose in O-006, pointing to CI run 50458576379 at 4547227. The conformance assessment obtained no test results.
- "Established 53 of the 59 ... at 4547227" in the candidate-conformance activity also has no artifact.
- **The evidence itself is good.** That run succeeded, and 4547227 differs from e69cc4d only under `continuum/`. CI run 50459127617 ran at e69cc4d itself and also succeeded; it started after the model was compiled. My own run passed too.
- **Repair:** add an activity whose `artifacts` names the results of run 50459127617.

## Minor findings

**6. G-011 is false.** (read; the test passed in my run) It says no test checks that a second inspector is refused. `components.test.ts:277` is `expect(() => inspect()).toThrow(/already active/)`. Repair: close G-011 and pin that test to `OneInspectorAtATime`.

**7. `ReproducibleSetup` (AC01) has no verifying test and no gap.** (read) It is one of the 9 compiler warnings but is missing from the ledger. O-006 describes a fresh-checkout CI run that covers much of it. Repair: add a gap, or cite that run and say what it omits (the README's `npm install` and dev server). README.md:104 also promises Node.js 22, while CI and my run used 24; no gap says so.

**8. Some `verifies` edges cover only part of their target, and the test's `desc` does not say so.** (read) Repair is to the `desc` only:
- `CounterScenarios` → `CounterAndTodoWork`: counter half only.
- `CounterScenarios` and `BindingSuite` → `AccessibleInteraction`: neither covers the todo flow.
- `CatalogueScenarios` → `NoStaleData`: no cancellation, invalid payload or no-content.
- `TodoScenarios` and `DashboardScenarios` → `SeparableTools`: no teardown. Teardown is tested in `StoreSuite` and `ComponentSuite`, which have no edge to it.
- `ComponentSuite` → `NamedActionsOnly`: no mutation prevention.
- `SizeCheck` → `NoRuntimeDependencies`: does not check "no mandatory compiler".
- `InstanceSuite` → `IndependentApplications`: the failing application is a third, different one.

**9. The session contradicts itself about what was run and read.** (read)
- The observations narrative says the checks were run "at the recorded revision", and G-012 says "it ran the checks". O-006 says CI ran them at 4547227.
- The narrative says the specifications were read. O-011 and the code-comparison limits say those under docs/examples were not read in full.
- The code comparison was made at 3527499 plus four files but is recorded against e69cc4d. Its method text does disclose this.

**10. G-008 can now carry evidence.** (probed) With two routers on one page, a link in A moved A and the address to `/app/x`, while B stayed on its home view. Browser back then moved both. So they do not stay in step with the address. Whether that is allowed remains the owner's decision; replace "Not probed" with this result.

**11. `NativeLinksAreKept` omits an exception.** (probed) A link that matches only a wildcard route, such as `/files/*`, is left to the browser (`router.ts:284`). The rule says a link to a matching route is handled.

**12. `FailuresAreDistinguished` is slightly too broad.** An exception from `onResponse` escapes as a raw `TypeError` (probed in Node); `onRequest` and header functions look the same (read). A decode error's `cause` contained body text ("SECRETBODY"). The rule's wording about message and enumerable properties is still true.

**13. Requirement wording lost detail.** (read) AC02 "useful" compile-time errors and AC13 "inspect state" were dropped. `Inspector` satisfies `SeparableTools`, which includes redaction, but `inspector.tree` shows inputs and state unredacted (`devtools.ts:146-152`).

**14. `LocalDevelopment` is the only environment and the model does not mention CI.** (read) O-006 does.

## Rubric checks
| # | Result |
|---|---|
| 0 Assessment current | **Pass.** INCOMPLETE, neither STALE nor NOT ASSESSED. 0 of 59 established by the assessor. |
| 1 Verification claims | **Fail.** Findings 5 and 8. |
| 2 Nothing invented | **Pass.** No invented owner, environment, technology or goal found. |
| 3 Source unchanged | **Pass.** HEAD is the recovered commit; changes are only under `continuum/`. |
| 4 Gaps present | **Partial.** Owner, real Safari/devices and hosting are there. AC01 and Node 22 are missing; G-011 is false. |
| 5 Citations establish claims | **Partial.** They resolve and mostly hold, except for the rules in findings 1-4, 11 and 12. |
| 6 Activity records | **Partial.** Findings 5 and 9. |
| 7 Technologies used | **Pass.** All 9 bindings are used in code or scripts. |
| 8 Contradictions recorded | **Fail.** Findings 1-4 are not recorded, and the cited tests pass without exposing them. |
| 9 Intent not moved | **Pass with minor wording loss.** Finding 13. |

**Other gaps:** G-003, G-004, G-005, G-007, G-009, G-010 and G-013 are fairly stated and classified. G-012 is fair apart from "it ran the checks". I did not probe G-013.

## Coverage
- **Read in full:** all framework source, framework tests, e2e specs, example source (except the kit's stylesheet), docs, scripts, workflows, the model, gaps, activities and observations.
- **Citations opened:** every one for the 33 rules, 26 requirements and 9 bindings. Edges have no citations of their own, so I judged all 34 `satisfies` and 36 `verifies` edges from the evidence at both ends.
- **Sampled:** 33 of the other 100 elements, opening the first lines of each citation. No problems found.
- **Project checks in my copy (Node 24.23):** build, type check, 26 documentation examples, 261 unit and browser tests and 84 end-to-end tests all passed. Core 8,250 bytes and toolkit 13,592, matching the session.
- **Continuum, read-only:** 395 citations resolve. The export verifies as reproducible, and its gaps, activities and evidence files are identical to the session's.
- **Not covered:** the benchmark, Node 22, real Safari, devices, screen readers, the other 67 elements' citations in this pass, and a full read of `conformance-assessment.json` and `recovery.json`.

I changed nothing in the clone or in `<repository>`, and recorded nothing. My copy and probes are in `<review copy>\axiom`: `packages\axiomjs\test\browser\probes\` and `packages\axiomjs\test\unit\probe.test.ts`. The probes print results rather than assert them, so read the output, not the pass mark.
