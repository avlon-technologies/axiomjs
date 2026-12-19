# Recover architecture: after recovery — acceptance is a separate transition

Part of the `recover-architecture` skill ([index](../SKILL.md)), §10. Loaded
only when the user has said yes to accepting a completed recovery into
`continuum/model/`, before running any accept command.

**Optional, and the user's decision.** Offer it once — *the recovery is
complete; accepting it into `continuum/model/` is a separate decision the
recovery does not need* — and take no for an answer. On a yes, the command is
`continuum recover accept <export dir>` (it takes an export: a repository
accepting its own recovery exports for a consumer that exists).

**What a yes means.** Accepting is the decision to **rely on** the model: the
guard judges the repository against it, and it changes only through
transitions from then on. It is not a statement that the model is complete or
correct. Say this when you offer it.

**Once the owner has agreed, export** (`continuum recover export`, then
`continuum recover verify <that directory>`) and accept that export.

**The conformance of the code, before the decision.** The draft shows the
technology bindings and the candidate's assessment: contradicted, incomplete,
conforming, stale or never run. **Put it in front of the owner** with the open
contradictions and the levels, and say that accepting does not make the code
conform. None of it blocks acceptance, and none of it is a reason to change the
model. If it is stale or absent, offer to run it first.

**The review.** Acceptance is refused when the export records no independent
review (`lifecycle-and-completion.md`, the activities). Report the refusal.
The two ways forward are the owner's: have the recovery reviewed against
`review-rubric.md`, record it and export again; or accept without one by
stating why (`--waive-independent-review "…"`). **Never write the waiver's
reason, and never record a review that did not take place.** The gate reads
that a review occurred, not how it came out: when a recorded review found
problems, quote its outcome to the owner and never describe it as endorsing
the model. Accepting against it is theirs to decide.

**The gaps afterwards.** `--apply` seeds a record for each gap left open,
under `continuum/gaps/`. A decision about one (`continuum gap record`) is a
person's act, never yours: a passing test or a fix you made changes no gap's
status. Report what you found and hand them the command.

## The two cases

- **No accepted model yet** — add `--initialize`: the one case where recovered
  bytes land directly. `--apply` installs them at `model/` and records the
  first checkpoint, whose `origin` names the export. That is a decision. At a
  terminal it is the person's own act: run it without `--apply` to produce the
  draft they review, then hand them the exact command. With nobody at a terminal
  (an agent session, Claude Code's `!` prefix included) the Host permits it only
  under granted authority: the identity it authenticated must hold a grant for
  `accept` in the decision space the repository pins (`continuum decision`), and
  the acceptance record names that grant. So **you run `--apply` only when the
  person explicitly authorized this acceptance and such a grant exists** — pass
  the draft's digest as `--proposal <digest>` so what is installed is what was
  read. A repository that pins no space cannot be applied unattended: never
  fabricate a terminal, and never set up a grant for yourself (granting is the
  owner's `govern` act). **Do not author
  `continuum/model/` by hand** — that discards the recovery's element
  identities and provenance. Acceptance does not author
  `development-package.json` or `GOAL.md` (intent, not testimony), and installs the bindings the recovery recorded;
  `development-package` finishes the package once an environment exists. The
  accepted model is maintained without either (below).
  `--apply` also seeds `continuum/evidence.json` from the export's citations,
  with nothing anchored or verified; one that already exists is kept as it is,
  and the export's own evidence file is never changed.
- **A model is already accepted** — the same command without `--initialize`
  derives a change against it and writes a **draft transition**. From there
  `continuum icp ready <transition>` names each act and who performs it
  (`continuum` skill §1b): approval (`icp approve --as <principal>`) is the
  person's act, never yours; `icp materialize --analysis` shows the result for
  inspection before it.

## A freshly installed repository

`continuum install` leaves a starting state (a placeholder model and its
manifest, no ledger). It is **not** an accepted model: use `--initialize`. Acceptance
replaces the starting state only while it is untouched, and reports each
condition by name. Two things follow for you:

- **Author the recovery root with the starting identity.** Before authoring,
  read the id of the root system in `continuum/model/` (the value after `#`);
  the recovered root system keeps it. A different id is refused at acceptance
  (`continuum recover verify` reports it first). Never edit the starting
  model to match the recovery instead.
- **A refused `--initialize` is the answer, not an obstacle.** Report the
  conditions it names. Never delete a ledger, a history entry, a pending
  transition or the workflow record, never rewrite the model, and never retry without
  `--initialize` to get past it: each of those destroys or fabricates the
  record of how the architecture was accepted.

## A model installed without acceptance

When the guard reports `lifecycle/guard/origin-unrecorded`, the current model
has no recorded acceptance behind it. A matching export shows the bytes are
the same; it does not show anyone accepted them. Report the finding. The
repair is the person's: `continuum ledger record --lineage-break --statement
"…"`, run by them at a terminal, which records that the acceptance record is
missing and that governance applies from that point. Never run it, never
draft a statement that says an acceptance took place, and never reconstruct a
checkpoint by hand.

## The refusals

**Read the refusals rather than working around them.** An `unknown` gap blocks
acceptance until a human disposes of it (`--gap <id>=recovered|accepted|defer:<why>`)
— never dispose on the user's behalf. A dirty tree is refused unless
`--allow-dirty`. **Do not argue from tooling**: a guard or CI gate that demands
`continuum/model/` presumes an acceptance this repository has not made; a
recovery-only repository failing it is a misconfiguration of the check, and
the acceptance decision stays untouched by it.

## Once a model is accepted

**The model changes only through transitions, and needs no package for it.**
A correction found by a later review, like any other change, is a
semantic-only transition on the accepted checkpoint (`change-architecture`
§7): `continuum icp init … --base continuum --semantic changed`
(`--bindings changed` where a technology changes), then the
readiness loop. Never edit `continuum/model/` in place, and never reach for
`ledger record --lineage-break` to record a correction: that statement says
the acceptance record is missing, which is false here. If the live model was
already edited, restore it from `continuum/history/<NNNN>/` and carry the
edit as the transition's change.

**The citations are maintained in `continuum/evidence.json`**, never in the
export: edit the citations there as the code moves, `continuum evidence
refresh` anchors them, `continuum evidence check` judges them. `verified`
there means the cited lines are unchanged, not that behaviour was tested.

Once a model **is** accepted, offer **the CI gate** — `continuum ci setup` writes the workflow when it is
absent and says which settings are still missing (`--dry-run` first) — and **closing the discovery
loop**: a note in the target's `CLAUDE.md` naming the `continuum` MCP server
and the `understand-architecture`, `change-architecture` and
`recover-architecture` skills, so later sessions read the model instead of
re-deriving it from code.
