# Third review: corrected recovery at ca0b83b

## Verdict
**Sound with corrections.** Findings A and B are fixed as I reported them, and no thrown error now stops other applications on an ordinary page. One material problem remains: several ordinary write cycles still loop without limit and freeze the page. No gap records this, and AC06 says cycles do not hang the browser. I missed these cycles in both earlier reviews.

Paths are relative to `<clone>`. "Probed" means run in my copy in Chromium, Firefox and WebKit, with the same result in all three. "Read" means by reading only.

## Material finding

**A3. Update cycles that do not go through an effect or `onError` never end.** (probed)
- **Cause:** `flush()` limits rounds of effects and rounds in which an `onError` ran (`packages/axiomjs/src/reactive.ts:313-353`). Its comment says "Rendering cannot write, so only effects and error handlers can keep a flush going". That is not true: component setup, `ref` callbacks and cleanup all run unlocked during an update and can write state.
- **Result:** each case below ran until my own stop at about 3,000. The first three reported no error.

| What writes state that the view or parent reads | Runs |
|---|---|
| Setup of a keyed child | 3,001 |
| A `ref` callback on an element that is replaced each time | 3,001 |
| Cleanup of a keyed child | 3,001 |
| A page `error` listener, for a failing view with no `onError` | 3,000 |
| `onError` and a page `error` listener together | 100 handler calls, then 2,900 listener calls |

- **Effect:** the loop is synchronous, so without my stop it would freeze every application on the page.
- **Contradicts:** `ConsistentUpdates` (AC06, `docs/ACCEPTANCE-CRITERIA.md:16`) and `docs/REACTIVITY.md:37`, "Detect or clearly bound reactive cycles, rather than hanging the browser". The last row also contradicts the new sentence in `EffectCyclesAreBounded` that a handler causing its own errors "ends too".
- **Why the tests pass:** `ReactivitySuite` tries only computed and effect cycles, and the new tests only `onError`.
- **Repair:** limit all rounds of a flush, whatever caused them, and test setup, `ref`, cleanup and the page listener. Otherwise record a `contradiction` gap citing both documents and narrow the rule.

## Minor findings

**B3. One application's loop takes away another's error handler.** (probed) The limit is one counter for the whole page. After application A used it up, an error of application B in the same flush went to the page and B's `onError` was not called. `EffectCyclesAreBounded` says further errors go global, but not that this includes other applications. `FailuresStayLocal` says errors reach the handler of their own application. Repair: count per handler, or state the exception in both rules.

**C3. The guide describes the limit wrongly.** (probed) `docs/GUIDE.md:381` says `onError` "has already run 100 times in a row". The code counts rounds: with three failing views the handler ran 300 times. By reading, the rounds need not be consecutive either, although the error message says so. The model's wording is correct.

**D3. The guide and the model disagree about failed lists.** (probed) GUIDE.md:381 says a failed update "keeps the previous DOM and is tried again on the next change". After an outside removal, the inserted item was missing and stayed missing after the next change. It was right only once all items were replaced. The rule correctly says such a list "may stay incomplete". Repair: correct the guide or record the disagreement.

**E3. A page whose own `reportError` throws still stops all updates.** (probed) `report` calls `globalThis.reportError` unguarded (`reactive.ts:421`), also from the `catch` inside `flush`. A second application stayed at "1". This needs a page script that replaces `reportError` with a faulty one, so it is unlikely. `FailuresStayLocal` says without exception that "the update goes on with the rest".

**F3. The gap narrative is too strong.** (read) It says the endless error handler was "corrected ... with tests". That holds for `onError` alone, not together with a page listener (A3).

## The code changes
- **Thrown values without text:** contained in a view, effect, cleanup, `onError`, first mount and a nested mount that fails and is disposed.
- **List changed from outside:** reported to its own application; other applications keep updating. Later updates and unmounting worked.
- **`onError` that disposes its own application:** worked, and others continued.
- **Looping `onError`:** stopped after 100 rounds, and works again in the next update.
- **The new tests are real.** On the 9434265 source all five failed in all three engines. Two existing tests in that file then failed too, probably because updates were already stuck.
- **Regressions:** none found. The SVG refusals and guard behaviour are unchanged. I found no ordinary use that the new limit cuts short, apart from B3.

## Status of earlier findings
| Finding | Status | Evidence |
|---|---|---|
| A: one failure stops the page | **Resolved as reported** | Both routes probed; E3 is a narrower leftover |
| B: handler loops | **Resolved as reported** | 100 calls instead of 3,000; the wider problem is A3 |
| C: jump within the page | Resolved | Rule and GUIDE.md:276 match my probe |
| D: record of my first review | Resolved | All three points corrected |
| E: owner ruling on `null` | Resolved | G-016 states it fairly |
| F: wording points | Resolved | Style properties, `StoreSuite` and run totals |
| 14: CI not in the model | Resolved | Stated as a choice in `LocalDevelopment` |

## My two reports and the activity records
- `verification/review-1.md` and `review-2.md` match what I delivered, compared line by line. Only two lines differ in each, and only by path placeholders.
- Both activity records represent the reviews fairly, including the counts and my correction about having seen the author's conclusions.

## Rubric checks
| # | Result |
|---|---|
| 0 Assessment current | **Pass.** Compile is current; conformance is INCOMPLETE, not STALE; 0 of 59 established. |
| 1 Verification claims | **Partial.** Run evidence is named and agrees with my run. The `ReactivitySuite` edge to `ConsistentUpdates` does not say that cycles through setup, `ref` or cleanup are untested. |
| 2 Nothing invented | **Pass.** I read every model change; the rest relies on my earlier reviews, as that text is the same. |
| 3 Source unchanged | **Pass.** HEAD is the recovered commit; changes are only under `continuum/recovery`. |
| 4 Gaps present | **Partial.** A3 is missing. |
| 5 Citations establish claims | **Partial.** All 404 resolve. They do not support the bounded-cycle claim in full (A3) or the exceptions in B3 and E3. |
| 6 Activity records | **Pass.** |
| 7 Technologies used | **Pass.** Relies on my first review; in the binding file only the version and model digest changed, and the bound code did not. |
| 8 Contradictions recorded | **Fail.** A3, and the smaller D3, are not recorded. |
| 9 Intent not moved | **Pass.** No criterion changed, and the `null` question is now left to the owner. |

**Stale statements:** I checked the whole model against the code changes since e69cc4d. Apart from the rules named above I found none.

`continuum recover status` still reports the independent review as **not established**. It names the e69cc4d record even though a later one exists, so check that a record for ca0b83b is picked up.

## Coverage
- **Read:** all code, document and test changes since 9434265; every change to the model, gaps, observations and citations; all activities; `checks.txt`; and all of both review files through the comparison.
- **Ran in a fresh clone (Windows, Node 24.23):** `npm ci`, build, type check, 26 documentation examples, size, 282 unit and browser tests, and 84 end-to-end tests. All passed. Core 8,406 bytes and toolkit 13,738, matching the session. `junit.xml` has 164 cases and no failures.
- **Citations:** I checked the changed ones, from the diff or by opening the ends of their ranges. For the others I rely on my earlier reviews: the model text is the same, and the code they cite is unchanged or only moved.
- **Not covered:** the benchmark, Node 22, real Safari, devices, screen readers, G-013, the export, and a full read of the conformance assessment. GitHub Actions had no run for this commit when I looked.

I changed nothing in the clones or in `<repository>`, and recorded nothing. My probes are in `<review copy>\axiom3\packages\axiomjs\test\browser\`, in `probes3` and `probes4`. They print results rather than assert them. In `probes3`, ignore the setup and cleanup lines of `loops.test.ts`: those two probes were set up wrongly, and `probes4` replaces them.
