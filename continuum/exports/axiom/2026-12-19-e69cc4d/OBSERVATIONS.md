# Repository observations — axiom @ e69cc4d

> Facts established by inspecting the repository, recorded **independently of the modelled
> counts**. These are evidence aids, never architectural declarations: a number here is what the
> repository contains, not what the model claims. Where a count and the model disagree, the
> difference is deliberate compression and belongs in `GAPS.md`.
>
> Snapshot: commit `e69cc4d5a7239070206a8d9bfbd93f25b17db7d6`, working tree clean.

Established by one reader who read all framework source, the specifications and most of the tests, and ran the project's checks at the recorded revision. No parallel workers were used.

| Observation | Value | Evidence |
|---|---|---|
| The framework is 12 TypeScript source files with two entry points; it declares no runtime dependency. |  |  |
| Imports point inward: reactive.ts imports no sibling; view.ts imports reactive.ts; template.ts imports bind, reactive and view; the store, router, resource, form and http modules are not imported by the core. |  |  |
| The six framework contexts are a judgement of this recovery, after the sections of index.ts and the package entry points. The code enforces only two boundaries: core against optional modules (size check) and main against diagnostics (package exports). |  |  |
| The requirements restate acceptance criteria AC01 to AC26 of the repository. AC24 is represented by UC05 only; its accessibility and security parts are carried by AC16, AC12 and AC23. |  |  |
| The root keeps the name Axiom and its identity from the installed stub; the product and package are named AxiomJS and axiomjs. |  |  |
| The framework, examples, tests and package manifests are the same as at 2f2adfa. GitHub Actions ran every check of npm run verify at 4547227, from which the recorded revision differs only under continuum/, and all passed (run 50458576379): 63 unit, 198 browser and 84 end-to-end tests, type checks, 26 documentation examples and the size check, with the core at 8,250 bytes. That run started from a fresh checkout with npm ci, on Ubuntu with Node.js 24. |  |  |
| ActionRecorded is a synchronous call of registered observers in the page, not a message on a transport. Persistence and history are its only subscribers in the framework. |  |  |
| The scheduler, the diagnostics hook and the router's listeners are shared by the whole page. |  |  |
| Technology is bound for nine elements. The remaining services are plain modules of the package and have no technology of their own. |  |  |
| The recovery was made in a clean clone of the recorded revision. |  |  |
| Not read: the specifications of the individual example applications under docs/examples, beyond their route tables and scenarios. |  |  |
