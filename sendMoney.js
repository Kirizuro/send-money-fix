// The logic behind the "Send money" page of a payments web app, without React or Express installed:
// 1. the Redux reducer that holds the list of payments shown on the page,
// 2. the total balance shown at the top of the page,
// 3. the helper our Express routes use for async route handlers.

// 1. Redux reducer for the payments list. The newest payment is shown first.
const initialState = { items: [], status: "idle" };

function paymentsReducer(state = initialState, action) {
  switch (action.type) {
    case "payments/loaded":
      return { ...state, items: action.payments, status: "ready" };
    case "payments/added":
      return { ...state, items: [action.payment, ...state.items] };
    default:
      return state;
  }
}

// 2. Total balance of all the user's accounts, in cents.
// fetchBalance(accountId) asks the accounts service and returns a Promise with that account's balance in cents.
// If any balance fails to load, it throws an error whose message can be shown to the user, with failedAccountIds and,
// when at least one balance did load, partialTotal (in cents).
async function totalBalance(accountIds, fetchBalance) {
  const ids = [...accountIds]; // a copy, in case the caller changes the list while the balances load
  const results = await Promise.allSettled(ids.map(async (id) => fetchBalance(id)));
  const loaded = results.filter((result) => result.status === "fulfilled");
  const total = loaded.reduce((sum, result) => sum + result.value, 0);
  if (loaded.length === ids.length) return total;

  const failedAccountIds = ids.filter((id, i) => results[i].status === "rejected");
  if (loaded.length === 0) {
    throw Object.assign(new Error("Your balance is unavailable right now."), { failedAccountIds });
  }
  throw Object.assign(new Error("Some accounts could not be loaded, so this total is incomplete."), {
    partialTotal: total,
    failedAccountIds,
  });
}

// 3. Wraps an async Express route handler, so any error in it reaches the error-handling middleware (next(err)),
// which answers 500 "Something went wrong". Used as: app.post("/transfers", asyncHandler(async (req, res) => ...))
function asyncHandler(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (err) {
      // Express treats next(undefined) as "no error" and would run the next handler.
      next(err || new Error("Route handler failed without an error"));
    }
  };
}

function formatCents(cents) {
  return "$" + (cents / 100).toFixed(2);
}

module.exports = { paymentsReducer, totalBalance, asyncHandler, formatCents };
