export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const errorHandler = (error, request, response, next) => {
  if (response.headersSent) return next(error);

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    console.error(JSON.stringify({ requestId: request.id, method: request.method, path: request.originalUrl, code: 'INVALID_JSON', status: 400 }));
    return response.status(400).json({
      success: false,
      reason: 'INVALID_JSON',
      message: 'The request body must contain one valid JSON object.',
      requestId: request.id
    });
  }

  const status = error.status || 500;
  const code = error.code || 'INTERNAL_ERROR';
  const message = status >= 500 ? 'The service could not complete the request.' : error.message;

  console.error(JSON.stringify({
    level: 'error',
    event: 'API_REQUEST_FAILED',
    requestId: request.id,
    method: request.method,
    path: request.originalUrl,
    code,
    status,
    error: error.message
  }));
  response.status(status).json({ success: false, reason: code, message, requestId: request.id });
};
