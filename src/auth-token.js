import jwt from 'jsonwebtoken';
import { AppError } from './errors.js';

export const issueAuthToken = (customer, secret, expiresIn) => jwt.sign(
  { customerId: customer.id, accountNumber: customer.account_number },
  secret,
  { expiresIn, subject: 'aida-authenticated-customer' }
);

export const requireCustomerToken = (secret) => (request, response, next) => {
  const token = request.body?.sessionToken || '';
  try {
    if (!token) throw new Error('missing token');
    request.authenticatedCustomer = jwt.verify(token, secret);
    next();
  } catch (error) {
    console.warn(JSON.stringify({
      level: 'warn',
      event: 'CUSTOMER_TOKEN_REJECTED',
      requestId: request.id,
      method: request.method,
      path: request.originalUrl,
      error: error.message
    }));
    next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Please authenticate before requesting account information.'));
  }
};

