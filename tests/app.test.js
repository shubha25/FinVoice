import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { createServices } from '../src/services.js';
import { issueAuthToken } from '../src/auth-token.js';

const secret = 'test-secret';
const apiKey = 'test-api-key';
const customer = {
  id: 1,
  account_number: '100001001',
  name: 'Ananya Rao',
  phone: '+919876543210',
  email: 'ananya@example.com',
  pin_hash: await bcrypt.hash('2468', 4),
  balance: '82450.75'
};

const createTestApp = (overrides = {}) => {
  const calls = [];
  const database = {
    findCustomerByAccount: async () => customer,
    findCustomerById: async () => customer,
    getBalance: async () => ({ id: 1, balance: '82450.75' }),
    blockCardAndCreateTicket: async () => ({ success: true, ticketNumber: 'CARD-TEST-001' }),
    findTicket: async () => ({ ticket_number: 'CARD-TEST-001', customer_id: 1, card_status: 'BLOCKED' }),
    saveSmsNotification: async () => ({ id: 7 }),
    updateSmsNotification: async (id, values) => calls.push({ id, values }),
    recordAuthenticationAttempt: async (attempt) => calls.push({ type: 'auth', attempt }),
    recordAuditEvent: async (event) => calls.push({ type: 'audit', event }),
    ...overrides.database
  };
  const smsProvider = {
    sendSms: async (request) => {
      calls.push({ type: 'sms', request });
      return { sid: 'SM-test-001' };
    },
    ...overrides.smsProvider
  };
  const services = createServices({ database, smsProvider, authTokenSecret: secret, authTokenTtl: '15m' });
  const app = createApp({ services, aidaApiKey: apiKey, authTokenSecret: secret });
  return { app, calls, token: issueAuthToken(customer, secret, '15m') };
};

const headers = { 'X-API-Key': apiKey };

test('rejects requests without the AIDA service key', async () => {
  const { app } = createTestApp();
  const response = await request(app).post('/api/authenticate').send({ accountNumber: '100001001', pin: '2468' });
  assert.equal(response.status, 401);
  assert.equal(response.body.reason, 'INVALID_SERVICE_CREDENTIALS');
});

test('serves the OpenAPI document and Swagger UI without API credentials', async () => {
  const { app } = createTestApp();
  const specification = await request(app).get('/openapi.json');
  const docs = await request(app).get('/docs/');
  assert.equal(specification.status, 200);
  assert.equal(specification.body.openapi, '3.0.3');
  assert.ok(specification.body.paths['/api/card/block']);
  assert.equal(docs.status, 200);
  assert.match(docs.text, /swagger-ui/);
});

test('authenticates a customer and returns a signed context without the PIN', async () => {
  const { app, calls } = createTestApp();
  const response = await request(app).post('/api/authenticate').set(headers).send({ accountNumber: '100001001', pin: '2468' });
  assert.equal(response.status, 200);
  assert.equal(response.body.authenticated, true);
  assert.equal(response.body.customerId, 1);
  assert.ok(response.body.sessionToken);
  assert.equal(response.body.pin, undefined);
  assert.equal(calls.filter((call) => call.type === 'auth').length, 1);
});

test('uses a generic response for invalid credentials', async () => {
  const { app } = createTestApp({ database: { findCustomerByAccount: async () => null } });
  const response = await request(app).post('/api/authenticate').set(headers).send({ accountNumber: '100001001', pin: '2468' });
  assert.equal(response.status, 401);
  assert.equal(response.body.reason, 'AUTHENTICATION_FAILED');
});

test('requires a signed authentication context for balance', async () => {
  const { app, token } = createTestApp();
  const otherToken = issueAuthToken({ ...customer, id: 2 }, secret, '15m');
  const missing = await request(app).post('/api/balance').set(headers).send({});
  const valid = await request(app).post('/api/balance').set(headers).send({ sessionToken: token });
  const other = await request(app).post('/api/balance').set(headers).send({ sessionToken: otherToken });
  assert.equal(missing.status, 401);
  assert.deepEqual(valid.body, { success: true, customerId: 1, balance: 82450.75, currency: 'INR' });
  assert.deepEqual(other.body, { success: true, customerId: 2, balance: 82450.75, currency: 'INR' });
});

test('rejects an extra closing brace as a client error', async () => {
  const { app } = createTestApp();
  const response = await request(app).post('/api/card/block')
    .set(headers)
    .set('Content-Type', 'application/json')
    .send('{"sessionToken":"token"}}');
  assert.equal(response.status, 400);
  assert.equal(response.body.reason, 'INVALID_JSON');
});

test('blocks a card and creates a ticket through the scoped service', async () => {
  const { app, token } = createTestApp();
  const response = await request(app).post('/api/card/block')
    .set(headers)
    .send({ sessionToken: token, lastFour: '4821', reason: 'Card lost', idempotencyKey: 'call-00123' });
  assert.deepEqual(response.body, { success: true, ticketNumber: 'CARD-TEST-001', cardStatus: 'BLOCKED', lastFour: '4821' });
});

test('sends SMS only for a verified blocked ticket and records delivery', async () => {
  const { app, token, calls } = createTestApp();
  const response = await request(app).post('/api/notification/sms')
    .set(headers)
    .send({ sessionToken: token, ticketNumber: 'CARD-TEST-001', message: 'Your card was blocked.' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(response.body, { success: true, channel: 'SMS', messageId: 'PENDING' });
  assert.deepEqual(calls.find((call) => call.type === 'sms').request, {
    to: customer.phone,
    body: 'Your card was blocked.'
  });
  assert.deepEqual(calls.find((call) => call.id === 7).values, { status: 'SENT', provider_message_id: 'SM-test-001' });
});

test('reports SMS failure without claiming the card block failed', async () => {
  const { app, token, calls } = createTestApp({ smsProvider: { sendSms: async () => { throw new Error('Twilio unavailable'); } } });
  const originalConsoleError = console.error;
  const loggedErrors = [];
  console.error = (message) => loggedErrors.push(JSON.parse(message));

  try {
  const response = await request(app).post('/api/notification/sms')
    .set(headers)
    .send({ sessionToken: token, ticketNumber: 'CARD-TEST-001', message: 'Your card was blocked.' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(response.body, { success: true, channel: 'SMS', messageId: 'PENDING' });
  assert.deepEqual(calls.find((call) => call.id === 7).values, { status: 'FAILED' });
  assert.deepEqual(loggedErrors, [{
    level: 'error',
    event: 'SMS_DELIVERY_FAILED',
    requestId: response.headers['x-request-id'],
    customerId: 1,
    ticketNumber: 'CARD-TEST-001',
    error: 'Twilio unavailable'
  }]);
  } finally {
    console.error = originalConsoleError;
  }
});
