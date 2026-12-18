export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number(error.status) || 500;
  const code = error.code || (status === 500 ? 'SERVER_ERROR' : 'BAD_REQUEST');
  if (status >= 500) console.error(error);
  return res.status(status).json({
    ok: false,
    error: {
      code,
      message: status >= 500 ? 'Something went wrong. Please try again.' : error.message,
      fields: error.fields ?? {},
    },
  });
}
