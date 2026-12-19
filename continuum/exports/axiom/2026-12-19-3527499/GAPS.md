# Gap ledger — axiom @ 3527499

> What this recovery could **not** establish, and what it deliberately left out.
> A clean compile closes nothing here.
>
> States: `needs-evidence` · `unknown` · `deferred` · `out-of-scope` · `not-architectural` · `rejected`

Two requirements are contradicted by the code, each shown by a probe in three browser engines. The rest are decisions nobody has recorded, or evidence the repository does not hold.

## Summary

| # | Gap | State |
|---|---|---|
| G-001 | A hostile URL value can execute script: a javascript URL bound to the values attribute of an SVG animate element that animates href is not blocked. | unknown |
| G-002 | After an in-page anchor jump, a denied back step leaves the address and the view disagreeing. | unknown |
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

---

## G-001 — A hostile URL value can execute script: a javascript URL bound to the values attribute of an SVG animate element that animates href is not blocked.

**State:** `unknown`

**Known contradiction, shown by the evidence below:** `::Axiom.Framework.DataBinding.HostileValuesDoNotExecute`, `::Axiom.Framework.ReactiveCore.Templates`

AC12 says hostile URL values execute no script. The check looks only at the attribute names in URL_NAME, which include to but not values. Probe at this revision, in a disposable clone: a component rendered <a><animate attributeName="href" values=${url}></a> with a javascript URL; after a dispatched click the script had run in Chromium, Firefox and WebKit, and nothing was reported. The same value bound to the to attribute was blocked. The attributes from and by are equally outside the list but were not probed. It needs a template that animates href with an untrusted value. The existing safety tests pass; they try href, action and src. Requirement left without satisfies or verifies. Closing it: correct the check and add a test, then recover that commit.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:22`
- `docs/DATA-BINDING.md:39`
- `packages/axiomjs/src/template.ts:37`
- `packages/axiomjs/src/template.ts:299-324`

## G-002 — After an in-page anchor jump, a denied back step leaves the address and the view disagreeing.

**State:** `unknown`

**Known contradiction, shown by the evidence below:** `::Axiom.Framework.UrlNavigation.CorrectNavigation`, `::Axiom.Framework.Routing.GuardsDecideFirst`, `::Axiom.Framework.Routing.Router`

AC18 and the routing specification require the UI and the URL to agree. The browser's own entry for an anchor jump carries no router position, so commit records position 0, and undoing a later denial steps the wrong distance. Probe at this revision, in a disposable clone: first, secret, other, click on #x, then the guard of secret begins to deny and history goes back two entries; the address became first while the page still showed other, in Chromium, Firefox and WebKit. The existing test covers a denied back without an anchor jump, and passes. Requirement left without satisfies or verifies. Closing it: correct the position tracking and add a test, then recover that commit.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:28`
- `docs/ROUTING.md:47`
- `packages/axiomjs/src/router.ts:188-200`
- `packages/axiomjs/src/router.ts:233-248`
- `packages/axiomjs/src/router.ts:250-257`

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
- `packages/axiomjs/src/router.ts:272-285`

## G-009 — Errors of guards, store observers and persistence go to the page, not to the error handler of the application.

**State:** `unknown`

**Unresolved question:** `::Axiom.Framework.ReactiveCore.FailuresStayLocal`, `::Axiom.Framework.ComponentComposition.IndependentApplications`

Documented behaviour, but with several applications in one page such an error cannot be attributed to one of them. Whether that is intended for the isolation promised by UC05 is not stated. Closing it: an owner ruling.

Evidence considered:

- `docs/GUIDE.md:381`
- `packages/axiomjs/src/router.ts:208-212`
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

A status difference between two documents. This recovery relies on neither: it ran the checks, and finds AC12 and AC18 contradicted. Closing it: update the documents.

Evidence considered:

- `docs/ACCEPTANCE-CRITERIA.md:7`
- `IMPLEMENTATION-REPORT.md:48-79`
