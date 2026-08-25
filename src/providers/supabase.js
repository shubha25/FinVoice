import { createClient } from '@supabase/supabase-js';

export const createSupabaseProvider = ({ url, secretKey }) => {
  const client = createClient(url, secretKey, { auth: { persistSession: false } });

  const unwrap = async (query) => {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  };

  return {
    findCustomerByAccount: (accountNumber) => unwrap(
      client.from('customers').select('*').eq('account_number', accountNumber).maybeSingle()
    ),
    findCustomerById: (id) => unwrap(
      client.from('customers').select('id, account_number, name, phone, email, balance').eq('id', id).maybeSingle()
    ),
    getBalance: (id) => unwrap(
      client.from('customers').select('id, balance').eq('id', id).maybeSingle()
    ),
    blockCardAndCreateTicket: async ({ customerId, lastFour, reason, idempotencyKey }) => {
      const { data, error } = await client.rpc('block_card_and_create_ticket', {
        p_customer_id: customerId,
        p_last_four: lastFour,
        p_reason: reason,
        p_idempotency_key: idempotencyKey
      });
      if (error) throw error;
      return data;
    },
    findTicket: (ticketNumber) => unwrap(
      client.from('tickets').select('ticket_number, customer_id, card_status, status').eq('ticket_number', ticketNumber).maybeSingle()
    ),
    saveSmsNotification: (notification) => unwrap(
      client.from('sms_notifications').insert(notification).select('id').single()
    ),
    updateSmsNotification: (id, values) => unwrap(
      client.from('sms_notifications').update(values).eq('id', id).select('id').single()
    ),
    recordAuthenticationAttempt: (attempt) => client.from('authentication_attempts').insert(attempt),
    recordAuditEvent: (event) => client.from('audit_events').insert(event)
  };
};
