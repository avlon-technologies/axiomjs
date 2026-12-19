# Use cases

[Product requirements](PRODUCT-REQUIREMENTS.md) | [Acceptance criteria](ACCEPTANCE-CRITERIA.md)

The reference applications provide a progressively richer, implementation-independent way to prove the framework works. Each should ultimately be delivered as a runnable example, with reproducible commands and stable test fixtures. These documents are the intended outcomes, not yet executable applications.

| Use case | User outcome | Framework capability | Example |
| --- | --- | --- | --- |
| UC01 Counter | Interact with a local counter, derived values and independent instances. | P01, P02, P03, P05, P10 | [Counter](examples/COUNTER.md) |
| UC02 Todo | Manage tasks and filters across a shared application experience. | P02, P03, P04, P05, P09 | [Todo](examples/TODO.md) |
| UC03 Product catalogue | Browse/search products, navigate to detail and manage a cart. | P02–P06, P08, P09 | [Product catalogue](examples/PRODUCT-CATALOG.md) |
| UC04 Admin dashboard | Navigate persistent layouts, edit records, handle unsuccessful requests and guard routes. | P01–P10 | [Admin dashboard](examples/ADMIN-DASHBOARD.md) |

## Cross-cutting use cases

- **UC05 Independent instances:** run the same application in two hosts in a page. Local and independently created store state, cleanup and errors remain isolated.
- **UC06 Accessibility:** complete reference flows using a keyboard; native semantics, labels, focus and error feedback remain usable.
- **UC07 Security:** render hostile API/user strings as inert data; no executable interpolation; do not bypass backend authorization.
- **UC08 Agent maintenance:** from a clean checkout, an agent follows documented conventions, extends a reference feature (for example, add an overdue todo filter), writes tests and builds the application without unexplained infrastructure or hidden setup. Record the task, commands, changes and outcome; do not infer general agent superiority from one run.

## Evidence expectations

Provide known starting data, action steps, observable results, and error/edge paths. Use local mock services for network-backed examples; no credentials or remote services required. Each example proves a distinct capability, not just a visually plausible demo.
