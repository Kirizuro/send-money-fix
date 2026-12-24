---
id: fix-send-money
title: Fix the send money screen
source: "README.md (technical test brief)"
status: verified # draft | clarified | planned | implementing | verified | done
updated: 2026-12-24
---

# fix-send-money — Fix the send money screen · Spec

> The WHAT. Business requirements and observable behaviour only: no architecture,
> no file paths, no implementation. Those live in plan.md.

## 1. Story

As a user of the payments web app, I want a payment I just sent to show up at once, my total
balance to be right, and a failed transfer to get an answer, so that I can trust what the
"Send money" page tells me.

## 2. Context

Users report three independent problems in production:

1. A new payment is in the store, but the list on the page doesn't change until a reload.
2. The total balance always shows `$0.00`.
3. A transfer request never gets an answer when the payment service is down.

Constraints from the brief:

- Plain JavaScript on Node.js 18 or newer. React and Express are not installed, and nothing is
  to be installed.
- The provided check must not be edited.
- Time box: 8 minutes for the three fixes.

The page re-renders the list only when the list it selects is a different object. The brief
doesn't say what the total does when an account fails to load; C1–C3 settle that.

## 3. Clarifications

| # | Question | Answer | Answered by |
| --- | --- | --- | --- |
| C1 | What should the total do if an account's balance fails to load? | Sum the balances that loaded, and show the user an error saying the amount is incorrect. | User, 2026-12-24 |
| C2 | How does the total tell the page that it is incomplete? | It throws an error carrying a user-facing message, the partial sum and the failed account ids. The signature is unchanged. | User, 2026-12-24 |
| C3 | What if every account fails to load? | An error with no amount, so the user doesn't see `$0.00`. | User, 2026-12-24 |
| C4 | How are the fixes proved? | With the provided check and demo, both left unchanged. A one-off command covers the balance failures they don't exercise. | User, 2026-12-24 |
| C5 | What is the scope? | Only the three fixes. Function names and signatures stay the same. | User, 2026-12-24 |

## 4. Requirements (EARS)

**Payments list**

- **R1** (Event) WHEN a payment is added, the payments list shall show it first, followed by the
  existing payments in their previous order.
- **R2** (Event) WHEN a payment is added, the payments store shall produce a new state and a new
  list, leaving the previous state and list unmodified.
- **R3** (Unwanted) IF the store receives an action it doesn't recognise, THEN it shall return the
  same state object.

**Total balance**

- **R4** (Event) WHEN every account balance loads, the total balance shall be the sum of all of
  them in cents, whatever order they arrive in.
- **R5** (State) WHILE the user has no accounts, the total balance shall be 0.
- **R6** (Unwanted) IF some account balances fail to load, THEN the total balance shall fail with
  an error that carries a user-facing message saying the amount is incomplete, the sum of the
  balances that loaded, and the ids of the accounts that failed.
- **R7** (Unwanted) IF every account balance fails to load, THEN the total balance shall fail with
  an error that carries a user-facing message saying the balance is unavailable and the ids of the
  accounts that failed, and no amount.

**Async routes**

- **R8** (Unwanted) IF an async route handler fails, immediately or later, THEN the route shall
  pass that same error to the error-handling middleware exactly once.
- **R9** (Unwanted) IF a route handler throws synchronously, THEN the route shall pass that same
  error to the error-handling middleware exactly once.
- **R10** (Event) WHEN a route handler succeeds, the route shall not call the error-handling
  middleware.

**Compatibility**

- **R11** (Ubiquitous) The three functions shall keep their current names and parameters, and the
  total balance shall still give a plain number when every balance loads.

## 5. Acceptance Criteria

- [x] **AC1** (R1, R2, R3) The provided check passes case 1, and the demo shows
  `Mia, Ana, Omar` both in the store and on the screen.
- [x] **AC2** (R4, R5, R11) The provided check passes case 2, and the demo shows `$200.00`.
- [x] **AC3** (R8, R9, R10) The provided check passes case 3, and the demo prints
  `500 {"error":"Something went wrong"}` with no unhandled rejection.
- [x] **AC4** (R6) With balances of 12000 and 8000 loading and a third account failing, a one-off
  command shows an error with an "incomplete" message, a partial sum of 20000 and only the third
  account's id.
- [x] **AC5** (R7) With every account failing, a one-off command shows an error with an
  "unavailable" message, all the account ids and no amount.
- [x] **AC6** (R11) The provided check reports `Fixes working: 3/3`, and the check and demo
  folders have no changes in git.

## 6. Out of scope

- Displaying the balance error on the page: there is no UI in this repo. The page has to catch the
  error, then show its message and any partial sum.
- Duplicate payments, retries, timeouts and invalid balance values.
- A route handler that never finishes, or that fails after it has already sent its answer.
- New automated test files.

## 7. Evidence

Verified on 2026-12-24 with Node v22.20.0, after two review cycles. Commands A–D are in plan.md
§ Test plan.

| AC | Command | Relevant output | Spec reviewer |
| --- | --- | --- | --- |
| AC1 | `sh check/check.sh`, `sh run.sh` | `pass  1.`; store and screen both `Mia, Ana, Omar` | confirmed |
| AC2 | `sh check/check.sh`, `sh run.sh` | `pass  2.`; `total shown: $200.00` | confirmed |
| AC3 | `sh check/check.sh`, `sh run.sh` | `pass  3.`; `answer: 500 {"error":"Something went wrong"}`, no unhandled rejection | confirmed |
| AC4 | One-off command A | `pass`; "incomplete" message, `partialTotal` 20000, failed id `c` | confirmed |
| AC5 | One-off command B | `pass`; "unavailable" message, failed ids `a,b`, no amount | confirmed |
| AC6 | Full local gate | `Fixes working: 3/3`; no diff in the check and demo folders | confirmed |

- **Spec:** cycle 1 found that changing the account list while balances load gave a wrong result;
  fixed in T6 (command C). The narrow cases below remain.
- **Security:** cycle 1 found that a handler failing with no error value let the request continue;
  fixed in T7 (command D). Cycle 2 had no findings.
- **Standards:** no violations. Optional smells, left for the user to decide: two similar `throw`
  blocks, an unexplained `async` wrapper around `fetchBalance`, one trailing comment.

**Known differences from the literal wording of R8 and R9 (awaiting the user's decision)**

- A handler that calls `next(err)` itself and then also throws reports twice.
- A handler that throws the exact string `"route"` or `"router"` skips the error middleware, because
  Express reads those as control signals.
- A handler that fails with a falsy value reaches the middleware as a new `Error`, not "that same
  error" (T7, deliberate).
