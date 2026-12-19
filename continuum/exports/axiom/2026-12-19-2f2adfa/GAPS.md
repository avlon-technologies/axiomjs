# Gap ledger — axiom @ 2f2adfa

> What this recovery could **not** establish, and what it deliberately left out.
> A clean compile closes nothing here.
>
> States: `needs-evidence` · `unknown` · `deferred` · `out-of-scope` · `not-architectural` · `rejected`

Decisions nobody has recorded, and evidence the repository does not hold. The recovery at 3527499 recorded two contradictions, G-001 (a script URL in an SVG animation) and G-002 (address and view disagreeing after a denied back step); commit 2f2adfa corrected the code, with a test for each, and their numbers are not reused.

## Summary

| # | Gap | State |
|---|---|---|
| G-003 | No owner of the system or of any context is stated. | needs-evidence |
| G-004 | The toolkit size, speed, memory and teardown budgets are proposed and have not been adopted or rejected. | unknown |
| G-005 | How the package and the applications are released and hosted is not established. | unknown |
| G-006 | No automated pipeline runs the project's own checks. | needs-evidence |
| G-007 | Behaviour on real Safari, mobile devices, screen readers and physical input methods is untested. | needs-evidence |
| G-008 | Whether two applications that each have a router may share one page is not stated. | unknown |
| G-009 | Errors of guards, store observers and persistence go to the page, not to the error handler of the application. | unknown |
| G-010 | That an agent can extend an application from the documentation alone (UC08) rests on one reported exercise. | needs-evidence |
| G-011 | No test checks that a second inspector is refused. | needs-evidence |
| G-012 | The acceptance document still calls every criterion unverified while the implementation report marks all 26 as passed. | not-architectural |
| G-013 | Undoing a denied back step is not shown for entries whose place the router cannot know. | needs-evidence |

---

## G-003 — No owner of the system or of any context is stated.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom`

The license names a copyright holder, which is not architectural ownership. Looked for CODEOWNERS, maintainers and package author fields. This is why the compiler reports contexts without an owning actor. Closing it: the team names the owner.

## G-004 — The toolkit size, speed, memory and teardown budgets are proposed and have not been adopted or rejected.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.CompactDelivery`

They are not modelled as requirements. The implementation report recommends adopting them and asks whether the memory budget includes the DOM: it reports 1.44 times by hand with the DOM and 2.41 times for the JavaScript heap alone, against a proposed 1.5. The toolkit size was measured here at 13,464 bytes against 20,000. The benchmark was not run in this recovery. Closing it: an owner decision on each budget and on the definition of memory.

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

## G-006 — No automated pipeline runs the project's own checks.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.ApplicationDevelopment`

The only workflow is the architecture gate. Passing results exist only for runs somebody started by hand, including the runs made for this recovery. Closing it: a workflow that runs npm run verify.

Evidence considered:

- `.github/workflows/continuum.yml`
- `IMPLEMENTATION-REPORT.md:152`

## G-007 — Behaviour on real Safari, mobile devices, screen readers and physical input methods is untested.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.CompactDelivery.AccessibleInteraction`

The tests use Playwright's engines, axe-core and simulated composition events. Closing it: manual or device testing.

Evidence considered:

- `IMPLEMENTATION-REPORT.md:148`

## G-008 — Whether two applications that each have a router may share one page is not stated.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.Routing.Router`, `::Axiom.Framework.ComponentComposition.IndependentApplications`

Each mounted router listens to the same document clicks, popstate and history entries. The documents promise independent applications in one page, and the test of that promise uses an application without a router. Not probed. Closing it: a statement of the intended limit, or a test.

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

## G-011 — No test checks that a second inspector is refused.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.Diagnostics.OneInspectorAtATime`

The rule is read from the code only. Closing it: a test.

Evidence considered:

- `packages/axiomjs/src/devtools.ts:130-133`

## G-012 — The acceptance document still calls every criterion unverified while the implementation report marks all 26 as passed.

**State:** `not-architectural`

**Unresolved question:** `::Axiom`

A status difference between two documents. This recovery relies on neither: it ran the checks. The figures of the report and the README (243 unit and browser tests, a core of 8,217 bytes) describe the delivery before commit 2f2adfa; that commit has 261 and 8,250. Closing it: update the documents.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:7`
- `IMPLEMENTATION-REPORT.md:48-79`

## G-013 — Undoing a denied back step is not shown for entries whose place the router cannot know.

**State:** `needs-evidence`

**Insufficient evidence:** `::Axiom.Framework.Routing.Router`, `::Axiom.Framework.Routing.GuardsDecideFirst`

By reading only, not probed. An application that calls location.replace with another fragment, or a jump within the page while no outlet is mounted, makes an entry the router cannot tell from an ordinary jump, so a later denial could be undone by the wrong distance. Ordinary and repeated jumps are tested. Closing it: a test of each case, or a documented limit.

Evidence considered:

- `packages/axiomjs/src/router.ts:145-159`
