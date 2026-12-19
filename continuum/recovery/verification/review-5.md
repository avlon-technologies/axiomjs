# Focused review: rollback and recovery corrections at 11c7dcb

Paths are relative to `<clone>`. "Probed" means run in my own copy in Chromium, Firefox and WebKit, with the same result in all three.

## Verdict

**The model can be relied on as a description of this code and its known violations, with one correction that matters (F1).** The rollback is clean, the two contradictions are real and recorded openly, and no original intent was weakened. F1 is a condition stated too narrowly: a reader would conclude that effects which don't read a computed value are safe, and they are not.

**Whether the code meets its requirements is a separate question, and it does not.** AC06 and UC05 are contradicted. CONTRADICTED is the honest status.

## Findings

### Moderate

**F1. A stopped effect can be lost for good without reading any computed value.** Probed.

- **Case:** application A has one looping effect. Application B shows a keyed child whose effect reads only plain state.
- **Result:** the child created in the last round is on the page. Its effect was reported as stopped before its first run, and it never ran after a later change. With two looping effects in A, two later changes did not revive it either.
- **Cause:** `packages/axiomjs/src/reactive.ts:328-334` marks pending effects CLEAN. An effect that has never run has no subscriptions, so nothing can wake it.
- **Statements that are too narrow** (all limit the loss to effects that read a computed value):
  - `EffectCyclesAreBounded`, `continuum/recovery/model/axiom.adl:142`
  - G-018 in `continuum/recovery/gaps/gaps.json`
  - `docs/GUIDE.md:383`
  - the table in `docs/SCHEDULER-REDESIGN.md:13-22`
- **Suggested wording:** "may not run again if it reads a computed value or had not run yet". `known-limits.txt` has no case for this.
- The behaviour is the remnant of my D4. It is the same kind of violation as G-018, so it needs no new gap.

### Minor

**F2. "Stopped for that flush" is not strictly true.** Probed. `axiom.adl:142`.
- The round count restarts after a stop (`reactive.ts:329`). If `onError` writes the state the stopped effect reads, the effect starts again in the same flush.
- It ran 10,100 times, with 100 handler calls, before the handler limit ended it. It is bounded, but not at 100.

**F3. The implementation report still passes AC24 on UC05.** Read. `IMPLEMENTATION-REPORT.md:77`.
- AC24 covers the UC05 to UC08 isolation scenarios and is marked "Pass". G-018 contradicts UC05.
- Line 154 says nothing else in the acceptance criteria is deferred, and the outcome on line 5 names only AC06.
- The UC05 scenario as tested does pass, so a qualification with a reference to G-018 is enough.

**F4. G-017 leaves out the loop through a `resource`.** Read.
- `known-limits.txt` measures it (5,000 loads, the cap) and the redesign document lists it. The gap names only the promise.
- In my earlier probe a 0 ms timer was also held back during that loop.

## 1. Rollback

- **Source:** `git diff ca0b83b HEAD -- packages` touches only `report()` in `reactive.ts` and adds two tests. The scheduler is otherwise identical to ca0b83b.
- **`report()`:** by reading, choice of handler, the 100-round limit and the handling of a throwing `onError` are unchanged. The only difference is that a throwing `reportError` is now caught and logged. Probed: the next update still arrives.
- **A4 for views:** gone. In every A4 view probe the view ended at the final value and followed later changes. This includes the child in another application and the two finite chains.
- **Regression test:** it covers the view freeze. On 925bc28 it fails in all three engines. I also substituted the 925bc28 message wording, and it still fails on behaviour ("expected '100' to be '101'").
- **Checks I ran:**
  - Build, type-check, 26 documentation examples and size pass in a clean clone. The core is 8,418 bytes and the toolkit 13,749.
  - All 288 unit and browser tests pass.
  - I did not run the end-to-end tests. CI has since succeeded at 11c7dcb.

## 2. Status of the six findings

| Finding | Status |
|---|---|
| A4 views frozen | **Gone.** The older part, an effect that copies a computed value, is **recorded** in G-018 and confirmed by my probe |
| B3 error misses its own handler | **Back, as expected from the rollback, and recorded** in G-018, the rule and the guide |
| B4 work that multiplies | **Recorded** in G-017 |
| C4 innocent reactions stopped | **Gone for views. Recorded for effects** ("also one that only waited") |
| D4 work created at a stop stays dead | **Partly gone, partly missing.** The fallback application mounted from `onError` works again. An effect stopped before its first run is **not recorded** (F1) |
| E4 loops across updates | **Recorded** in G-017, the rule and the guide, except the resource case in G-017 (F4) |

**Severity is fair.** G-017 is "high where it occurs", and each case needs a mistake in the application. G-018 is high for the lost effect and moderate for the misdirected error. F1 makes the lost effect somewhat easier to reach, but does not change the rating.

A3 from the third review (setup, cleanup, `ref`, page listener) is also back with the rollback, and is recorded in G-017.

## 3. Corrections and intent

- **Rules:** apart from F1 and F2, `EffectCyclesAreBounded` and `FailuresStayLocal` match the code.
- **Edges:** nothing now claims to satisfy or verify `ConsistentUpdates` or `IndependentApplications`. That is the cautious choice, because both are met in part. The test descriptions say which part is shown.
- **Guide and redesign document:** they match the code apart from F1. The redesign document is marked as proposed, and its rules as unconfirmed.
- **Intent:** not weakened. The acceptance criteria, use cases and `docs/REACTIVITY.md` are unchanged since e69cc4d. The requirement texts in the model are identical to the last session.

## 4. Records

- **`verification/review-4.md`** is my report apart from path placeholders (151 of 151 lines). Its activity record is fair: two material and four minor findings, with the verdict quoted correctly.
- **Gaps narrative:** accurate about the failed limit and the rollback. One flaw of order: "In the other two the documents promised more" now follows several sentences about later reviews, so "the other two" is hard to place.
- **Observations:** consistent with my own run. "GitHub Actions had not yet run this revision" has since been overtaken.
- **Conformance:** reported as CONTRADICTED for both requirements, with 0 of 59 established and "Nothing was changed to improve it". That is honest. The assessor obtained no test results, so the other 57 commitments are unproven, not passed.
- **Independent review:** `recover status` reports it as not established for 11c7dcb, because it reads the record for e69cc4d. It says acceptance will be refused unless a review of this revision is recorded or the requirement is waived with a reason.

## 5. Rubric, whole session

| Check | Result | Basis |
|---|---|---|
| 0 Assessment current | Pass | This round |
| 1 Claims trace to run evidence | Pass | This round; unchanged suites from rounds 1-4 |
| 2 Nothing invented | Pass | Rounds 1-4; changed elements read now |
| 3 Source unchanged outside the recovery folder | Pass | This round |
| 4 Gaps present | Pass with F1 and F4 | Both contradictions recorded; one condition incomplete |
| 5 Citations establish claims | Pass, except two clauses of `EffectCyclesAreBounded` (F1, F2) | This round for the rules and requirements concerned; the rest from rounds 1-4 |
| 6 Activity records match | Pass | This round |
| 7 Technologies used | Pass | Round 1; nine bindings as before |
| 8 Contradictions recorded | Pass | G-017 and G-018; F3 is the one document that lags |
| 9 Intent not moved | Pass | This round |

Relying on the earlier rounds is valid because the framework source now equals ca0b83b, which I reviewed in round 3, except for the guarded call.

## Coverage

- **Covered:** the rollback, the two gaps, the changed rules, edges and descriptions, the guide, the implementation report's changes, the redesign document and the records.
- **Relied on, not rerun:** the author's `known-limits` test. I read it, and its results agree with my own probes for the cases we share.
- **Only spot-checked:** citations outside the rules, requirements and suites concerned.
- **Two failures in my probe run, both in WebKit:** the router probe, where the browser's own history limit of 100 calls per 10 seconds was the cause in round 4, and a list-growth probe that ran 17 s. I did not inspect their messages this time, and neither result is used here.
- **Not covered in any round:** the benchmark, Node.js 22, released Safari, real devices, screen readers, G-013, and a full reading of the conformance assessment.

I changed nothing in the clones or in `<repository>`, and recorded nothing. Both clones still show 14 changed entries. The probe for F1 is `first.test.ts` in `<review copy>\axiom5\packages\axiomjs\test\browser\probes7\`, and the one for F2 is `s.test.ts` in `probes8` beside it.
