# Gap ledger — axiom @ 11c7dcb

> What this recovery could **not** establish, and what it deliberately left out.
> A clean compile closes nothing here.
>
> States: `needs-evidence` · `unknown` · `deferred` · `out-of-scope` · `not-architectural` · `rejected`

Decisions nobody has recorded, and evidence the repository does not hold. The recovery at 3527499 recorded two contradictions, G-001 (a script URL in an SVG animation) and G-002 (address and view disagreeing after a denied back step); commit 2f2adfa corrected the code, with a test for each, and their numbers are not reused. G-006 (no automated pipeline runs the project's own checks) is closed: the Continuum workflow now runs them on every push. G-011 (no test of a second inspector) was mistaken: components.test.ts has one. The independent review at e69cc4d found four further disagreements between the documents and the code. Two were defects and were corrected in the code with tests (a value in an SVG script or style; an error handler that throws). The second review, at 9434265, found that the latter correction was incomplete and that an error handler could loop without end; ca0b83b addressed both. The third review, at ca0b83b, found that updates caused by setup, cleanup, a ref or a page error listener could still loop without end. The limit that answered it (925bc28) could freeze views that had done nothing wrong, as the fourth review found, and was rolled back at 11c7dcb. What remains is recorded as G-017 and G-018, and the redesign is a separate initiative (docs/SCHEDULER-REDESIGN.md). In the other two of the four from the first review, the documents promised more than the code does (the shape check of saved data; when the URL changes on back, forward and the first load), and the documents were corrected; no acceptance criterion was changed.

## Summary

| # | Gap | State |
|---|---|---|
| G-017 | Some cycles hang the page, although AC06 says that cycles do not hang the browser. | unknown |
| G-018 | A loop in one application can stop an effect of another for good, or take an error from its handler, although UC05 promises isolated errors and independent applications. | unknown |
| G-003 | No owner of the system or of any context is stated. | needs-evidence |
| G-004 | The toolkit size, speed, memory and teardown budgets are proposed and have not been adopted or rejected. | unknown |
| G-005 | How the package and the applications are released and hosted is not established. | unknown |
| G-007 | Behaviour on real Safari, mobile devices, screen readers and physical input methods is untested. | needs-evidence |
| G-008 | Whether two applications that each have a router may share one page is not stated. | unknown |
| G-009 | Errors of guards, store observers and persistence go to the page, not to the error handler of the application. | unknown |
| G-010 | That an agent can extend an application from the documentation alone (UC08) rests on one reported exercise. | needs-evidence |
| G-012 | The acceptance document still calls every criterion unverified while the implementation report marks 25 of 26 as passed and AC06 as met in part. | not-architectural |
| G-013 | Undoing a denied back step is not shown for entries whose place the router cannot know. | needs-evidence |
| G-016 | Whether saved data that is null where the application expects a list or object should be restored is not decided. | unknown |
| G-014 | No test follows the documented setup from a clean checkout to a working application. | needs-evidence |
| G-015 | Node.js 22, the lowest version the repository promises, is not exercised. | needs-evidence |

---

## G-017 — Some cycles hang the page, although AC06 says that cycles do not hang the browser.

**State:** `unknown`

**Known contradiction, shown by the evidence below:** `::Axiom.Framework.ReactiveState.ConsistentUpdates`

The update loop limits only rounds of effects and rounds in which an onError ran. Measured in Chromium, Firefox and WebKit (verification/known-limits.txt): updates caused by the setup or cleanup of a keyed child, by a ref, or by a listener for the page's error event, alone or together with onError, ran until the cap of the test (3,000); so did effects that each create two effects (200,000) and list entries that each add two (20,000). An effect that changes its own state through a resolved promise, or through a resource, ran 5,000 times, the cap, before a timer of 0 ms fired. Each needs such a mistake in the application. Severity: high where it occurs, because the whole page stops responding. A limit that covered more causes (925bc28) froze views that had done nothing wrong and was rolled back. The requirement keeps the wording of AC06 and has no satisfies or verifies edge. Closing it: the separate initiative in docs/SCHEDULER-REDESIGN.md.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:16`
- `docs/REACTIVITY.md:37`
- `packages/axiomjs/src/reactive.ts:313-353`
- `docs/SCHEDULER-REDESIGN.md:13-22`

## G-018 — A loop in one application can stop an effect of another for good, or take an error from its handler, although UC05 promises isolated errors and independent applications.

**State:** `unknown`

**Known contradiction, shown by the evidence below:** `::Axiom.Framework.ComponentComposition.IndependentApplications`

All applications in a page share one update loop and its limits. Measured in three engines (verification/known-limits.txt): an effect that reads a computed value and waits when the loops of another application are stopped was reported as stopped and did not run again after later changes; so was the effect of a newly created child that reads only plain state, because it was stopped before its first run and so reads nothing yet; after an onError loop in one application, an error of another in the same update reached the page and not its own onError. An endless update in one application (G-017) also stops all others. Views kept up in the cases measured. Severity: high for the lost effect, which is permanent; moderate for the misdirected error. The requirement has no satisfies or verifies edge. Closing it: docs/SCHEDULER-REDESIGN.md.

Evidence considered:

- `docs/USE-CASES.md:16`
- `packages/axiomjs/src/reactive.ts:313-353`
- `packages/axiomjs/src/reactive.ts:409-425`
- `docs/SCHEDULER-REDESIGN.md:13-22`

## G-003 — No owner of the system or of any context is stated.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom`

The license names a copyright holder, which is not architectural ownership. Looked for CODEOWNERS, maintainers and package author fields. This is why the compiler reports contexts without an owning actor. Closing it: the team names the owner.

## G-004 — The toolkit size, speed, memory and teardown budgets are proposed and have not been adopted or rejected.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.CompactDelivery`

They are not modelled as requirements. The implementation report recommends adopting them and asks whether the memory budget includes the DOM: it reports 1.44 times by hand with the DOM and 2.41 times for the JavaScript heap alone, against a proposed 1.5. The toolkit size was measured here at 13,749 bytes against 20,000. The benchmark was not run in this recovery. Closing it: an owner decision on each budget and on the definition of memory.

Evidence considered:

- `docs/DESIGN-PRINCIPLES.md:91-96`
- `IMPLEMENTATION-REPORT.md:107-114`

## G-005 — How the package and the applications are released and hosted is not established.

**State:** `unknown`

**Unresolved question:** `::Axiom.AxiomjsPackage`, `::Axiom.CounterSite`, `::Axiom.TodoSite`, `::Axiom.ProductCatalogueSite`, `::Axiom.AdminDashboardSite`

The package is private and unpublished, and no hosting or deployment descriptor exists. Only the local environment is modelled. Closing it: a decision on publication and, if the applications are to be hosted, where.

Evidence considered:

- `packages/axiomjs/package.json:4`
- `README.md:11`

## G-007 — Behaviour on real Safari, mobile devices, screen readers and physical input methods is untested.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.CompactDelivery.AccessibleInteraction`

The tests use Playwright's engines, axe-core and simulated composition events. Closing it: manual or device testing.

Evidence considered:

- `IMPLEMENTATION-REPORT.md:148`

## G-008 — Whether two applications that each have a router may share one page is not stated.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.Routing.Router`, `::Axiom.Framework.ComponentComposition.IndependentApplications`

Each mounted router listens to the same document clicks, popstate and history entries. The documents promise independent applications in one page, and the test of that promise uses an application without a router. The independent review probed it at e69cc4d in three engines: after a click on a link in one application the address and that application changed while the other stayed on its earlier view, and a browser back then moved both, so they do not stay in step with the address. Closing it: a statement of the intended limit, or a test.

Evidence considered:

- `docs/USE-CASES.md:16`
- `packages/axiomjs/src/router.ts:289-302`

## G-009 — Errors of guards, store observers and persistence go to the page, not to the error handler of the application.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.ReactiveCore.FailuresStayLocal`, `::Axiom.Framework.ComponentComposition.IndependentApplications`

Documented behaviour, but with several applications in one page such an error cannot be attributed to one of them. Whether that is intended for the isolation promised by UC05 is not stated. Closing it: an owner ruling.

Evidence considered:

- `docs/GUIDE.md:381`
- `packages/axiomjs/src/router.ts:223-227`
- `packages/axiomjs/src/store.ts:167-185`

## G-010 — That an agent can extend an application from the documentation alone (UC08) rests on one reported exercise.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.CodingAgent`

The implementation report describes it; nothing in the repository reproduces it, so it is not modelled as a requirement. Closing it: repeat the exercise, or accept the report.

Evidence considered:

- `IMPLEMENTATION-REPORT.md:131-143`

## G-012 — The acceptance document still calls every criterion unverified while the implementation report marks 25 of 26 as passed and AC06 as met in part.

**State:** `not-architectural`

**Unresolved question:** `::Axiom`

A status difference between two documents. This recovery relies on neither: the checks were run at the recorded revision (verification/checks.txt). The figures of the report and the README (243 unit and browser tests, a core of 8,217 bytes) describe the delivery before commit 2f2adfa; the recorded revision has 288 and 8,418. Three documents also lag behind this model: the report passes AC24, which includes the UC05 that G-018 contradicts (as tested, that scenario passes), and says that only AC06 is open; the guide and docs/SCHEDULER-REDESIGN.md say that a stopped effect is lost only if it reads a computed value, although one that had not run yet is lost too. They were left as they are, because a change would have made a revision that the review did not cover. Closing it: update the documents.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:7`
- `IMPLEMENTATION-REPORT.md:48-79`
- `docs/GUIDE.md:383`
- `docs/SCHEDULER-REDESIGN.md:13-22`

## G-013 — Undoing a denied back step is not shown for entries whose place the router cannot know.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.Routing.Router`, `::Axiom.Framework.Routing.GuardsDecideFirst`

By reading only, not probed. An application that calls location.replace with another fragment, or a jump within the page while no outlet is mounted, makes an entry the router cannot tell from an ordinary jump, so a later denial could be undone by the wrong distance. Ordinary and repeated jumps are tested. Closing it: a test of each case, or a documented limit.

Evidence considered:

- `packages/axiomjs/src/router.ts:145-159`

## G-016 — Whether saved data that is null where the application expects a list or object should be restored is not decided.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.SharedState.CompatiblePersistence`, `::Axiom.Framework.StateManagement.UnusableSavedDataIsIgnored`

persist compares only the top-level types and accepts null for any property, so such data is restored unless the application supplies validate. AC26 asks that incompatible data is handled safely. The guide promised more until d1c78bf, where it was changed to describe the code; no owner ruled on which of the two was intended. Closing it: an owner ruling, and a change of the code if null is to be refused.

Evidence considered:

- `packages/axiomjs/src/persist.ts:54-57`
- `docs/GUIDE.md:238`
- `docs/ACCEPTANCE-CRITERIA.md:36`

## G-014 — No test follows the documented setup from a clean checkout to a working application.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.ApplicationDevelopment.ReproducibleSetup`

The recorded run and the CI runs start from a fresh checkout, install with npm ci, build and test all four applications. They do not use npm install or start a development server, as the README tells a reader to. Closing it: a check that follows the README's own commands.

Evidence considered:

- `README.md:102-116`
- `.github/workflows/tests.yml`

## G-015 — Node.js 22, the lowest version the repository promises, is not exercised.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.ApplicationDevelopment.ReproducibleSetup`

The README and package.json promise Node.js 22 or later. CI uses 24, and so did the recorded run. Closing it: a CI job on Node.js 22, or a higher stated minimum.

Evidence considered:

- `README.md:104`
- `package.json:5`
- `.github/workflows/tests.yml`
