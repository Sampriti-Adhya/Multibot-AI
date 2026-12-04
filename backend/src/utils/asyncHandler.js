// Express 4 does not catch errors from async route handlers by itself.
// This wrapper forwards them to the error middleware in app.js.
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
