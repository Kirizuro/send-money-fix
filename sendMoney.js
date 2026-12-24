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
async function totalBalance(accountIds, fetchBalance) {
  let total = 0;
  accountIds.forEach(async (id) => {
    total += await fetchBalance(id);
  });
  return total;
}

// 3. Wraps an async Express route handler, so any error in it reaches the error-handling middleware (next(err)),
// which answers 500 "Something went wrong". Used as: app.post("/transfers", asyncHandler(async (req, res) => ...))
function asyncHandler(handler) {
  return (req, res, next) => {
    try {
      handler(req, res, next);
    } catch (err) {
      next(err);
    }
  };
}

function formatCents(cents) {
  return "$" + (cents / 100).toFixed(2);
}

module.exports = { paymentsReducer, totalBalance, asyncHandler, formatCents };
