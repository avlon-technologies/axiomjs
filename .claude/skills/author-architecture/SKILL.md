---
name: author-architecture
description: Author a new Continuum ADL model at the depth the request needs - a thin model of agreed outcomes, or a full one when asked - mint ids, write .adl and a manifest, compile and repair. Use when asked to model a system in ADL or turn agreed intent or a description into a model. A vision or idea alone starts with the continuum-architect conversation; an existing model, change-architecture; a repository, recover-architecture.
---

# Author an architecture (agreed intent or a description → compiled model)

**Load the `continuum` skill first** — knowledge routing, tool routing,
diagnostics and evidence discipline live there. This file is the authoring
flow only.

The deliverable is a model that compiles, **at the depth the request needs**,
never "a file that looks right": `<system>.adl` + `<system>.adl-manifest.json`,
delivered with the attestation the compiler returned.

## 0. Match the depth to the request

- **A vision or an idea** ("help me establish the architecture"): start with
  the conversation, not this flow — the `continuum-architect` partner, or
  `continuum-authoring` `references/intent-first.md`. It yields a **thin
  model**: the system, who uses it, its capabilities, and each agreed outcome
  as a `requirement`. That is a complete deliverable: development can begin
  on it, and the model grows during or after the build.
- **Structure** (contexts, services, stores, messages) is authored where the
  person decided it or code shows it, never to make a model look complete.
  What is left out is the builder's to decide.
- **A comprehensive model**, §2 to §5 in full, is a capability for a request
  that asks for one or a description that already establishes the structure.

## 1. Understand the request before choosing constructs

Model what the system **is** — not how it runs, not its code structure,
not its technology. Reason in architectural concepts first; ADL is the
representation of that thinking, not a substitute for it.

**Bounded clarification** (the contract's rule, applied here): ask at most
three questions, and spend them only where the answer changes the
architecture — which capability the system owns, where a boundary falls,
who is authoritative for a store. Detail that can be recorded as an
assumption is not worth a question. Every assumption goes in the report,
never inside the model: an absent claim is recoverable, an invented one is
a defect. **Your own recommendation is not established either**: it is a
question for the person, and enters the model when they agree.

## 2. Inventory before source

Before writing any ADL, list every element you will declare: **kind, name,
parent, intended relationships** — and check each against what the request
actually establishes. Anything you cannot point at a source for comes out
of the inventory and goes into your open-questions list.

This step is not ceremony. It is where fabrication gets caught, while it
is still cheap.

## 3. Mint identities

```
continuum_mint_ids {count: <at least one per element, steps and transitions included>}
```

One call, up front. Every element declaration carries a `#<uuid>`;
**parsing never mints identity**. Use each id exactly once, never derive
one from a name, and never reuse a removed one. Without MCP:
`node -e "for(let i=0;i<60;i++)console.log(crypto.randomUUID())"`.

## 4. Retrieve what you are about to write

Do not author from memory of the syntax, and do not read the library to
avoid it. **One compact reference usually suffices**: `continuum help
authoring` with the CLI (a complete file set that compiles as written:
manifest, `.adl`, `.bdl`, scenario, binding, claims, the sequence), or
`continuum://guides/adl-syntax-card` over MCP. Start from it and change
names, not shape. Read further only for what it does not cover:

- reactions, waits, channels, correlation —
  `continuum://examples/async-order-fulfillment.adl` (the general shape is
  `continuum://examples/order-platform.adl`);
- an edge you are not certain is legal — METAMODEL §5–§6;
- the long-form clause reference and the manifest —
  `continuum://guides/repository-to-source` §4 and §5;
- anything else — SYNTAX or the grammar.

## 5. Author, in containment order

`system` → actors and external systems → domains (capability / requirement
tree, policies) → bounded contexts (type definitions, business rules,
resources, services with their api/operations, commands/events, workflows,
agents/tools) → deployables, environments, tests → the relationship
clauses that connect them, with `desc` throughout.

The manifest is always JSON: package name, an opaque version token, the
core pin the authoring guide names, empty imports/extensions, the document
list.

Two standing rules while writing: **preserve what the user established**
(names, ids, facts), and **declare only what they established** — no
consumer, publisher, owner, causal consequence or contract invented to
make the model feel complete.

## 6. Compile — the only thing that makes it valid

```
continuum_compile {manifestPath | packageJson}
```

**Read the verdict, not `ok`**, which only says the request was served — a
model with errors returns it too. `compiled` (exit code 0) and `attested` are
the verdict; a workspace compile carries them as `verdict`. A hosted
**workspace is not durable** (`lifecycle` says until when): export it after
every compile you would not want to redo.

Iterate to **zero errors**. For each diagnostic: resolve the id
(`continuum_diagnostics`), understand what the *architecture* is missing
or mis-stating, fix the model, recompile. Six iterations is a reasonable
ceiling; past that, deliver what you have, labelled, with the remaining
diagnostics explained.

Read warnings as **design review**, not noise. `unrealized-intent`
enumerates intent nothing yet realizes or verifies. On a thin model that is
the expected reading, not a defect: report it once, as intent ahead of
structure, apart from any other finding. Add an edge only where the request
or the code supports it; where the structure exists and the edge is
missing, it is a gap. `dead-event`, `phantom-event` and
`unproduced-read-model` are read as the `continuum` skill's
`references/tools-and-diagnostics.md` sets out. Never add an element or an
edge to silence one.

## 7. Deliver with proof

- the `.adl` and the manifest;
- the **attestation** — and say "compiles clean" only because
  `continuum_compile` returned it. If no compiler was reachable, label the
  output **UNCOMPILED** and say so plainly;
- a short architecture summary (3–8 lines): intent, then structure, then
  behaviour;
- the remaining warnings, explained as claims about the architecture;
- assumptions and open questions — outside the model.

Offer, do not assume: writing files into the repository (`continuum/model/`
at its root is the convention — the package's semantic state), the dense
projection for review
(`continuum_text_projection`), and the CI gate that keeps the model
compiling (`continuum ci setup`).

**When the person wants to SEE it**, the model is already on disk: load
`continuum-diagram`, which runs `continuum diagram push` and works from the
snapshot it prints — **never re-emit the `.adl` through tool arguments to
import it**.

## 8. Scope limits — state them

One package per model unless the user asks otherwise. The semantic model
carries no technology, no diagrams and no runtime: bindings and
presentation are separate artifacts, and a `Resource [data-store]` is not
"Postgres". If the request needs something the language does not have, say
so — **ADL 1.x is frozen**, and the answer is to model it with the
concepts that exist or to record it as an open question, never to invent a
construct.
