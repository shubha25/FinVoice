import express from 'express';
import { AppError, errorHandler } from './errors.js';
import { requireCustomerToken } from './auth-token.js';
import { parseBody, authenticateSchema, balanceSchema, blockCardSchema, smsSchema } from './validation.js';
import { requestContext, logRequestBody, requireAidaApiKey } from './middleware.js';
import swaggerUi from 'swagger-ui-express';
import { openapiDocument } from './openapi.js';

export const createApp = ({ services, aidaApiKey, authTokenSecret }) => {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(requestContext);
  app.use(logRequestBody);
  app.get('/health', (request, response) => response.json({ success: true, service: 'finvoice-banking-bot' }));
  app.get('/openapi.json', (request, response) => response.json(openapiDocument));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument, { explorer: true }));
  app.use('/api', requireAidaApiKey(aidaApiKey));

  app.post('/api/authenticate', async (request, response, next) => {
    try {
      const body = parseBody(authenticateSchema, request.body);
      response.json(await services.authenticate({ ...body, requestId: request.id }));
    } catch (error) { next(error); }
  });

  app.use('/api/balance', requireCustomerToken(authTokenSecret));
  app.post('/api/balance', async (request, response, next) => {
    try {
      const body = parseBody(balanceSchema, request.body);
      response.json(await services.getBalance({ ...body, authenticatedCustomer: request.authenticatedCustomer }));
    } catch (error) { next(error); }
  });

  app.use('/api/card/block', requireCustomerToken(authTokenSecret));
  app.post('/api/card/block', async (request, response, next) => {
    try {
      const body = parseBody(blockCardSchema, request.body);
      response.json(await services.blockCard({ ...body, requestId: request.id, authenticatedCustomer: request.authenticatedCustomer }));
    } catch (error) { next(error); }
  });

  app.use('/api/notification/sms', requireCustomerToken(authTokenSecret));
  app.post('/api/notification/sms', async (request, response, next) => {
    try {
      const body = parseBody(smsSchema, request.body);
      response.json(await services.sendConfirmationSms({ ...body, requestId: request.id, authenticatedCustomer: request.authenticatedCustomer }));
    } catch (error) { next(error); }
  });

  app.use((request, response, next) => next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')));
  app.use(errorHandler);
  return app;
};
