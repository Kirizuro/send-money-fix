# fix-send-money — Fix the send money screen · Plan

> The HOW. References requirements (R1, R2…) from spec.md. Cites symbols, never line numbers.

## 1. Approach

Three independent edits in `sendMoney.js`, with no new files or dependencies.

- **`paymentsReducer`**: the `payments/added` case returns a new state with a new `items` array,
  new payment first. *Rejected:* copying the array and then calling `unshift` (same result, more
  steps); Immer (a dependency).
- **`totalBalance`**: copy `accountIds`, start every fetch at once and wait with `Promise.allSettled`, then sum the
  fulfilled values or throw. *Rejected:* `Promise.all` (loses the balances that loaded, breaks
  R6); a sequential `for…of` with `await` (correct, but one slow request after another).
- **`asyncHandler`**: the wrapper becomes async and awaits `handler` inside the existing
  `try/catch`, so one path covers sync throws and rejections. A falsy failure is replaced by a new `Error`,
  because Express reads `next(undefined)` as "no error". *Rejected:*
  `Promise.resolve(handler(…)).catch(next)` alone (misses sync throws, breaks R9).

## 2. Commands

| Purpose | Command |
| --- | --- |
| Install deps | n/a |
| Lint / format check | n/a |
| Typecheck | n/a (syntax only: `node --check sendMoney.js`) |
| Build | n/a |
| Unit tests | `sh check/check.sh` |
| Single test case | `node check/check.js <1\|2\|3>` (prints `pass` or `fail`) |
| Integration / e2e tests | n/a |
| Start dependencies (DB, etc.) | n/a |
| Apply migrations | n/a |
| Run the app | `sh run.sh` |
| **Full local gate** | `node --check sendMoney.js && sh check/check.sh \| grep "Fixes working: 3/3" && sh run.sh && git diff --exit-code HEAD -- check demo` |

`check/check.sh` exits 0 even when cases fail, so the gate matches its `3/3` line.

## 3. Affected files

| File | Change | Requirements |
| --- | --- | --- |
| `sendMoney.js` | `paymentsReducer`: immutable `payments/added` case | R1, R2, R3 |
| `sendMoney.js` | `totalBalance`: wait for all fetches, sum, throw on failures | R4, R5, R6, R7, R11 |
| `sendMoney.js` | `asyncHandler`: await the handler inside `try/catch` | R8, R9, R10 |

## 4. New files

None.

## 5. Contracts

`paymentsReducer(state, action)`, `asyncHandler(handler)` and `module.exports` keep their shape.

`totalBalance(accountIds, fetchBalance)` returns a Promise:

| Case | Outcome |
| --- | --- |
| All balances load | Resolves to a number, in cents |
| No accounts | Resolves to `0` |
| Some fail | Rejects with an `Error`: `message` "Some accounts could not be loaded, so this total is incomplete.", `partialTotal` (cents), `failedAccountIds` |
| All fail | Rejects with an `Error`: `message` "Your balance is unavailable right now.", `failedAccountIds`, no `partialTotal` property |

`failedAccountIds` follows the order of `accountIds`.

## 6. Test plan

### Seams

One seam, already in place: the functions exported by `sendMoney.js`. The user chose the provided
check and demo plus one-off commands as proof (spec C4).

| Seam (public interface) | Catches | Misses | Model test to follow |
| --- | --- | --- | --- |
| Exports of `sendMoney.js` | Wrong state, sums, errors and `next` calls | Real React re-rendering, real Express, how the page shows the error | `check/check.js` |

### AC mapping

| AC | How verified | Where |
| --- | --- | --- |
| AC1 | `node check/check.js 1`; section 1 of `sh run.sh` | `check/`, `demo/` |
| AC2 | `node check/check.js 2`; section 2 of `sh run.sh` | `check/`, `demo/` |
| AC3 | `node check/check.js 3`; section 3 of `sh run.sh` | `check/`, `demo/` |
| AC4 | One-off command A prints `pass` | below |
| AC5 | One-off command B prints `pass` | below |
| R4, R6 (regression) | One-off command C prints `pass` | below |
| R8, R9 (regression) | One-off command D prints `pass` | below |
| AC6 | Full local gate | § Commands |

**One-off command A (AC4, some accounts fail)**

```sh
node -e '
const { totalBalance } = require("./sendMoney.js");
const b = { a: 12000, b: 8000 };
const get = async (id) => { if (!(id in b)) throw new Error("down"); return b[id]; };
totalBalance(["a", "b", "c"], get).then((v) => console.log("fail: resolved", v), (e) =>
  console.log(/incomplete/.test(e.message) && e.partialTotal === 20000 &&
    String(e.failedAccountIds) === "c" ? "pass" : "fail", e));
'
```

**One-off command B (AC5, every account fails)**

```sh
node -e '
const { totalBalance } = require("./sendMoney.js");
const get = async () => { throw new Error("down"); };
totalBalance(["a", "b"], get).then((v) => console.log("fail: resolved", v), (e) =>
  console.log(/unavailable/.test(e.message) && !("partialTotal" in e) &&
    String(e.failedAccountIds) === "a,b" ? "pass" : "fail", e));
'
```

**One-off command C (R4, R6: the caller changes `accountIds` while balances load)**

```sh
node -e '
const { totalBalance } = require("./sendMoney.js");
const b = { a: 12000, b: 8000 };
const get = async (id) => { if (!(id in b)) throw new Error("down"); return b[id]; };
const run = (ids, change) => {
  const p = totalBalance(ids, get).catch((e) => e);
  change(ids);
  return p;
};
(async () => {
  const failed = await run(["a", "x"], (ids) => ids.pop());
  const popped = await run(["a", "b"], (ids) => ids.pop());
  const pushed = await run(["a", "b"], (ids) => ids.push("z"));
  const ok = failed.partialTotal === 12000 && String(failed.failedAccountIds) === "x" &&
    popped === 20000 && pushed === 20000;
  console.log(ok ? "pass" : "fail", failed, popped, pushed);
})();
'
```

**One-off command D (R8, R9: a handler fails without an error value)**

```sh
node -e '
const { asyncHandler } = require("./sendMoney.js");
const run = async (handler) => {
  const calls = [];
  await asyncHandler(handler)({}, {}, (err) => calls.push(err));
  return calls;
};
(async () => {
  const later = await run(() => Promise.reject());
  const sync = await run(() => { throw undefined; });
  const ok = [later, sync].every((c) => c.length === 1 && c[0] instanceof Error);
  console.log(ok ? "pass" : "fail", later, sync);
})();
'
```

## 7. Risks

- **Callers must catch.** A page that ignores the rejection from `totalBalance` shows no total and
  no message. That page isn't in this repo, so its behaviour can't be proved here.
- **Original causes are dropped.** The error lists which accounts failed, not why.
- **Real React and Express are not exercised**; the demo imitates both.
- Blast radius: the "Send money" page and every route that uses `asyncHandler`. Easy to revert.
