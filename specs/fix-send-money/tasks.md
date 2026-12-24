# fix-send-money — Fix the send money screen · Tasks

> The SCHEDULE. /sdd-implement executes these from top to bottom and ticks them as it goes.
> Commands come from plan.md § Commands. The tests for AC1–AC3 already exist in `check/`.

- [x] **T1** — confirm the red baseline: `sh check/check.sh`, then one-off commands A and B from
  plan.md § Test plan · done when: the check reports `0/3` and both commands print `fail`
- [x] **T2** — make the `payments/added` case of `paymentsReducer` immutable in `sendMoney.js`
  (R1, R2, R3) · done when: `node check/check.js 1` prints `pass`
- [x] **T3** — make `totalBalance` in `sendMoney.js` wait for every balance and throw on partial or
  total failure (R4, R5, R6, R7, R11) · done when: `node check/check.js 2` and commands A and B
  print `pass`
- [x] **T4** — make `asyncHandler` in `sendMoney.js` await the handler (R8, R9, R10) · done when:
  `node check/check.js 3` prints `pass`
- [x] **T5** — run the full local gate · done when: it exits 0 and the demo shows
  `Mia, Ana, Omar` on the screen, `$200.00` and the 500 answer
- [x] **T6** — (from /sdd-verify) make `totalBalance` work on a copy of `accountIds` (R4, R6) · done
  when: one-off command C prints `pass`
- [x] **T7** — (from /sdd-verify) make `asyncHandler` pass a real error when a handler fails without
  one (R8, R9) · done when: one-off command D prints `pass`

## Deviations

| Task | What changed | Why |
| --- | --- | --- |
| T3 → T6 | `totalBalance` copies `accountIds` before loading; one-off command C added | The Spec reviewer showed that changing the list while balances load could return a partial sum as if it were complete |
| T4 → T7 | `asyncHandler` passes a new `Error` when a handler fails with a falsy value; one-off command D added | The Security reviewer showed that `next(undefined)` means "no error" to Express, so a failed check could let the request continue |
