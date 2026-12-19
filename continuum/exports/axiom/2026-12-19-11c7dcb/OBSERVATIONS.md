# Repository observations — axiom @ 11c7dcb

> Facts established by inspecting the repository, recorded **independently of the modelled
> counts**. These are evidence aids, never architectural declarations: a number here is what the
> repository contains, not what the model claims. Where a count and the model disagree, the
> difference is deliberate compression and belongs in `GAPS.md`.
>
> Snapshot: commit `11c7dcbb42298e8cc7eda03713797ee9bd39e90c`, working tree clean.

Established by one reader who read all framework source, most of the tests and the specifications, except those of the example applications under docs/examples, which were read in part. The project's checks were run at the recorded revision. Corrected after independent reviews, whose reports are in verification/.

| Observation | Value | Evidence |
|---|---|---|
| The framework is 12 TypeScript source files with two entry points; it declares no runtime dependency. |  |  |
| Imports point inward: reactive.ts imports no sibling; view.ts imports reactive.ts; template.ts imports bind, reactive and view; the store, router, resource, form and http modules are not imported by the core. |  |  |
| The six framework contexts are a judgement of this recovery, after the sections of index.ts and the package entry points. The code enforces only two boundaries: core against optional modules (size check) and main against diagnostics (package exports). |  |  |
| The requirements restate acceptance criteria AC01 to AC26 of the repository. AC24 is represented by UC05 only; its accessibility and security parts are carried by AC16, AC12 and AC23. |  |  |
| The root keeps the name Axiom and its identity from the installed stub; the product and package are named AxiomJS and axiomjs. |  |  |
| Every check of npm run verify passed in a fresh clone of the recorded revision after npm ci, on Windows 11 with Node.js 24 and browsers already installed: 63 unit, 225 browser and 84 end-to-end runs, type checks, 26 documentation examples and the size check, with the core at 8,418 bytes. The results are in verification/checks.txt, which also gives the totals of the runs, and verification/junit.xml, where the runs of one test in several browsers are one case. GitHub Actions ran the same checks at this revision and passed (run 50465134834). |  |  |
| ActionRecorded is a synchronous call of registered observers in the page, not a message on a transport. Persistence and history are its only subscribers in the framework. |  |  |
| The scheduler, the diagnostics hook and the router's listeners are shared by the whole page. |  |  |
| Technology is bound for nine elements. The remaining services are plain modules of the package and have no technology of their own. |  |  |
| The recovery was made in a clean clone of the recorded revision. |  |  |
| Not read: the specifications of the individual example applications under docs/examples, beyond their route tables and scenarios. |  |  |
