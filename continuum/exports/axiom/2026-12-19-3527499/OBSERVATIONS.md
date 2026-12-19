# Repository observations — axiom @ 3527499

> Facts established by inspecting the repository, recorded **independently of the modelled
> counts**. These are evidence aids, never architectural declarations: a number here is what the
> repository contains, not what the model claims. Where a count and the model disagree, the
> difference is deliberate compression and belongs in `GAPS.md`.
>
> Snapshot: commit `35274996451f6a459c2679973e6b6c87197527c5`, working tree clean.

Established by one reader who read all framework source, the specifications and most of the tests, and ran the project's checks at the recorded revision. No parallel workers were used.

| Observation | Value | Evidence |
|---|---|---|
| The framework is 12 TypeScript source files with two entry points; it declares no runtime dependency. |  |  |
| Imports point inward: reactive.ts imports no sibling; view.ts imports reactive.ts; template.ts imports bind, reactive and view; the store, router, resource, form and http modules are not imported by the core. |  |  |
| The six framework contexts are a judgement of this recovery, after the sections of index.ts and the package entry points. The code enforces only two boundaries: core against optional modules (size check) and main against diagnostics (package exports). |  |  |
| The requirements restate acceptance criteria AC01 to AC26 of the repository. AC24 is represented by UC05 only; its accessibility and security parts are carried by AC16, AC12 and AC23. |  |  |
| The root keeps the name Axiom and its identity from the installed stub; the product and package are named AxiomJS and axiomjs. |  |  |
| npm run verify passed at the recorded revision in the working tree and again in a fresh clone after npm ci: 63 unit, 180 browser and 84 end-to-end tests, type checks, 26 documentation examples and the size check, with the core at 8,217 bytes. Windows 11, Node.js 24.23.0; browsers were already installed. |  |  |
| ActionRecorded is a synchronous call of registered observers in the page, not a message on a transport. Persistence and history are its only subscribers in the framework. |  |  |
| The scheduler, the diagnostics hook and the router's listeners are shared by the whole page. |  |  |
| Technology is bound for nine elements. The remaining services are plain modules of the package and have no technology of their own. |  |  |
| Not read: the specifications of the individual example applications under docs/examples, beyond their route tables and scenarios. |  |  |
