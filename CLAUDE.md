<!-- BEGIN CONTINUUM MANAGED INSTRUCTIONS -->
<!-- Managed by Continuum: `continuum install` and `continuum update` keep this section current. Edit outside it; your text there is never changed. To opt out, see `continuum help install`. -->
## Architecture (Continuum)

This repository uses Continuum to keep its architecture (structure, decisions, constraints and intent) as a model that is checked against the code as the system changes.

**Understanding the architecture**

- When a session involves implementing system behaviour or making an architectural decision, start by using the `understand-architecture` skill to establish the architectural context the task needs. It loads the `continuum` skill, which routes to the Continuum tools.
- Consult the model before a significant implementation change or architectural decision. `continuum status` reports where this repository's model is; the `continuum_find` tool locates models when that is not enough.
- Investigate architectural questions with the installed Continuum skills and tools, not from memory.
- The model records architectural intent; it is not necessarily a complete description of the current implementation. Where the model and the code disagree, name the discrepancy. Do not silently assume either one is right.

**Evolving the architecture**

- Preserve the established decisions, boundaries and constraints, and say so when a proposed change would affect them.
- Keep the model aligned with accepted architectural changes: `change-architecture` for a deliberate change to the model, `reconcile-architecture` to bring the model up to date with the code. Both propose; adopting a change stays with the team.
- Do not change architectural intent just to fit an implementation change, and do not invent intent that has not been established. Record it as a question or a gap instead.

**Incremental adoption**

- A complete model is not required to write software. If the model is empty, incomplete, unavailable or not relevant to the task, continue the work and note any meaningful limitation; do not block on it. `recover-architecture` can produce a model from the code when one is wanted.
- Continuum imposes no design-first or governed workflow. Development packages, acceptance and the ledger are used only when the team asks for them.
<!-- END CONTINUUM MANAGED INSTRUCTIONS -->
