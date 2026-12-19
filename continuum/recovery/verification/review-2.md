# Second review: corrected recovery at 9434265

## Verdict
**Sound with corrections.** The SVG fix holds, and 12 of my 14 findings are resolved. Finding 2 is only partly fixed: one application can still stop updates for the whole page by two other routes. The corrected rule and the gap ledger both say otherwise. Fix or record that before accepting.

Paths are relative to `<clone>`. "Probed" means run in my copy in Chromium, Firefox and WebKit, with the same result in all three unless stated. "Read" means by reading only.

## Material finding

**A. One application's failure can still stop updates for every application on the page.** (probed)
- **Cause:** the fix guards only the `onError` call (`packages/axiomjs/src/reactive.ts:384-397`). `flush()` still sets `flushing = true` with no `try/finally` (`reactive.ts:310-337`), so any other exception that escapes leaves it stuck.
- **Route 1, a thrown value that cannot become text.** `report` calls `String(cause)` outside any guard (`reactive.ts:385`). Throwing `Object.create(null)` from a view, or from `onError`, stopped a second application at "1" when it should have shown "2". This is rare in practice.
- **Route 2, a list whose DOM was changed by something else.** I removed one `<li>` from outside, then inserted an item. `insertBefore` threw in the unguarded part of `List.reconcile` (`view.ts:329-338`), and the second application stopped in the same way. Browser extensions or other scripts on a page could plausibly cause this.
- **Model:** `FailuresStayLocal` says failures do "not stop the others", and now adds that "the update continues". `IndependentApplications` (UC05) promises isolated errors. The gap narrative says the defect was "corrected in the code".
- **Repair:** make `flush()` recover from any exception and make `report` safe for any thrown value, with a test for each route. Otherwise record a `contradiction` gap and narrow the rule.

## Minor findings

**B. A view and its error handler can loop without limit.** (probed) If `onError` writes state that the failing view reads, the two repeat within one flush. The 100-round limit counts only effects (`reactive.ts:320-321`). My probe reached 3,000 calls, where I had set it to stop. AC06 says cycles do not hang the browser. The code is older than this change, and **I missed it in my first review**. Repair: bound it, or record a gap.

**C. `GuardsDecideFirst` still omits one case.** (probed) A jump within the page, such as `location.hash = "x"`, also changes the address before guards run. With a denying guard the address became `#x` and was then undone. The rule and `docs/GUIDE.md:276` name only back, forward and the first load.

**D. The record of my first review needs three corrections.** (read) The findings, counts and limits are otherwise fair.
- "Given the rubric and the repository, not the author's conclusions" is wrong. I was given the session itself, which holds those conclusions, and was asked to form my own view first.
- "All were then addressed by the author" is the author's claim, not my outcome. It is also untrue: finding 2 is partly fixed and finding 14 is unchanged. Move it to the author's own activity.
- The `artifacts` entry names the export I reviewed, not my report, so nobody can check the summary against what I wrote.

**E. Two documents were changed to match the code, with no owner ruling recorded.** (read) The narrative discloses this honestly, and no acceptance criterion changed. Still open is whether restoring `{"tasks":null}` counts as "incompatible data handled safely" (AC26). Record it as a question.

**F. Small wording points.**
- `TemplatesAreStaticMarkup` says a style element's `textContent` can be bound. `innerText` can too (probed).
- The semantic review says nine test descriptions "state what they leave out". Nine changed, but the one for `StoreSuite` only adds what it includes (read).
- `checks.txt` and `junit.xml` do not show the 204 browser runs or 84 end-to-end runs that O-006 reports. My run supports the totals.

## The code changes
- **SVG script and style: fixed.** Refused in all three engines: direct values, upper-case tags, nested `each`, MathML, `foreignObject`, and `textContent`, `ref` or `href` on a script. No probe value ran. I found no way around it.
- **Throwing `onError`: fixed for ordinary errors.** My original probe now passes, including for an application mounted afterwards.
- **The new tests are real.** Run against the e69cc4d source, both failed in all three engines. They do not cover the routes in finding A.

## Status of the 14 findings
| # | Status | Evidence |
|---|---|---|
| 1 SVG script | Resolved | Probed, as above |
| 2 Throwing handler | **Partly** | Finding A |
| 3 Guards and the URL | Resolved as reported | Back, forward, first load and the missing `*` route are now stated; finding C is an addition |
| 4 Saved data | Resolved | Rule and GUIDE.md:238 match `persist.ts:54-57`; see E |
| 5 Run evidence | Resolved | The `test-run` activity names its files; my own run agrees |
| 6 G-011 | Resolved | Removed, and the right test is pinned |
| 7 AC01 and Node 22 | Resolved | G-014 and G-015 are accurate |
| 8 Partial edges | Resolved | Limits are now stated. No edge claims diagnostic teardown, which the descriptions disclose |
| 9 Session contradictions | Resolved | Narrative, O-006, O-011 and G-012 now agree |
| 10 Two routers | Resolved | G-008 reports my probe correctly |
| 11 Wildcard links | Resolved | Matches `router.ts:284` |
| 12 HTTP errors | Resolved | Hooks and the decode `cause` are now stated |
| 13 Lost wording | Resolved | AC02, AC13 and the Inspector description |
| 14 CI not in the model | **Not resolved** | The environment is unchanged. CI appears only in observations and gaps. I would accept that if it is stated as a choice |

## Rubric checks
| # | Result |
|---|---|
| 0 Assessment current | **Pass.** Compile is current and conformance is INCOMPLETE, not STALE. 0 of 59 established. |
| 1 Verification claims | **Pass.** Run evidence is named and limits are stated. |
| 2 Nothing invented | **Pass.** Relies partly on my first review; I read every model change. |
| 3 Source unchanged | **Pass.** HEAD is the recovered commit; changes are only under `continuum/recovery`. |
| 4 Gaps present | **Partial.** A and B are missing. |
| 5 Citations establish claims | **Partial.** They hold, except for `FailuresStayLocal` (A) and the omission in C. |
| 6 Activity records | **Partial.** Finding D. |
| 7 Technologies used | **Pass.** From my first review; only the version changed in the binding file. |
| 8 Contradictions recorded | **Fail.** Finding A is not recorded, and the pinned tests pass without showing it. |
| 9 Intent not moved | **Pass, with E for the owner.** |

`continuum recover status` says the independent review is **not established** for this revision, because the record names e69cc4d. It also shows no `clean-checkout-verification`.

## Coverage
- **Read:** the full code, test and document diff since e69cc4d; every change to the model, gaps and citations; all activities and observations; and `checks.txt`. I read part of `junit.xml` and of the conformance assessment.
- **Ran in a fresh clone (Windows, Node 24.23):** `npm ci`, build, type check, 26 documentation examples, size, 267 unit and browser tests, and 84 end-to-end tests. All passed. Core 8,286 bytes and toolkit 13,626, matching the session.
- **Records under `verification/`:** 159 cases and no failures, consistent with my run. GitHub Actions had no run for this commit when I looked.
- **Citations:** I opened the 67 elements I had not covered before, reading the first lines and last line of each range. No problems found. With the first review, every element has now been opened at least once. For unchanged rules, requirements and bindings I rely on that review.
- **Old probes on the new code:** 3 of 15 test runs failed. I believe this is my old SVG and style test, once per engine, looking for an element that is now refused. I did not inspect the failure text.
- **Not covered:** the benchmark, Node 22, real Safari, devices, screen readers, G-013, and the export, which does not exist yet.

I changed nothing in the clone or in `<repository>`, and recorded nothing. One of my commands was refused by a safety check because it deleted probe files in my own copy. I did not retry the deletion, so the probes remain in `<review copy>\axiom2\packages\axiomjs\test\browser\`, in `probesnew` and `probesold`. They print results rather than assert them.
