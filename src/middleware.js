import { randomUUID } from 'node:crypto';
import { AppError } from './errors.js';

export const requestContext = (request, response, next) => {
  request.id = request.header('X-Request-ID') || randomUUID();
  response.setHeader('X-Request-ID', request.id);
  next();
};

export const logRequestBody = (request, response, next) => {
  const logLevel = process.env.LOG_LEVEL || 'debug';
  const startedAt = Date.now();
  if (logLevel === 'debug') {
    console.debug(JSON.stringify({
      level: 'debug',
      event: 'API_REQUEST_STARTED',
      requestId: request.id,
      method: request.method,
      path: request.originalUrl,
      body: redactRequestBody(request.body)
    }));
  }
  response.on('finish', () => {
    console.debug(JSON.stringify({
      level: 'debug',
      event: 'API_REQUEST_COMPLETED',
      requestId: request.id,
      method: request.method,
      path: request.originalUrl,
      status: response.statusCode,
      durationMs: Date.now() - startedAt
    }));
  });
  next();
};

const redactRequestBody = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  return Object.fromEntries(Object.entries(body).map(([key, value]) => (
    ['pin', 'sessionToken'].includes(key) ? [key, '[REDACTED]'] : [key, value]
  )));
};

export const requireAidaApiKey = (apiKey) => (request, response, next) => {
  if (!apiKey || request.header('X-API-Key') !== apiKey) {
    console.warn(JSON.stringify({
      level: 'warn',
      event: 'API_KEY_REJECTED',
      requestId: request.id,
      method: request.method,
      path: request.originalUrl
    }));
    return next(new AppError(401, 'INVALID_SERVICE_CREDENTIALS', 'The request could not be authenticated.'));
  }
  next();
};
