# Scheduler redesign

Status: implemented on the branch `scheduler-redesign`, not merged. The design, the evidence and what remains are in the [scheduler redesign report](../SCHEDULER-REDESIGN-REPORT.md). The rest of this page is the proposal as it was written on 2026-12-19, before the work; it describes the code of that day.

## Why

The update loop in `packages/axiomjs/src/reactive.ts` is shared by every component and every application in a page. It stops loops of effects and of `onError`, but not every endless update. [AC06](ACCEPTANCE-CRITERIA.md) says that cycles do not hang the browser, and [Reactivity](REACTIVITY.md) asks to detect or clearly bound them. Both stay as they are; the code does not meet them in full.

Three corrections made one reported case at a time each left or caused another. The last one (commit 925bc28) limited each component, list, binding and effect, and could freeze a view that had done nothing wrong. It was rolled back.

## Known problems

Measured in Chromium, Firefox and WebKit, each with a cap in the test:

| Problem | Result |
|---|---|
| Setup or cleanup of a child, or a `ref`, changes state that the parent reads | No limit |
| A listener for the page's `error` event changes state that the failing view reads, with or without `onError` | No limit |
| Every effect creates two effects, or every list entry adds two entries | No limit on the amount |
| An effect changes its own state through a promise that resolves at once, or through a `resource` | Never stopped, as each step is an update of its own; through a promise, timers do not run meanwhile |
| An effect that waits when loops are stopped, and reads a computed value | Reported as stopped and never runs again, even in another application |
| An error of another application after an `onError` loop in the same update | Goes to the page, not to that application's `onError` |

## Proposed rules

To be confirmed or changed before any code is written:

1. Every update ends, whatever causes its changes and however the work grows.
2. Something that is stopped runs again at the next change of what it reads.
3. Nothing is stopped or reported because of a loop that it does not take part in.
4. One application cannot delay, stop or take errors from another, beyond the time its own work takes.
5. Ordinary long chains and large lists are not cut short without a report.
6. Stopped work does not start itself again.

Open: whether loops across separate updates, such as through promises, belong to the framework at all.

## How to know it works

- Generate random graphs of state, computed values, effects, components, lists and error handlers, across several applications, and compare the result with a simple model that has no scheduler.
- Check each rule on every generated case, and keep each failure as a test.
- Include every row of the table above, and compare update speed before and after.
- Stay within the core size budget.
