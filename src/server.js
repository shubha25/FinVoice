import { config, validateProductionConfig } from './config.js';
import { createApp } from './app.js';
import { createSupabaseProvider } from './providers/supabase.js';
import { createTwilioProvider } from './providers/twilio.js';
import { createServices } from './services.js';

validateProductionConfig();
const database = createSupabaseProvider({ url: config.supabaseUrl, secretKey: config.supabaseSecretKey });
const smsProvider = createTwilioProvider({ accountSid: config.twilioAccountSid, authToken: config.twilioAuthToken, from: config.twilioPhoneNumber });
const services = createServices({ database, smsProvider, authTokenSecret: config.authTokenSecret, authTokenTtl: config.authTokenTtl });

createApp({ services, aidaApiKey: config.aidaApiKey, authTokenSecret: config.authTokenSecret })
  .listen(config.port, () => console.log(`FinVoice backend listening on port ${config.port}`));
