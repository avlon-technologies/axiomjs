# Continuum: the package lifecycle in plain words

Part of the `continuum` skill ([index](../SKILL.md)), §1a. Loaded when a user
asks for a package act in plain words and you need the command it maps to.

A user need not know the package format. Each phrase below is one
deterministic command; you run it, relay its verdict, and never assemble,
copy or verify a package by hand. The format, the layout and what each
command does in detail: `continuum://guides/development-package`.

Section references (§1b) are to the `continuum` skill's own sections.

| The user says | You do |
|---|---|
| create a development package for this architecture | the `development-package` skill: author into `model/` and `acceptance/scenarios/`, then `continuum package build <dir>` |
| verify it / is it current | `continuum package check <dir>` |
| run its scenarios / does the implementation conform | `continuum package run <dir>` — build never executes; run does |
| accept the initial state | hand the person `continuum package accept <dir> --as <them> --verified-against HEAD`, then `ledger record`: both are their acts, never yours (§1b) |
| export it / hand it over / send it to the implementer | `continuum package export <dir> --out <dir>` — the inventory only, with the same digests |
| add an environment / bind it for production | `continuum package realize <dir> --environment <Name>`, then bind what it lists — on a package with no checkpoint; on an adopted one it is a transition (`reconcile-architecture`) |
| the model changed and the bindings are stale | `continuum package bind refresh <dir>` on a package with no checkpoint; on an adopted one, `reconcile-architecture` (a binding transition) — both rewrite in place. (`package repair` is the toolchain's, not a client verb) |
| implement this change / the next package | coding needs no transition (`implement-against-architecture`; the proposal is `change-architecture` §6). To **adopt** it: `change-architecture` §7, then **§1b** — never a remembered sequence of `icp` commands |
| what shape is the package / where does X go | `continuum://guides/development-package` §2 |
| change or correct an accepted model that has no package (what `recover accept` leaves) | a semantic-only transition on the accepted checkpoint: `change-architecture` §7 with `--semantic changed` alone, then **§1b**. Never edit `continuum/model/` in place, and never `ledger record --lineage-break` for a correction (`continuum://guides/architecture-recovery` §7.3) |
| keep the citations current | edit `continuum/evidence.json`, then `continuum evidence refresh`, then `continuum evidence check`; a built package is not needed |

**A person's acts are run by that person, in their own interactive terminal**:
`icp approve`, `icp accept`, `icp adopt`, `package accept`, `recover accept
--apply`, `ledger record`, `gap record`. Hand over the one exact command.
Several are refused where no terminal is attached, and a command relayed
through your session (Claude Code's `!` prefix) does not attach one.
