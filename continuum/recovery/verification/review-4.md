# Fourth review: recovery of AxiomJS at 925bc28 (focused on the update limit)

Paths are relative to `<clone>`. "Probed" means run in my copy in Chromium, Firefox and WebKit, with the same result in all three unless stated. "Old source" means ca0b83b, probed in Chromium only unless stated. "Read" means by reading only.

## Verdict

**Not sound enough to rely on for AC06, failure isolation and the cycle rule until A4 is fixed. Sound with corrections elsewhere.**

The change stops every loop you listed from review 3. It also introduces a regression worse than a temporary stop. A view that did nothing wrong, even in another application, can be stopped and then never update again. Growing work is still effectively unbounded.

## Findings

### Material

**A4. A stopped reaction that reads a `computed` value can stay frozen for good, and it may be an innocent one.** Probed; new in 925bc28 for views.

- **Cause** (`packages/axiomjs/src/reactive.ts:340-346`):
  - The stop sets `status = CLEAN` without refreshing the computed values the reaction reads, so those stay stale.
  - `mark()` calls `stale()` only on a target that was CLEAN. Later writes therefore end at the stale computed value and never reach the reaction.
- **Another application, one looping effect:**
  - Application A has `effect(() => { if (s.n) s.n++ })`.
  - Application B only renders `Child({ n: computed(() => s.n).value })`.
  - B is stopped and blamed at "100" while the state is 101. Setting 6000 and then 7000 in later updates leaves B at "100".
  - On the old source B ends at 101, then shows 6000 and 7000.
- **One application with no endless loop:**
  - Two effects with finite chains (1 to 60, 60 to 110) and a view of a computed value with a child.
  - The effects finish normally and are not reported. The view is reported as "keeps causing updates of what it reads", shows "step 101" instead of 110, and ignores 200, 300 and 400.
- **Also frozen:** a keyed child under a view that reads a computed value, and an effect that copies a computed value into state. The old source already froze that copying effect.
- **Not frozen:** readers of plain state recover at the next change. So did a looping effect that reads a computed value and writes its source itself.
- **Statements this makes false:**
  - Rule `EffectCyclesAreBounded` (`continuum/recovery/model/axiom.adl:142`): "stopped for the rest of the flush".
  - `docs/GUIDE.md:381`: "stopped for that update".
  - Rule `FailuresStayLocal` (`axiom.adl:151`): a failure "does not stop the others".

**B4. Work that multiplies is bounded in depth but not in amount, so the page can still hang.** Probed. The old source does the same, so this is not a regression.

- An effect that creates two effects, each doing the same, has a depth limit of 100, which allows about 2^100 runs.
- With my own cap of 4 seconds or 2,000,000 runs:

| Engine | Runs | Time | Stops reported |
|---|---|---|---|
| Chromium | 2,000,896 | 2.1 s | 0 |
| Firefox | 1,457,152 | 4.3 s | 0 |
| WebKit | 2,000,896 | 2.7 s | 0 |

- A list whose entries each add two entries in setup reached my cap of 60,000 entries with no stop (7.0 s in WebKit).
- This contradicts AC06 ("cycles do not hang the browser"), the rule's "work created anew each time ends too", and GUIDE:381 "So is work that it creates anew each time". The gap narrative's "covers every cause" (`gaps/gaps.json:12`) is too strong.
- Mutual triggering without growth is bounded: 200 effects that all trigger each other ended after 20,000 runs in about 1 s.

### Minor

**C4. Innocent reactions are stopped and blamed, even when they recover.** Probed.

- Passing a changed input to a child counts as "causing updates". An ordinary parent in another application is therefore counted along with the loop it follows.
- It received its own "Component stopped" error and showed 105 while the state was 201. With one loop and plain state it showed 100 against 101.
- On the old source the same parent ended at the right value with no error.
- The rule's exemption ("only follows, without causing updates") is literally true, but excludes most parents that pass inputs. Neither the rule nor the guide says so.

**D4. Work created during or at a stop can be dead permanently, not just "in that flush".** Probed.

- A fallback application mounted from `onError` while a stop is reported renders and updates its view, but its effect never runs, including after two later changes. On the old source it ran each time.
- By reading, this case is also silent, because only `turn === limit` is reported (`reactive.ts:345`).
- The last keyed child left on the page after its parent's loop is stopped also has an effect that never runs (old source: it runs).
- The cause is that the effect is marked CLEAN before its first run, so it never subscribed to anything.

**E4. Loops that span separate updates are not described.** Probed.

- `Promise.resolve().then(() => s.n++)` in an effect ran to my cap of 20,000 before a 0 ms timer fired. An uncapped one would hang the page. The stop never applied.
- A loop through a resource ran to my cap of 5,000, also before the timer. It was reported 50 times, once per update.
- "In one flush" (rule) and "within one update" (guide) are literally correct. Nothing says that such loops are unlimited, while the `ConsistentUpdates` requirement says cycles do not hang the browser. Record this as a limit or a gap.

**F4. The new tests do not cover these cases.** Read, and run on old source.

- The bystander in `packages/axiomjs/test/browser/components.test.ts:313-378` has no child and no computed value, so A4 and C4 pass unseen. Growth and recovery of a bystander are not tested either.
- The ComponentSuite description ("endless updates caused by ...") and its new `verifies` edge to `ConsistentUpdates` should state these limits.

## What held

- **Bounded at about 100 runs each:**
  - setup, cleanup, `ref`, `onError` and page-listener loops;
  - two applications triggering each other through stores and a computed value (200 runs in total);
  - nested mounts, and select options that add options.
- **Router:** a navigation loop stopped at 100 in Chromium and Firefox. WebKit's own history limit (100 calls per 10 s) ended it first, so it says nothing about the limit there.
- **Error handling:** a stop handler that disposes its application and then throws an object without a prototype did not affect the other application.
- **Reset:** the count starts again in the next update.
- **Ordinary work:** a 2,000-entry list over 150 separate updates had no errors.
- **Documented consequence:** finite chains over 100 in one reaction are cut. A drain of 150 items left 50, and a tree that opens one level per effect stopped at 100. The guide says this for effects.
- **Earlier probes:** SVG scripts, values without text, foreign DOM and self-disposing handlers gave the results expected after their fixes.

## Status of the third review's findings

| Finding | Status | Evidence |
|---|---|---|
| A3 loops through setup, `ref`, cleanup, page listener | **Resolved for the reported causes; the underlying AC06 claim is not** (B4, E4) | About 100 runs each, probed |
| B3 one loop bypassed another application's handler | **Resolved as reported, but the fix causes A4 and C4** | The other application's `onError` still received its error |
| C3 "100 times in a row" | **Resolved** | GUIDE:381 reworded. Its "stopped for that update" is now wrong because of A4 |
| D3 failed lists | **Resolved** | GUIDE:381 matches the probe |
| E3 throwing `reportError` | **Resolved** | Second update arrives; test added |
| F3 narrative too strong | **Reopened in new words** | "covers every cause" (B4) |

## Do the new tests fail without the fix?

Yes, but the whole-file result misleads. I ran the new `components.test.ts` on the ca0b83b source.

- **Whole file:** 11 tests fail per engine. The "own error reporting fails" test wedges the old scheduler, so the tests after it fail with it.
- **Loop tests alone:** all 8 fail in each engine.
- **Loop tests with the old message wording substituted:** 6 of 8 fail on behaviour. "an effect" and "effects that create effects" pass, so those two fail only because the message changed.

## Model and records

- **`verification/review-3.md`** is my report apart from path placeholders (compared line by line, 86 of 86 lines). Its activity record is fair: one material and five minor findings, outcome quoted correctly.
- **Citations:** I checked the changed ones by first and last line and they point at the right code. `evidence check` reports intact. 408 citations cover 159 elements.
- **Bindings:** only the revision and model hash changed.
- **Test evidence:** `junit.xml` has 171 cases with no failure or skip. ConsistentUpdates traces to it, subject to F4.
- **Conformance:** INCOMPLETE at 925bc28, no contradictions, 0 of 59 established. That is stated honestly.
- **Independent review is not established for this revision.** `recover status` says the record names e69cc4d while the recovery is of 925bc28, and that acceptance will be refused without one unless it is waived with a reason.
- **CI:** the three most recent runs listed do not include 925bc28. The newest is e69cc4d, which succeeded.

**Project checks, run by me in a fresh clone:** all passed. Install, build, type-check, 26 documentation examples, 303 unit and browser tests, 84 end-to-end tests, core 8,417 and toolkit 13,757 bytes. These match the recorded figures.

## Rubric, whole session

| Check | Result | Basis |
|---|---|---|
| 0 Assessment current | Pass | This round |
| 1 Claims trace to run evidence | Pass with F4 | This round; other suites from rounds 1-3, whose tests did not change |
| 2 Nothing invented | Pass | Rounds 1-3; only the changed elements reviewed now |
| 3 Source unchanged outside the recovery folder | Pass | This round, no difference from HEAD |
| 4 Gaps present | **Fail** | B4 and E4 unrecorded, narrative too strong |
| 5 Citations establish claims | **Fail for `EffectCyclesAreBounded` and `FailuresStayLocal`** | A4, B4, D4; the rest from rounds 1-3 |
| 6 Activity records match | Pass | This round |
| 7 Technologies used | Pass | Round 1; bindings otherwise unchanged |
| 8 Contradictions recorded | **Fail** | A4 and B4 contradict AC06, the rules and the guide |
| 9 Intent not moved | Pass | AC06 and the other criteria keep their wording |

I rely on the earlier rounds because, since e69cc4d, only the reactive, view, bind, template, resource and store sources and their tests and documents changed, and each change was reviewed in its round.

## What would settle it

- **A4:** a stopped reaction must be reachable by the next change, including through computed values. A bystander test with a child and a computed value would show it.
- **D4:** the same applies to effects that never had a first run.
- **B4:** either a limit on the total work of one update, or a recorded gap and narrower wording.
- **C4 and E4:** state them in the rule and the guide, or change the behaviour.

## Coverage

- **Not covered in any round:** the benchmark, Node.js 22, released Safari, real devices, screen readers, G-013, and a full reading of the conformance assessment.
- **Not covered this round:** I did not reread unchanged model elements. A throwing `console.error` was not probed.
- **Limits of the probes:** they print results rather than assert them, and all loops had my own caps, so "would hang" is inferred from the growth and the timer result.

I changed nothing in the clones or in `<repository>`, and recorded nothing. Both clones still show 14 changed entries. My probes are in `<review copy>\axiom4\packages\axiomjs\test\browser\`, in `probes4`, `probes6` (A4) and `probesold`. In `probesold`, ignore the setup and cleanup cases in `loops.test.ts`, which are set up wrongly; `w.test.ts` replaces them.
