import bcrypt from 'bcryptjs';
import { AppError } from './errors.js';
import { issueAuthToken } from './auth-token.js';

const genericAuthFailure = () => new AppError(401, 'AUTHENTICATION_FAILED', 'The account details could not be verified.');

export const createServices = ({ database, smsProvider, authTokenSecret, authTokenTtl }) => ({
  async authenticate({ accountNumber, pin, requestId }) {
    const customer = await database.findCustomerByAccount(accountNumber);
    const valid = customer ? await bcrypt.compare(pin, customer.pin_hash) : false;
    await database.recordAuthenticationAttempt({ account_number: accountNumber, succeeded: valid, request_id: requestId });
    await database.recordAuditEvent({ event_type: 'AUTHENTICATION_ATTEMPT', customer_id: customer?.id || null, request_id: requestId, metadata: { succeeded: valid } });
    if (!valid) throw genericAuthFailure();

    return {
      authenticated: true,
      customerId: customer.id,
      name: customer.name,
      accountNumber: customer.account_number,
      phone: customer.phone,
      email: customer.email,
      sessionToken: issueAuthToken(customer, authTokenSecret, authTokenTtl)
    };
  },

  async getBalance({ authenticatedCustomer }) {
    const customerId = authenticatedCustomer.customerId;
    const account = await database.getBalance(customerId);
    if (!account) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'The account could not be found.');
    return { success: true, customerId, balance: Number(account.balance), currency: 'INR' };
  },

  async blockCard({ lastFour, reason, idempotencyKey, authenticatedCustomer, requestId }) {
    const customerId = authenticatedCustomer.customerId;
    console.debug(JSON.stringify({
      level: 'debug',
      event: 'CARD_BLOCK_STARTED',
      requestId,
      customerId,
      lastFour,
      idempotencyKey
    }));
    try {
      const result = await database.blockCardAndCreateTicket({ customerId, lastFour, reason, idempotencyKey });
      console.debug(JSON.stringify({
        level: 'debug',
        event: 'CARD_BLOCK_RESULT',
        requestId,
        customerId,
        lastFour,
        result
      }));
      if (!result?.success) return result;
      await database.recordAuditEvent({ event_type: 'CARD_BLOCKED', customer_id: customerId, request_id: requestId, metadata: { ticketNumber: result.ticketNumber, lastFour } });
      console.debug(JSON.stringify({
        level: 'debug',
        event: 'CARD_BLOCK_AUDIT_RECORDED',
        requestId,
        customerId,
        ticketNumber: result.ticketNumber
      }));
      return { success: true, ticketNumber: result.ticketNumber, cardStatus: 'BLOCKED', lastFour };
    } catch (error) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'CARD_BLOCK_FAILED',
        requestId,
        customerId,
        lastFour,
        error: error.message
      }));
      if (error.message?.includes('CARD_NOT_FOUND')) return { success: false, reason: 'CARD_NOT_FOUND' };
      if (error.message?.includes('CARD_ALREADY_BLOCKED')) return { success: false, reason: 'CARD_ALREADY_BLOCKED' };
      throw error;
    }
  },

  async sendConfirmationSms({ ticketNumber, message, authenticatedCustomer, requestId }) {
    const customerId = authenticatedCustomer.customerId;
    const [customer, ticket] = await Promise.all([
      database.findCustomerById(customerId),
      database.findTicket(ticketNumber)
    ]);
    if (!customer || !ticket || ticket.customer_id !== customerId || ticket.card_status !== 'BLOCKED') {
      throw new AppError(400, 'INVALID_BLOCK_CONFIRMATION', 'The confirmation cannot be sent for this ticket.');
    }

    const notification = await database.saveSmsNotification({ customer_id: customerId, ticket_number: ticketNumber, phone: customer.phone, message, status: 'PENDING' });
    void smsProvider.sendSms({ to: customer.phone, body: message }).then(async (result) => {
      await database.updateSmsNotification(notification.id, { status: 'SENT', provider_message_id: result.sid });
      await database.recordAuditEvent({ event_type: 'SMS_SENT', customer_id: customerId, request_id: requestId, metadata: { ticketNumber } });
    }).catch(async (error) => {
      console.error(JSON.stringify({
        level: 'error',
        event: 'SMS_DELIVERY_FAILED',
        requestId,
        customerId,
        ticketNumber,
        error: error.message
      }));
      await database.updateSmsNotification(notification.id, { status: 'FAILED' });
      await database.recordAuditEvent({ event_type: 'SMS_FAILED', customer_id: customerId, request_id: requestId, metadata: { ticketNumber } });
    });
    return { success: true, channel: 'SMS', messageId: 'PENDING' };
  }
});
