# Recover architecture: the lifecycle commands, completion, and the report

Part of the `recover-architecture` skill ([index](../SKILL.md)), §0, §7 and
§9. Loaded when you need what each `continuum recover` command does, and
before declaring a recovery complete or writing its final report.

## The doctrine and the delegations

`continuum://guides/architecture-recovery` is read at the start of every
recovery — the doctrine (evidence laws, inspection prompts, gap taxonomy, what
each check proves, the report shape); the skill itself is the sequencing and
the judgment calls. Its §8a carries the Continuum-workspace
export and handoff (the skill's §8): the procedure, the refusals, the
provenance precision rule and the import-is-not-reconciliation boundary.

## The lifecycle commands (§0)

```bash
continuum recover init | resume      # a session, with provenance
#   YOU author continuum/recovery/model/, gaps/gaps.json, observations.json
continuum recover compile            # the authoritative compile; persists a proof
continuum recover evidence init      # the sidecar, scaffolded from the model's ids
continuum recover evidence check     # do the citations still hold?
continuum package realize continuum/recovery --environment <Name>   # empty binding documents, pinned
continuum package bind refresh continuum/recovery                   # the pins, after a model edit
continuum conformance check continuum/recovery --worktree           # the code against this candidate
continuum recover status             # where the session is; what is still missing
continuum recover inspect            # what the recovered model declares
continuum recover export             # §8 only: immutable, every file hashed
continuum recover verify <export>    # §8 only: recompiled from the export alone
```

Every command takes `--json`. **`status` says what to fix next — read it.**
`continuum recover --help` owns the
mechanics. **The session is `continuum/recovery/`, never `continuum/model/`** —
a recovery never writes the latter, even to satisfy a tool that expects it.

## Recovery completion — the end of the skill (§7)

A recovery is **complete** when the session holds a current authoritative
compile, a citation sidecar whose entries resolve, a gap ledger, and the
observations. **`recover status` is the arbiter.** That is success and the
whole deliverable: a recovered repository is not incomplete, not pending, not
waiting on anything, and the absence of `continuum/model/` is the *correct*
state for a repository that has not accepted an architecture. **Commit the
session** (the lineage carrier) on the owner's say-so. **Do not export on
your own initiative** — an export belongs to §8, or follows the owner's
agreement to accept or request for one (below). A
complete *session* is never a claim that the recovered architecture is
complete or correct.

**Both admissions are made.** `gaps/gaps.json` and `observations.json` must
exist, and one with no entry must say why in its `narrative`: status refuses
export otherwise. Never write a narrative to get past the refusal; write what
is true, and if you did not look, look.

### The activities, recorded

Record each activity **you performed** in `continuum/recovery/activities.json`
(shape: guide §4.1), when you perform it:

| `activity` | What it is in this skill |
|---|---|
| `semantic-review` | the semantic fidelity gate (§6) |
| `code-comparison` | the bidirectional comparison (§6) |
| `clean-checkout-verification` | the re-run below |
| `candidate-conformance` | who ran the assessment, and what was corrected because of it (listed, not one of the four) |
| `independent-review` | a review by somebody who did not author the model, against `review-rubric.md` |

- `actor.id` is who performed it: you, named as what you are. Never the
  owner's name for work the owner did not do.
- `limits` says what the activity did not cover. "none known" is an answer;
  leaving it out is refused.
- **Record before you export.** An export carries the activities recorded when
  it is made, and acceptance reads the independent review from the export. So
  the order is: assessment, review, repairs, assessment again where something
  changed, records, commit, clean-checkout re-run (status and evidence check),
  its record, commit, export, `recover verify <export>`. That last result goes in
  your report, not in the session. A review recorded
  after an export needs the export made again: `recover export --force`, and only
  while nobody has accepted or imported it.
- **Never record an activity to make status look complete.** A record is your
  statement that it happened. Status lists the rest as *not recorded*, and the
  report says so.
- **Your own second pass is not an independent review.** That record names an
  actor other than the author: a person, or a separately briefed reviewer who
  did not write the model and was given the rubric, not your conclusions. If
  none took place, leave it unrecorded. Acceptance will then ask the owner for
  a waiver with a reason, and the reason is theirs to write.

### The clean-checkout re-run

Part of completion, once the session is committed: the checks run again where
nothing but the commit exists.

```bash
git worktree add <a new temporary directory> <the commit holding the session>
#   in that directory:
continuum recover status
continuum recover evidence check
continuum recover verify <export>    # only where an export already exists
git worktree remove <that directory>
```

Record it as `clean-checkout-verification` with each result as the tool
reported it. A difference from the working-tree result is a finding: the
session depended on something the commit does not hold. Where the owner has
not asked for the session to be committed, the re-run was not performed: do
not record it, and say so in the report.

### Export, once the owner has agreed to accept

Outside §8, export when the owner has said yes to accepting the recovery
(§10), or has asked for an export: acceptance takes a verified export. Until
then there is nothing to export for.

**Where §8 applies, completion is the verified export, not the session.**
`recover status` is satisfied at `lifecycle exportable`, which is one step
short. Completion there requires all three, read from the tools:

1. `continuum recover status` reports `lifecycle exported`;
2. the same status names an `active` export directory (`active none` means
   no export exists);
3. `continuum recover verify <that directory>` passes. The directory is
   mandatory: the bare form checks the live session and passes with nothing
   on disk.

An unreachable import destination blocks only the import. Export and verify
locally, and report the import as not performed, with the reason.

## Deliver, and be decisive (§9)

Finish with the guide's §8 report: **Recovery · Architecture recovered ·
Technology · Key evidence · Conformance of the candidate · Findings · Gaps ·
Activities**, and in a §8 repository
**Verification · Import · Boundary**. **Activities** lists each of the four
as recorded or not recorded, with its actor and limits, exactly as
`recover status` shows them; none is left out. Say "performed" only of what
you performed yourself. Never write "verified", "tested" or "passes"
about a requirement unless a run you can name produced that result at this
commit: a test that exists is not a test that ran, and a compile is not a run. State findings rather than fixing them, give every result **as the
tool reported it**, and report the observable surface and the evidence
coverage, never an element count alone. **Report completion as completion.**
Scope, stated: **one commit** — a recovery says nothing about history or
runtime; **one package** per repository; **technology only where its use is
cited; no presentation**. **Conformance** quotes the assessment as `recover
status` shows it: its status, its levels, each contradiction, and whether it is
current, stale or was never run. For a greenfield delivery say whether the
expected outcome was achieved.

Run the deterministic steps yourself and carry the recovery to completion —
and, under §8, through export, verify and import — unless a **concrete
blocking failure** stops you. Do not stop at a plan, and do not hand the user
commands you could have run. Do not fabricate architecture, evidence or a
verdict · do not pass over a warning · do not start reconciliation · **do not
perform acceptance, and do not report a complete recovery as anything less
than complete.**
