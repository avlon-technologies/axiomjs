# Scheduler redesign report

Date: 2026-12-19. Branch: `scheduler-redesign`, compared with `main` at `404d4a2`. Code as verified: `118ad16`. Merged into `main` as `828167d` on 2026-12-19, with the known limits below.

## Result

| Requirement | Before | Now |
|---|---|---|
| AC06 (G-017): cycles do not hang the browser | Many kinds of loop never ended | Every loop tested inside an update ends and is reported. Loops across promises are not ended; the browser gets its turns, except when application code itself calls `mount()` in each step |
| UC05 (G-018): independent applications | A loop could stop another application's effects for good and take its errors | All cases recorded in G-018 are fixed. **Two material defects remain**, both only while another update runs away or takes hundreds of rounds. UC05 is **not established** |

The final verification found the two remaining defects. As agreed beforehand, no further round of corrections was started.

## Recommendation: MERGE (approved and done)

The redesign is a material improvement over `main`, and its remaining limitations are acceptable.

- **What it removes is worse than what it leaves.** On `main`, ordinary mistakes, such as a child's setup that changes what its parent reads, block the whole page without end. An application can also permanently lose an effect because of a loop in another one, and a finite chain of more than 100 effects is cut short.
- **What it leaves needs a rare combination.** Defects A and B each need an application that is being stopped, and a second, unusual condition. Neither occurred in the reference applications or in an ordinary pattern that was tested.
- **The cost is small:** 623 bytes, no measurable loss of speed, and 0.01 to 0.02 in the memory ratio.

**Conditions:** G-018 stays open, defects A and B are recorded as follow-up work, and UC05 is not reported as met. The owner approved the merge on these terms. The model change was approved, accepted and adopted separately.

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
| 4. An application mounted by a looping one was stopped | Fixed for loops that repeat; for growth see A |
| 5. Separate changes shared one limit | Fixed for the cases reported; see B |
| 6. A promise loop that calls `mount()` never gives the browser a turn | Unchanged from `main`; documented |

## Remaining defects

Both are violations of UC05. The triggers below follow from the code; the effects were measured in Chromium, Firefox and WebKit unless stated.

### A. Growth without end also stops mounted applications

| | |
|---|---|
| **Trigger** | All three: (1) an application was mounted *while an update ran*, so from an effect, `onError`, `ref`, cleanup or setup during an update. It then shares one count of work with the application that mounted it, for as long as both exist. Mounting from an event handler, a timer, a promise or the start of the page does not do this. (2) One of them causes *more work in one round than the allowance*: 400,000 divided by the number of rounds, at least 20,000. A loop that merely repeats does not. (3) The other one has work waiting in that update. |
| **Impact** | The innocent application is stopped too, shows old content, and its own `onError` receives a report. It continues at the next change of something it has read. A fallback mounted by `onError` may have read nothing that changes again, and then stays incomplete: in the test it kept showing "initial", and its effect never ran. Other applications are not affected. |
| **On `main`** | The fault is new. When growth is really endless, `main` is worse, as it does not stop it and the whole page blocks. When growth is large but ends by itself, the branch is worse: `main` completed such a case, limited by the test, and kept the mounted application current. |
| **Likelihood** | Low. Self-triggering effects are the common mistake, and they repeat and do not grow. Growth needs each round to create more than the one before. The most plausible case is a fallback mounted by `onError` after such a mistake. |
| **Severity** | Moderate: wrong content in a second application and a report that blames it, but no blocked page. |
| **Disposition** | Accept for the merge, document, correct separately. Likely correction: share the count, but not the stop. Until then, mount a fallback from a promise or timer, so that it does not belong to the update. |

### B. A stopped application can miss a change from an older update

| | |
|---|---|
| **Trigger** | All three: (1) one update takes so many rounds, about 200 without a pause, that the browser gets a turn before it ends. (2) During that time a newer change causes another application to be stopped. (3) The older update then writes something that the stopped application shows. A variant: a new change reaches the stopped application through an effect that already waits because of the older update. |
| **Impact** | The stopped application does not show that value until the next change that reaches it. If it was stopped for growth and its cause has since been removed, it is stopped and reported a second time, although it no longer loops. Its work is kept, not lost. The long update itself completes. |
| **On `main`** | The fault is new, but `main` does not handle the situation either: it stops a chain of effects after 100 rounds. In the variant, `main` did show the new value, but stopped the two other applications. For the first form there is no useful comparison, as the long chain never finishes there. |
| **Likelihood** | Very low. A legitimate update of about 200 rounds is already unusual, and it has to overlap with a faulty application and then write what that one shows. |
| **Severity** | Low to moderate: old content in an application that was already reported as faulty, until the next change. |
| **Disposition** | Accept for the merge, document, correct separately. Likely correction: compare with the exact change that was stopped, not with its age. |

### Other differences from `main` that are worse

| Difference | Assessment |
|---|---|
| In a loop through about five or more applications, one that only follows can be stopped first. `main` kept it current (measured with eight). | Minor regression; rare |
| Loops that `main` ended quickly can take longer, as 1,000 rounds are allowed and not 100: 9.8 s against 1.2 s when 10,000 rows are recreated in every round, 10.2 s against 0.2 s for an effect loop with 400 chained views. The browser gets turns; the longest block was 1.4 s. | Acceptable; the price of completing long chains |
| A loop of errors can call `onError` about 1,000 times and not 100. | Acceptable |
| After about 200 updates without a pause for the browser, the next one waits for that pause. | Acceptable; intended |

Applications that each mount two more do end, but only after 462,144 mounts and 231,073 separate reports, in 3.6 s without a turn. On `main` this had not stopped at 300,000 mounts, where the test ended.

**Limits by design:** a stopped application continues only at a change of something it has read, and an effect stopped before its first run has read nothing. A promise loop in which application code calls `mount()` in each step can still block the page, as on `main`.

**Not tested:** background tabs, where the browser slows down timers and so the turns.

## Compared with `main`

| Situation | `main` | Branch |
|---|---|---|
| Loop through setup or cleanup of a child, `ref` or the page's error listener | Page blocks without end | Ends, reported once |
| Effects or list entries that multiply | Page blocks without end | Ends, reported once; see A |
| Loop through a promise or resource | Page blocks without end | Not ended, but the page keeps responding |
| Effect of another application that waits when a loop is stopped | Can be lost for good | Completes |
| Error of another application after a loop of errors | Goes to the page | Goes to its own handler |
| Finite chain of 101 to 1,000 effects | Cut short | Completes |
| Application mounted during growth that does end | Stays current | Can be stopped (A) |
| Change from a long update to a stopped application | The long update is itself cut short | Can be missed until the next change (B) |
| Follower of a loop through many applications | Stays current | Can be stopped |

## After the merge

On GitHub, all tests of `828167d` passed. The architecture gate failed, and not because of the framework: it installs Continuum 0.61.0, which rejects the recorded checkpoint 0001 (`lifecycle/adoption/ledger-integrity`), while it reports the architecture itself as `ok`. The same commit passes the gate with Continuum 0.62.0, and `404d4a2` failed in the same way before the redesign. The gate was not changed or bypassed. It needs Continuum 0.62.0 on the package feed.

## Continuum

Assessed at `118ad16`, and again at the merge `828167d`, with Continuum 0.62.0: **CONTRADICTED**, because G-017 and G-018 are recorded as open gaps. The assessor cannot run this repository's combined test script, so it counted no test results. A full report needs a pushed commit with a successful CI run.

The status alone does not decide the recommendation; the same two requirements are contradicted on `main`, and more severely.

| Requirement or rule | Status on the branch |
|---|---|
| `IndependentApplications` (UC05, G-018) | **Still contradicted**, by defects A and B and by the follower in a loop of many applications. The cases recorded in G-018 are fixed. The gap stays open |
| AC24, of which UC05 is a part | Met in part |
| `ConsistentUpdates` (AC06, G-017) | **Not established.** Loops inside an update end, with good evidence. As it is worded, "cycles do not hang the browser" is still contradicted by a promise loop that calls `mount()` in each step. Whether that belongs to the framework is for the team to decide; the gap stays open until then |
| Rule `FailuresStayLocal` | Contradicted by A and B until checkpoint 0002, which names them as exceptions. The requirement it serves, UC05, has no such exception |
| Rules `ChangesSettleTogether` and `EffectCyclesAreBounded` | Described the old loop; updated with checkpoint 0002 |

The requirements and the gaps were not changed. Three business rules in the model accepted before (`ChangesSettleTogether`, `EffectCyclesAreBounded`, `FailuresStayLocal`) described the old loop. [A change of the model](continuum/transitions/002-bound-updates-by-their-cause/changes/scheduler-redesign.adl-change) updates them. It names defects A and B as exceptions and leaves both requirements as they are. The owner approved and accepted it, and it was adopted on 2026-12-19 as checkpoint 0002. This model has no acceptance scenarios, so the acceptance is a recorded judgment and Continuum ran no tests for it.
