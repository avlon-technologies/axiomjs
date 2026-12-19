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
| Git commit (full SHA) | `35274996451f6a459c2679973e6b6c87197527c5` |
| Short SHA | `3527499` |
| Branch | `main` |
| **Working tree dirty** | **no** |
| Recovery timestamp | 2026-12-19 (date precision) |

## Language pins

| Field | Value |
|---|---|
| note | `the pins the recovered model declares are read from its manifest once one is authored` |

## Model

| Field | Value |
|---|---|
| Manifest | `model/axiom.adl-manifest.json` |
| Documents named | 1 |
| Package | `axiom` v`35274996451f6a459c2679973e6b6c87197527c5` |
| Elements | 159 |
| Relationship edges | 195 |
| Identity baseline | **none** — every id was freshly minted; a later recovery must harvest these rather than remint |

### Compilation / attestation state

```
ledger        78 passed, 0 failed, 0 not-evaluated
errors        0
warnings      13  adl/architectural/unrealized-intent
eligible      true
attestation   sha256:5d0cda8fecd9951fe4cc1828842d88d4580ea9106ac2166d9d77c3d84fec6e01
change-state  sha256:6d6e246cac06d1998721cb398461762247d0d330901255fc4e8640e741e44e58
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

CONTRADICTED: the implementation contradicts this candidate (5 contradictions).

- business-rule GuardsDecideFirst contradicted
- requirement HostileValuesDoNotExecute contradicted
- requirement CorrectNavigation contradicted
- Templates contradicted
- Router contradicted

GREENFIELD OUTCOME NOT ACHIEVED: the expected outcome is CONFORMS and the assessment is CONTRADICTED. A violation is remedied in the implementation, never by weakening what was intended.

It assesses a recovered candidate that nobody has accepted. It is not conformance to an accepted architecture, and it says nothing about fidelity to any original intent.

## What this recovery is not

- Not accepted architecture, and not the ecosystem model. Importing it into an architecture
  repository is a separate, deliberate act.
- Not a design. Where the repository established nothing, the element is absent and the omission is in
  `GAPS.md`.
- Not complete because it compiles.
- Not a claim about history or runtime. It describes one revision, and it begins drifting the moment
  the code moves.
