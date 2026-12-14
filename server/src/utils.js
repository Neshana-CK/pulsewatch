// Express 4 does not catch rejected promises from async handlers.
// Wrap handlers so errors reach the error middleware.
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
