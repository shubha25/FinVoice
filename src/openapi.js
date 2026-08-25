export const openapiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'FinVoice Banking Bot API',
    version: '1.0.0',
    description: 'Secure REST tools for the AIDA voice banking assistant.'
  },
  servers: [{ url: '/' }],
  tags: [{ name: 'System' }, { name: 'AIDA tools' }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Check service health',
        responses: {
          200: {
            description: 'Service is healthy.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/HealthResponse' } } }
          }
        }
      }
    },
    '/api/authenticate': {
      post: {
        tags: ['AIDA tools'],
        summary: 'Authenticate a caller',
        security: [{ AidaApiKey: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthenticateRequest' } } } },
        responses: {
          200: { description: 'Caller authenticated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthenticateResponse' } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
          422: { $ref: '#/components/responses/ValidationError' }
        }
      }
    },
    '/api/balance': {
      post: {
        tags: ['AIDA tools'],
        summary: 'Get account balance',
        security: [{ AidaApiKey: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerRequest' } } } },
        responses: {
          200: { description: 'Current account balance.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BalanceResponse' } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          422: { $ref: '#/components/responses/ValidationError' }
        }
      }
    },
    '/api/card/block': {
      post: {
        tags: ['AIDA tools'],
        summary: 'Block a card and create a ticket',
        security: [{ AidaApiKey: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BlockCardRequest' } } } },
        responses: {
          200: { description: 'Card block result.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BlockCardResponse' } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          422: { $ref: '#/components/responses/ValidationError' }
        }
      }
    },
    '/api/notification/sms': {
      post: {
        tags: ['AIDA tools'],
        summary: 'Send a card block confirmation SMS',
        security: [{ AidaApiKey: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/SmsRequest' } } } },
        responses: {
          200: { description: 'SMS delivery result.', content: { 'application/json': { schema: { $ref: '#/components/schemas/SmsResponse' } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          422: { $ref: '#/components/responses/ValidationError' }
        }
      }
    }
  },
  components: {
    securitySchemes: {
      AidaApiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' }
    },
    responses: {
      BadRequest: { description: 'The request could not be completed.' },
      Forbidden: { description: 'The authenticated customer cannot access this resource.' },
      Unauthorized: { description: 'Authentication or service credentials are invalid.' },
      ValidationError: { description: 'The request body is invalid.' }
    },
    schemas: {
      HealthResponse: {
        type: 'object',
        required: ['success', 'service'],
        properties: { success: { type: 'boolean', example: true }, service: { type: 'string', example: 'finvoice-banking-bot' } }
      },
      AuthenticateRequest: {
        type: 'object',
        required: ['accountNumber', 'pin'],
        properties: {
          accountNumber: { type: 'string', example: '100001001' },
          pin: { type: 'string', minLength: 4, maxLength: 4, pattern: '^\\d{4}$', example: '2468', writeOnly: true }
        }
      },
      AuthenticateResponse: {
        type: 'object',
        required: ['authenticated', 'customerId', 'name', 'accountNumber', 'phone', 'email', 'sessionToken'],
        properties: {
          authenticated: { type: 'boolean', example: true }, customerId: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Ananya Rao' }, accountNumber: { type: 'string', example: '100001001' },
          phone: { type: 'string', example: '+919876543210' }, email: { type: 'string', format: 'email', example: 'ananya@example.com' },
          sessionToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }
        }
      },
      CustomerRequest: { type: 'object', required: ['sessionToken'], properties: { sessionToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' } } },
      BalanceResponse: {
        type: 'object', required: ['success', 'customerId', 'balance', 'currency'],
        properties: { success: { type: 'boolean', example: true }, customerId: { type: 'integer', example: 1 }, balance: { type: 'number', format: 'double', example: 82450.75 }, currency: { type: 'string', example: 'INR' } }
      },
      BlockCardRequest: {
        type: 'object', required: ['sessionToken', 'lastFour', 'reason', 'idempotencyKey'],
        properties: {
          sessionToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }, lastFour: { type: 'string', pattern: '^\\d{4}$', example: '4821' },
          reason: { type: 'string', minLength: 1, example: 'Card lost' }, idempotencyKey: { type: 'string', minLength: 1, example: 'unique-call-id' }
        }
      },
      BlockCardResponse: {
        type: 'object', required: ['success', 'ticketNumber', 'cardStatus', 'lastFour'],
        properties: { success: { type: 'boolean', example: true }, ticketNumber: { type: 'string', example: 'CARD-TEST-001' }, cardStatus: { type: 'string', enum: ['BLOCKED'], example: 'BLOCKED' }, lastFour: { type: 'string', example: '4821' } }
      },
      SmsRequest: {
        type: 'object', required: ['sessionToken', 'ticketNumber', 'message'],
        properties: { sessionToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }, ticketNumber: { type: 'string', example: 'CARD-TEST-001' }, message: { type: 'string', minLength: 1, example: 'Your card has been blocked.' } }
      },
      SmsResponse: {
        oneOf: [
          { type: 'object', required: ['success', 'channel', 'messageId'], properties: { success: { type: 'boolean', example: true }, channel: { type: 'string', example: 'SMS' }, messageId: { type: 'string', example: 'PENDING' } } },
          { type: 'object', required: ['success', 'reason'], properties: { success: { type: 'boolean', example: false }, reason: { type: 'string', enum: ['SMS_DELIVERY_FAILED'], example: 'SMS_DELIVERY_FAILED' } } }
        ]
      }
    }
  }
};
