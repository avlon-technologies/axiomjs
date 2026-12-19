# AxiomJS implementation report

Version 0.1.0, 2026-12-18. [README](README.md) | [Guide](docs/GUIDE.md) | [Acceptance criteria](docs/ACCEPTANCE-CRITERIA.md)

**Outcome:** the complete initial product is implemented: P01 to P10, the four reference applications, and both advanced capabilities (history with replay, and persistence). 24 of the 26 acceptance criteria were reported as passed, and AC06 and AC24 are met only in part (corrected 2026-12-19), and all established and proposed budgets are met on the machine measured. The package is not published.

## Public API

| Area | `axiomjs` exports |
| --- | --- |
| Components and templates | `component`, `html`, `when`, `each`, `mount`, `bind` |
| Reactivity | `state`, `computed`, `effect`, `onCleanup`, `settled` |
| Shared state | `store`, `snapshot`, `observe`, `restore`, `persist` |
| Routing | `createRouter` |
| Forms | `form`, `FormError` |
| Data | `resource`, `createHttp`, `HttpError` |
| Diagnostics, from `axiomjs/devtools` | `createHistory`, `inspect` |

The [guide](docs/GUIDE.md) defines the behavior of each.

## Reference applications

All use only the public API and have no framework workarounds. The catalogue and dashboard share an in-page mock API (`examples/kit`).

| Application | Demonstrates | JavaScript, gzip |
| --- | --- | ---: |
| Counter | Composition, local and derived state | 7,287 bytes |
| Todo | Store, keyed list, local filter, persistence, time travel | 12,068 bytes |
| Product catalogue | Routes, search, stale responses, failure and retry, cart | 15,543 bytes |
| Admin dashboard | Nested routes, guard, forms, server errors, 403 from the service | 17,689 bytes |

Sizes include the application, its mock data and, where used, the separate diagnostics file that loads only with `?devtools`.

## Test results

Windows 11, Node.js 24.23.0, npm 11.21.3, TypeScript 7.1.2, Vite 8.4.4, Vitest 5.1.2, Playwright 1.66.1.

| Check | Result |
| --- | --- |
| `npm run build` and `npm run typecheck` (includes type tests of invalid use) | No errors |
| `npm run check:docs` | 25 documentation examples type-check, including those in the specifications |
| `npm run test:unit` and `npm run test:browser` | 243 passed, 0 failed, 0 skipped |
| `npm run test:e2e`, on production builds | 84 passed, 0 failed, 0 skipped (28 scenarios in each engine) |
| `npm run size` | Passed |

Browser tests run in Playwright's Chromium, Firefox and WebKit. Every acceptance test also fails on any uncaught error, console error or request to another host.

## Acceptance criteria

Files are in `packages/axiomjs/test` (`unit/`, `browser/`, `types/`) and `tests/e2e`.

| ID | Result | Evidence |
| --- | --- | --- |
| AC01 Setup | Pass | Clean clone, documented commands only: see [Maintenance task](#maintenance-task-uc08) |
| AC02 Types | Pass | `types/api.ts`: each invalid use must be a compile-time error |
| AC03 Composition | Pass | `components.test`, `counter.spec` |
| AC04 Lifecycle | Pass | `components.test` (lifecycle), `instances.test` |
| AC05 Reactivity | Pass | `reactivity.test`, including random dependency changes compared with a plain model |
| AC06 Consistency | Partly (corrected 2026-12-19) | `reactivity.test`: diamonds, grouping, cycles; `scheduler.test`: loops inside an update end and are reported. Loops across promises are not ended. See the [scheduler redesign report](SCHEDULER-REDESIGN-REPORT.md) |
| AC07 Store | Pass | `store.test`, `components.test` (shared state) |
| AC08 Atomicity | Pass | `store.test`: failed actions, frozen snapshots |
| AC09 Isolation | Pass | `store.test` and `examples/todo/test`, in Node.js |
| AC10 Bindings | Pass | `binding.test`, including rejected store edits |
| AC11 Identity | Pass | `binding.test`: random list edits, local state, focus |
| AC12 Safety | Pass | `binding.test` (safety), `todo.spec` |
| AC13 Diagnostics | Pass | `store.test` (observe), `components.test` (errors) |
| AC14 Compactness | Pass | 8,217 bytes; see below |
| AC15 Dependencies | Pass | `npm run size` fails on any third-party module; no compiler |
| AC16 Accessibility | Pass | Keyboard scenarios in `counter.spec` and `todo.spec`; caret and composition in `binding.test` |
| AC17 Counter and todo | Pass | `counter.spec`, `todo.spec` |
| AC18 Routing | Pass | `router.test`, `catalog.spec`, `admin.spec` |
| AC19 Forms | Pass | `async.test`, `forms.test`, `admin.spec` |
| AC20 Async | Pass | `async.test`, `catalog.spec` |
| AC21 Tools | Pass | `store.test` (history), `admin.spec` (redaction), `todo.spec` (not loaded by default) |
| AC22 Modularity | Pass | `npm run size` fails if an optional module reaches the core bundle |
| AC23 Catalogue and dashboard | Pass | `catalog.spec`, `admin.spec` |
| AC24 Cross-cutting | Partly (corrected 2026-12-19) | `instances.test` (UC05, with [two known defects](SCHEDULER-REDESIGN-REPORT.md#remaining-defects) beside a runaway or very long update), axe-core checks and keyboard flows (UC06), AC12 and the 403 scenarios (UC07), [UC08](#maintenance-task-uc08) |
| AC25 Replay | Pass | `store.test` (history), `todo.spec` |
| AC26 Persistence | Pass | `store.test` (persist), `todo.spec` |

## Size

Minified and compressed with esbuild 0.28.2 (`--minify --target=es2022`) and gzip level 9, by `npm run size`.

| Bundle | Bytes | Budget |
| --- | ---: | --- |
| Core: `component`, `html`, `when`, `each`, `mount`, `bind`, `state`, `computed`, `effect`, `onCleanup`, `settled` | 8,217 | 10,000, established |
| Adds: store / router / form / http / resource | 1,358 / 1,985 / 1,031 / 760 / 281 | |
| Complete toolkit, without `persist` | 13,464 | 20,000, proposed |
| Everything in `axiomjs` | 13,922 | |
| Adds: `axiomjs/devtools` | 869 | |

## Speed and memory

`npm run bench`: a table of 1,000 rows with two click handlers each, compared with hand-written DOM code. Chromium 161 headless, Windows 11, AMD Ryzen AI 7 445, 15 GB. Median of 15 rounds, including style and layout.

| Operation | By hand, ms | AxiomJS, ms | Ratio |
| --- | ---: | ---: | ---: |
| Create 1,000 | 26.38 | 26.59 | 1.01 |
| Replace 1,000 | 31.13 | 34.00 | 1.09 |
| Update every 10th | 3.58 | 4.04 | 1.13 |
| Select a row | 0.03 | 0.78 | 22 |
| Swap two rows | 2.58 | 3.62 | 1.40 |
| Remove a row | 2.28 | 2.94 | 1.29 |
| Append 1,000 | 29.72 | 32.88 | 1.11 |
| Clear | 5.81 | 8.22 | 1.41 |
| **Whole workload** | **101.51** | **113.07** | **1.11** (proposed 1.25) |
| **Memory of 1,000 rows, with DOM** | **1,190 KB** | **1,708 KB** | **1.44** (proposed 1.5) |

- The speed budget applies to the whole workload, which large operations dominate. Single small operations exceed 1.25×. Selection has the highest ratio because every row reads the selected ID, so all 1,000 rows check it; that costs under 1 ms.
- The JavaScript heap alone is 2.41× (870 KB against 361 KB). The memory budget does not say whether it includes the DOM; this report assumes that it does. The team should confirm that when adopting the budget.
- Teardown: 200 further cycles of mounting and unmounting 1,000 components left 5 more objects and no DOM nodes or listeners. Heap bytes rise in occasional steps of about 512 KB, which heap snapshots attribute to the spare capacity of one internal array, not to retained objects.

Recommendation: adopt the proposed budgets, with the memory definition made explicit. Memory has the least headroom.

## Decisions

| Decision | Reason |
| --- | --- |
| Tagged templates, no compiler | Standard TypeScript, one mental model; parsed once per template and then cloned |
| One reaction per component and per list row, with a comparison per value | Less memory than one subscription per binding, and no memoization for developers |
| Deep proxies for local state; frozen plain objects for stores | Simple local edits; shared state that really cannot change outside actions |
| Changes are grouped in a microtask, DOM before effects | No intermediate states; one documented boundary, `settled()` |
| Stores reject async actions, nested actions and special objects | Keeps transitions atomic and replayable, with a clear error instead of a subtle fault |
| Guards finish before the view changes, and before the URL changes except where the browser changes it first | A denied page never appears |
| A field's message waits until the pointer is released | Acceptance tests showed that a message could move the Save button away during a click |
| Requests are never repeated automatically | Avoids duplicate writes |
| Plain ES modules built with `tsc` | The application's bundler removes what is unused |
| Name `axiomjs` | `axiom` in the specifications was a placeholder; only the imports in their examples were updated |

## Maintenance task (UC08)

A separate AI agent, without knowledge of this work, started from a clean clone of commit `4b61493` and the README. Its task: add optional due dates and an "Overdue" filter to the Todo example, with tests.

| Step | Outcome |
| --- | --- |
| `npm install`, `npm run build` | Passed |
| Change | 6 files, 75 lines added and 11 removed; only `examples/todo`, its specification and tests; no framework change |
| `npm run build`, `typecheck`, `check:docs`, `size` | Passed; the application grew by 221 bytes |
| `npm run test:unit` | 66 passed |
| `npm run test:e2e -- todo` | First run: the new test failed in all engines because of a mistake in the test. After correction: 24 passed |

The agent found no framework defects, but reported missing documentation: running one example's tests, where example tests belong, the value of date inputs, optional action arguments, and "today" in computed values. These are now documented, and the history panel shows `undefined` arguments. The agent read the framework source once, about action arguments. The change itself was an exercise and is not part of this branch. One run does not show that agents do better with AxiomJS in general.

## Limitations

- No dynamic children inside `<svg>`, no server rendering, and Trusted Types pages need a policy exception. See [Limits](docs/GUIDE.md#limits).
- Not tested: real Safari or mobile devices, screen readers, and a physical IME. WebKit stands in for Safari, axe-core finds only detectable problems, and composition is simulated with events. WebKit leaves links out of the Tab order by default, so link focus is set by script there.
- Performance was measured on one machine, in Chromium only.
- The router does not restore scroll positions itself or manage focus; the examples show a short way to move focus.
- When every row of a list reads the same value, such as a selected ID, changing it checks every row.
- The existing Continuum workflow on GitHub was already failing because its secrets are missing. It was not changed, and there is no CI for these tests yet.

What is not met of AC06 and AC24 is in the [scheduler redesign report](SCHEDULER-REDESIGN-REPORT.md). Nothing else in the acceptance criteria is deferred.

## Status

- The work was developed on `axiomjs-implementation` (final commit `4c0475d`) and merged into `main`. The merge changed only documentation and added the license.
- No Continuum model was authored or changed. The code, tests and this report are ready for independent architecture recovery.
