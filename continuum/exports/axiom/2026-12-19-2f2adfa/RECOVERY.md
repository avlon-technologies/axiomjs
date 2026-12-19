# Recovery identity — axiom

> This file records WHAT WAS RECOVERED, FROM WHAT, and WITH WHAT.
> It is recovery metadata, not architecture. The architecture is the ADL
> documents under `model/` and the manifest that names them.

## Snapshot

| Field | Value |
|---|---|
| Repository | `axiom` |
| Repository identity | `github.com/avlon-technologies/axiomjs` |
| Origin | `git@github.com:avlon-technologies/axiomjs.git` |
| Git commit (full SHA) | `2f2adfa514f11b16028da46208014f90770e83cd` |
| Short SHA | `2f2adfa` |
| Branch | `fix-svg-url-and-denied-back` |
| **Working tree dirty** | **YES — recorded, not silently recovered** |
| Recovery timestamp | 2026-12-19 (date precision) |

### Dirty-tree detail

2 untracked (continuum/exports/; continuum/recovery/)

Consequence for the reader: **checking out the recorded commit will not necessarily reproduce
this recovery.** The export is lawful and its bytes are hashed; its provenance is weaker, and it
cannot reach the `reproducible` verification state.

## Language pins

| Field | Value |
|---|---|
| note | `the pins the recovered model declares are read from its manifest once one is authored` |

## Model

| Field | Value |
|---|---|
| Manifest | `model/axiom.adl-manifest.json` |
| Documents named | 1 |
| Package | `axiom` v`2f2adfa514f11b16028da46208014f90770e83cd` |
| Elements | 159 |
| Relationship edges | 200 |
| Identity baseline | `continuum/exports/axiom/2026-12-19-3527499` (159 prior ids) |

### Compilation / attestation state

```
ledger        78 passed, 0 failed, 0 not-evaluated
errors        0
warnings      9  adl/architectural/unrealized-intent
eligible      true
attestation   sha256:c6839e7d7386606fd4af257bb649730004bc400a13527d579a1342fb9787d91d
change-state  sha256:1f404a4059b3427f3bf2e11d99779d678a644c6c5f7f4d3365d85a93d4b75e30
exit code     0
```

A clean compile says the recovered model is **lawful**. It does not say the recovery is complete:
`GAPS.md` says what this recovery could not establish.

### Evidence coverage

| Field | Value |
|---|---|
| Elements declared in the sidecar | 168 |
| Citation entries | 395 |
| Distinct cited paths | 65 |
| Anchored | **no** — every citation is at best `derived` |
| `status` awarded | `derived` — `verified` is a verifier's to award, never an author's |

Citation checking is **mechanical**: the path exists and the line range is inside the file. That is
all it claims. A file existing at a line number is not evidence that the architectural
interpretation attached to it is right.

## Technology bindings

What the repository was found to realize each element with. An element with none is one this recovery
established no technology for. A binding is never a statement that something is deployed.

### ::Axiom.LocalDevelopment — partial

| Element | Technology | Binding |
|---|---|---|
| `::Axiom.AdminDashboardSite` | `vite-static-site` | `dc7f7acb-0093-47f8-9247-dee882899bcb` |
| `::Axiom.AxiomjsPackage` | `es-module-package` | `e283be4d-67cf-4e6f-84e4-801bb3c9457d` |
| `::Axiom.CounterSite` | `vite-static-site` | `fe8e51d8-5b4d-4ed0-a762-1dc5500e85ad` |
| `::Axiom.Framework.AsyncData.HttpClient` | `fetch-api` | `a04725d2-cdb0-485c-94e3-53aba9c88e3c` |
| `::Axiom.Framework.Routing.Router` | `history-api` | `08141917-af58-43a6-b98c-83bf5b93fd2d` |
| `::Axiom.Framework.StateManagement.ActionRecorded` | `in-page-callback` | `67a853d5-a773-4bbd-afb0-20bb4aa92e42` |
| `::Axiom.Framework.StateManagement.SavedState` | `web-storage` | `84119ab0-ee69-4f98-83db-647bff697506` |
| `::Axiom.ProductCatalogueSite` | `vite-static-site` | `6c1c47ec-e227-4d81-ac05-06f42045aa61` |
| `::Axiom.TodoSite` | `vite-static-site` | `32146397-d976-4454-830e-2900c66b63a9` |

No technology established for: `::Axiom.Framework.AsyncData.Resources`, `::Axiom.Framework.Diagnostics.History`, `::Axiom.Framework.Diagnostics.Inspector`, `::Axiom.Framework.FormManagement.Forms`, `::Axiom.Framework.ReactiveCore.Controls`, `::Axiom.Framework.ReactiveCore.Reactivity`, `::Axiom.Framework.ReactiveCore.Rendering`, `::Axiom.Framework.ReactiveCore.Templates`, `::Axiom.Framework.StateManagement.Persistence`, `::Axiom.Framework.StateManagement.Store`, `::Axiom.ReferenceApplications.Examples.AdminDashboard`, `::Axiom.ReferenceApplications.Examples.Counter`, `::Axiom.ReferenceApplications.Examples.ExampleKit`, `::Axiom.ReferenceApplications.Examples.ProductCatalogue`, `::Axiom.ReferenceApplications.Examples.Todo`.

## Conformance of the implementation to this candidate

INCOMPLETE: nothing contradicts this candidate, and the evidence does not establish that it is met.

GREENFIELD OUTCOME NOT ACHIEVED: the expected outcome is CONFORMS and the assessment is INCOMPLETE. A violation is remedied in the implementation, never by weakening what was intended.

It assesses a recovered candidate that nobody has accepted. It is not conformance to an accepted architecture, and it says nothing about fidelity to any original intent.

## What this recovery is not

- Not accepted architecture, and not the ecosystem model. Importing it into an architecture
  repository is a separate, deliberate act.
- Not a design. Where the repository established nothing, the element is absent and the omission is in
  `GAPS.md`.
- Not complete because it compiles.
- Not a claim about history or runtime. It describes one revision, and it begins drifting the moment
  the code moves.
