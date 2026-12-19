# Recover architecture: technology bindings, and the conformance of what was recovered

Part of the `recover-architecture` skill ([index](../SKILL.md)), §6. Read it
after the model compiles and its evidence checks, and before any independent
review. Doctrine: `continuum://guides/architecture-recovery` §2.3a and §5.0.

## 1. Technology bindings

The model names no technology. What the code uses is recorded beside it, as
ADL binding documents, and **no development package is needed**.

1. **Declare the Environment the evidence shows**: the repository's own start
   script, compose file, deployment descriptor or pipeline. None shown: record
   a gap and bind nothing. Never invent one to hold a binding.
2. `continuum package realize continuum/recovery --environment <Name>
   --scaffold-bindings` writes the pinned documents, with one Binding per owned
   element, its id and target filled in. **Delete each one you have no evidence
   for**, name the technology of the rest, and write the vocabulary claims
   (`continuum-authoring` `artifacts.md`, *Bindings and claims*). Claim only what
   the technology establishes.
3. `continuum recover compile`, then `continuum recover evidence init`: each
   Binding is scaffolded under its own id. Cite **the use**: the import and the
   call, the connection that is opened, the query that is run.
4. After a model edit: `continuum package bind refresh continuum/recovery`.

| What you find | What you record |
|---|---|
| the code opens it, imports it and calls it, runs on it | a Binding, cited there |
| a dependency is declared and nothing uses it | no Binding. A citation of a manifest or lockfile alone is refused |
| configuration names one product and the code uses another | the Binding for what the code uses, and a gap citing both |
| an address or a secret is configured, the product is not named | no Binding: a gap |
| two products, each used on a different path | bind neither until the paths are told apart; a gap until then |
| an external system | no Binding, ever: its technology is its owner's |

**Partial is a valid outcome.** An element with no Binding is listed and blocks
nothing. An invalid, stale or uncited Binding blocks the export: correct it or
remove it. Never bind to reach "complete". A Binding says what the code uses. It
does not say what is deployed, and a claim in the vocabulary is a capability of
the technology, not proof that the code relies on it.

## 2. Gaps that bear on a requirement

Three things, never one standing for another. Say which in the gap's `nature`:

| `nature` | It means | It needs |
|---|---|---|
| `contradiction` | the code is **shown** to do otherwise | `elements`, and `evidence` citing what shows it; state `unknown` or `deferred`, never `needs-evidence` |
| `insufficient-evidence` | nothing established it | `elements` |
| `unresolved-question` | somebody has to rule on it | `elements` |

`elements` are ids or whole qualified names (`::Shop.Orders.Pay`). Add
`"undermines": true` only where the gap takes away the evidence a requirement
rests on, such as a test that does not check what it is named for.

A requirement with an open contradiction gets no level, whatever test passes.
Deferring the gap, or the owner accepting its risk, does not change that. **A
passing test does not settle a requirement the code breaks**: record the
contradiction, and give the requirement no `satisfies` or `verifies` edge. The
test stays in the model, described by what it really checks.

A statement of the repository's own documents that the code breaks, and that
you did not model as a requirement, is the same finding: record it as a
`contradiction` about the element concerned, or say in the gap why it states no
commitment.

A whole entry of `gaps/gaps.json`:

```json
{ "id": "G-001", "state": "unknown", "nature": "contradiction",
  "gap": "The README allows three books at once and the code lends a fourth.",
  "detail": "src/loans.js compares with > where the stated limit needs >=.",
  "elements": ["::Shelf.Library.Lending.AtMostThreeBooks"],
  "evidence": ["README.md:7", "src/loans.js:8"] }
```

## 3. Assess the candidate

```bash
continuum conformance check continuum/recovery --worktree
```

The ordinary conformance check, over the recovered candidate. It records its
result in the session, where `status`, `export`, `verify` and `accept` show it.
First cite, **on each requirement and each business rule itself**, the test
that checks it: a citation on the Test element alone counts for neither. Then pin them
(`continuum conformance pin --package continuum/recovery`). Do this before the
first run, by what each test checks and not by what the result would be. The
scenarios and claim specifications are the ones the repository was delivered
with under `continuum/`, if any.

- **It gates nothing.** A contradicted, incomplete or missing assessment blocks
  neither export nor acceptance. Report it every time, and say when none ran.
- **Say what it is.** Conformance of the code to a candidate nobody accepted. It
  is not conformance to an accepted architecture, and it says nothing of any
  original intent. Give the status with its levels: CONFORMS at L1 says each
  requirement has linked passing evidence, not that its behaviour was verified.
- **Any later edit makes it stale** (the model, its evidence, bindings or gaps,
  or another commit). Run it again **before** the independent review: the
  reviewer reads the assessment of what is being reviewed.
- **Never change the model, a gap or a citation to improve the result.**
- **An export is never assessed.** Assess the session, then export.

## 4. Greenfield and brownfield

One workflow. State the context once: `continuum recover init --context
greenfield|brownfield`.

**Greenfield**: you recover what a build delivered, and **CONFORMS is the
expected outcome**. For each violation:

1. Compare with the original intent (the goal, the accepted model, the agreed
   documents). **The intent does not move to fit the code.**
2. Correct the implementation, where that is yours to do. Where it needs a
   decision, leave the gap open, ask, and report the outcome as **not achieved**.
3. Commit the correction, then recover that commit: `continuum recover export`,
   `continuum recover init --force --from <that export> --context greenfield`.
   The ids carry. Compile, cite, pin and assess again.

INCOMPLETE is missing evidence, not a violation: say what is missing. Never
write a scenario or a claim only to raise the status.

**Brownfield**: no outcome is expected. **Do not change the application.** Every
violation found is recorded and reported as it is.
