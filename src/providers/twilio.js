import twilio from 'twilio';

export const createTwilioProvider = ({ accountSid, authToken, from }) => {
  const client = twilio(accountSid, authToken);
  return {
    sendSms: ({ to, body }) => client.messages.create({ body, from, to })
  };
};
