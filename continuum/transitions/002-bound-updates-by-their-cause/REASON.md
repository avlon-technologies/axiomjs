# Reason

The scheduler redesign replaces the update loop. Three business rules described the old one. ConsistentUpdates (AC06) and IndependentApplications (UC05) are unchanged and not claimed as met: G-017 and G-018 stay open.

---

The reason explains intent. The `.adl-change`, the binding delta and the acceptance delta ARE the transition; if they and this file disagree, they win.
