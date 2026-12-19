# Scheduler redesign report

Date: 2026-12-19. Branch: `scheduler-redesign`, compared with `main` at `404d4a2`. Code as verified: `118ad16`. Not merged.

## Result

| Requirement | Before | Now |
|---|---|---|
| AC06 (G-017): cycles do not hang the browser | Many kinds of loop never ended | Every loop tested inside an update ends and is reported. Loops across promises are not ended; the browser gets its turns, except when application code itself calls `mount()` in each step |
| UC05 (G-018): independent applications | A loop could stop another application's effects for good and take its errors | All cases recorded in G-018 are fixed. **Two material defects remain**, both only while another update runs away or takes hundreds of rounds. UC05 is **not established** |

The final verification found the two remaining defects. As agreed beforehand, no further round of corrections was started.

**Recommendation:** merge as an improvement with known limits, keep G-018 open, and correct defects A and B as separate, bounded work. If UC05 must hold without exception first, do not merge yet. The decision is the team's.

## Original defects and their causes

1. **Only some loops were counted.** The old loop counted rounds of effects and rounds in which an `onError` ran. Setup, cleanup, `ref` and page error listeners can also change state, and were not counted. Nor was the amount of work.
2. **Limits were page-wide.** When they were reached, everything that waited was stopped, whoever it belonged to, and all errors went to the page.
3. **Stopped work was lost.** It was marked as up to date although it had not run, so later changes behind a computed value did not reach it.

Earlier corrections (`ca0b83b`, `925bc28`) added a counter for each reported case. The second one counted how often each component ran, which blamed those that only followed a loop.

## Rules

1. Every update ends or gives the browser its turn, whatever causes its changes and however the work grows.
2. Applications do not stop, delay, blame or take errors from each other.
3. Pending work is never silently discarded.
4. Ordinary finite chains and large batches complete without a report.
5. Stopped work continues at the next change from outside that reaches its application, and not by itself.
6. Errors go to the application they belong to.
7. Disposal releases queued work and subscriptions, and cleanups run once.
8. Grouping, views before effects, parents before children and current derived values stay as they were.

**Outside these rules:** a framework in the page cannot interrupt blocking JavaScript. Each step of a loop through a promise, timer or resource is an ordinary outside change, so such loops are not ended.

## Design

- **The application is the unit.** One `mount()`, or one effect outside a component, has an `App` record. One shared loop remains, so the accepted order of work is unchanged.
- **Work remembers its cause.** Anything queued keeps the chain of changes that led to it: how often the chain went through each application. An endless loop must pass through some application without end; a follower appears only a few times. This covers setup, `ref`, cleanup, effects, `onError` and page listeners without a case for each.
- **Limits.** An application stops when one chain went through it over 1,000 times, when a chain has 5,000 steps in all, or when the work it causes in one round exceeds the larger of 20,000 and 400,000 divided by the number of rounds. Work that follows directly from an outside change is free, so a loaded list can have any size.
- **Stopping keeps the work.** It waits in the application and is reported once.
- **Yielding.** After 200 rounds without a turn of the browser, the rest waits for one.

Other designs were not pursued. Time limits make results depend on the machine. Separate loops per application would change the order "all views, then all effects".

**Why updates end:** work continues only by being queued, each queued run has a chain, and the length of a chain, the number of passes and the growth are all limited. This is an argument supported by tests, not a formal proof.

## Implementation

`reactive.ts` (`Trace`, `App`, `run`, `flush`, `charge`), three lines in `view.ts` and `bind.ts`. No public API changed. Visible differences:

- The message is now `Application stopped in round N of an update`, and it goes to the application's own `onError`.
- Loops run 1,000 rounds before they are stopped, not 100, so chains of up to 1,000 effects now complete.
- When 200 updates follow each other without a pause for the browser, the next one waits for that pause. The count is page-wide, so it can come somewhat earlier.

Four older tests contained the old limit or message. Their numbers and texts were adapted, and one now expects the report at the application's handler and not at the page. No test was removed.

## Tests

| Check | Result |
|---|---|
| Unit and browser tests, Chromium, Firefox and WebKit | 396 of 396 runs pass |
| Reference applications, three engines | 84 of 84 pass |
| Generated graphs against a model without a scheduler, 60 seeds, three engines | Agree |
| The same, 1,000 further seeds, Chromium | Agree |
| First version of the new tests against the code of `main` | 22 of 25 fail, as they should |
| Type check, 26 documentation examples, build, size | Pass |

Each generated case has four applications with effects, computed values, nested effects, child setup and refs, then a removal, an endless loop of a random kind, and a recovery. Every loop in the tests has its own cap and timeout.

The generated graphs found a crash in the correction itself, when an entry is updated by its list and changes again in the same round. It is fixed and has its own test. They did not find defects A and B: they have no growing loops, no applications mounted by others, and no outside change during a long update.

## Size, speed and memory

| | `main` | Branch |
|---|---:|---:|
| Core, gzip (budget 10,000 bytes) | 8,418 | 9,041 |
| Toolkit, gzip (proposed 20,000) | 13,749 | 14,392 |
| Whole workload against hand-written code, two alternating runs (proposed 1.25) | 1.13, 1.20 | 1.12, 1.19 |
| Memory of 1,000 rows against hand-written code (proposed 1.5) | 1.43, 1.43 | 1.44, 1.45 |

Speed does not differ measurably. After 200 more cycles of mounting and removing, 41 to 43 objects remained, against 3 to 12 on `main`, with no DOM nodes or listeners; the count did not grow with the number of cycles. Machine: AMD Ryzen AI 7 445, Chromium 161.

Ending a loop can take time. Measured in Chromium: 9.8 s for a loop that recreates 10,000 rows in every round (longest block 1.4 s), and 10.2 s for an effect loop with a chain of 400 views inside (longest block 40 ms). A list that doubles in every round takes about 7 s in WebKit, mostly the engine's own cost of many siblings.

## Independent review

One reviewer examined the first version against the rules, then verified the corrections once.

| Finding in the first version | Disposition |
|---|---|
| 1. A large list loaded by an effect was stopped | Fixed |
| 2. An application that only followed a loop was stopped | Fixed |
| 3. A `<select>` restarted its stopped application | Fixed |
| 4. An application mounted by a looping one was stopped | Fixed for loops that repeat; see A |
| 5. Separate changes shared one limit | Fixed for the cases reported; see B |
| 6. A promise loop that calls `mount()` never gives the browser a turn | Unchanged from `main`; documented |

## Remaining defects

**A. An application that grows without end also stops those it mounted during an update.** They share one count of work, and exceeding it stops all of them. Example: an `onError` that replaces a failed application by a fallback. If the failed one multiplied its effects, the fallback's effects do not run and it is reported as stopped. On `main` such growth never ended. Likely correction: share the count, but not the stop.

**B. A stopped application can ignore a legitimate change from an older update that still runs.** Example: one application takes 900 rounds; meanwhile another is stopped, and its cause is removed. When the long chain then writes what the second one shows, that stays out of date until the next change, and it is reported again. The order of changes is judged by when they began. Likely correction: compare with the exact change that was stopped.

**Minor**
- In a loop through about five or more applications, one that only follows can be stopped first.
- Applications that each mount two more do end, but only after 462,144 mounts and 231,073 separate reports, in 3.6 s without a turn of the browser.

**Limits by design**
- A stopped application continues only at a change of something it has read. An effect stopped before its first run has read nothing.
- A loop of errors can call `onError` about 1,000 times.

**Not tested:** background tabs, where the browser slows down timers and so the turns.

## Continuum

Assessed at `118ad16` with Continuum 0.62.0: **CONTRADICTED**, because G-017 and G-018 are recorded as open gaps. The assessor cannot run this repository's combined test script, so it counted no test results. A full report needs a pushed commit with a successful CI run.

| | Assessment |
|---|---|
| ConsistentUpdates (AC06, G-017) | Good evidence for loops inside an update. Whether the boundary for promises satisfies "cycles do not hang the browser" is for the team to decide; until then it is not claimed as met |
| IndependentApplications (UC05, G-018) | The recorded cases are fixed. Defects A and B contradict it, so G-018 should stay open |

The requirements, the model and the gaps were not changed. Three business rules in the accepted model (`ChangesSettleTogether`, `EffectCyclesAreBounded`, `FailuresStayLocal`) describe the old loop and would be wrong after a merge. [A proposed change](docs/proposals/scheduler-redesign.adl-change) updates them. Continuum confirms that it applies; it is not adopted.
