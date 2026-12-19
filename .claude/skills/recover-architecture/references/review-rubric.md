# Recover architecture: the independent review rubric

Part of the `recover-architecture` skill ([index](../SKILL.md)), §7. Loaded by
whoever reviews a recovery they did **not** author, before it is accepted. The
author never applies this to their own work and calls it independent.

You are given the session (or its export) and the repository. Read the source at
the commit `recovery.json` names, and before the recovery's own gaps and
conclusions, so that your view is yours. Report findings; change nothing in the
recovery. Whoever asked for the review records it, as you hand it back.

## What to check

0. **The assessment is of what you are reading.** `continuum recover status`
   shows the candidate's conformance, and begins it with STALE or NOT ASSESSED
   where it does not describe what is here. Then say so first, and treat every
   statement about conformance as unestablished.
1. **Claims of verification rest on a run.** Find every place the recovery
   says a requirement is verified: a `verifies` edge in the model, and the
   words "verified", "tested", "passes", "confirmed" or "covered" in the
   report, the descriptions, the observations and the gap ledger. Each one
   must trace to **run evidence**: the output of a command executed at this
   commit, named in an activity's `artifacts`. **Flag every claim that does
   not**, in these words: *claims verification; no run evidence*. A test file
   that exists is not a run. A build that compiles is not a run. A citation
   that resolves is not a run.
   **A `verifies` edge claims its whole target.** Where the run exercises
   only part of what a service, interface or other broad element does, the
   edge overstates. The repair to propose: the test `verifies` the
   requirements its steps actually demonstrate, its `desc` says what it does
   not exercise, and the compiler then reports each undemonstrated
   requirement itself (`adl/architectural/unrealized-intent`, required:
   `verifies`). **Never propose a new requirement only to obtain a narrower
   edge**: a requirement states a product outcome or constraint some source
   names. Where none exists, the element-level edge stays, and its limit is
   stated in the test's `desc` and in your findings.
2. **Nothing was invented.** No owner, environment, technology or goal is
   declared that no source names. An owner the repository does not state is a
   gap, not an `owns` edge.
3. **No source file changed.** Between the recovered commit and the session's
   commit, nothing differs outside the recovery's own folder.
4. **The gaps are there.** Each requirement with no observed test, each
   platform or build nobody exercised, and each missing owner is a gap in the
   ledger, in one of the six states. An empty ledger's `narrative` is
   believable for this repository.
5. **The citations establish what they are attached to.** Sample them: read
   the cited lines and the element's description together. A citation that
   resolves and does not support the description is a finding.
6. **The activity records match what exists.** Each record's artifacts are
   present and say what the record says. A record of an activity the session
   shows no trace of is a finding.

7. **Each technology is used, not only declared.** For each Binding, read the
   cited lines: they open, import and call, or run on the named technology. Look
   for the counter-evidence too: a configuration naming another product. A
   dependency nobody imports supports nothing. A Binding made to fill a blank is
   a finding; an element honestly left unbound is not.
8. **Known contradictions are recorded as contradictions.** For each
   requirement, compare its wording with the code and with the test that
   supports it. A test that passes without checking the requirement is a
   finding. A requirement the code breaks needs a gap of nature `contradiction`:
   one recorded as a doubt, or not at all, is a finding. The same holds for a
   statement in the repository's documents that the code breaks and no
   requirement was made of.
9. **The intent was not moved.** Where a document states the intent, the
   requirement says what the document says, not what the code happens to do.

## What to hand back

Every finding with where it is and what you read. "No findings" lists what
was checked and what was not. Then your review is recorded in
`activities.json` as `independent-review`, with **your** identity as
`actor.id`, the commit, what you read as `artifacts`, the findings as
`outcome`, and what you did not check as `limits`. A review that found
problems is still a review that took place: it is recorded either way, and
the recovery is repaired or the findings become gaps.

The record shows that a second actor says they reviewed the recovery. It does
not show the review was adequate, and nobody may cite it as verification.
