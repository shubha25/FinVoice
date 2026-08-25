# FinVoice Banking Bot Backend

A secure REST backend for an Enterprise Bot AIDA voice agent. AIDA handles voice conversation and agentic tool selection; this service owns authentication, authorization, database state, card blocking, ticket creation, and SMS delivery.

## Run locally

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in all values.
4. In the Supabase Dashboard, open the new project and copy its Project URL from the Connect dialog into `SUPABASE_URL`.
5. In Settings > API Keys, create or copy a server-only Secret key (`sb_secret_...`) into `SUPABASE_SECRET_KEY`. Never expose this key to a browser or commit it.
6. Apply every file in `supabase/migrations/` in filename order in the project's SQL Editor.
7. Replace the three seed hash placeholders in `supabase/seed.sql` with bcrypt hashes, then run it in the project's SQL Editor.
8. Run `npm start`.

Open the interactive API reference at `http://localhost:3000/docs/`. The machine-readable OpenAPI document is available at `http://localhost:3000/openapi.json`.

Every AIDA request requires `X-API-Key: <AIDA_API_KEY>`. Authentication returns a short-lived `sessionToken`; include it in the request body for the other three tools.

## AIDA tools

| Tool | Method | Endpoint |
| --- | --- | --- |
| `authenticate_caller` | POST | `/api/authenticate` |
| `get_account_balance` | POST | `/api/balance` |
| `block_card_and_create_ticket` | POST | `/api/card/block` |
| `send_confirmation_sms` | POST | `/api/notification/sms` |

Authentication body: `{ "accountNumber": "100001001", "pin": "2468" }`.

Balance body: `{ "sessionToken": "<sessionToken>" }`.

Block body: `{ "sessionToken": "<sessionToken>", "lastFour": "4821", "reason": "Card lost", "idempotencyKey": "unique-call-id" }`.

SMS body: `{ "sessionToken": "<sessionToken>", "ticketNumber": "CARD-...", "message": "Your card has been blocked." }`. The API returns `PENDING` immediately and records the eventual Twilio submission result asynchronously.

The backend ignores caller-supplied name and phone values and loads registered contact data from Supabase. SMS is sent through Twilio only after a successful card block ticket is verified.

## Security boundaries

- PINs are verified with bcrypt and never returned or logged.
- Customer scope is derived from the signed session token in each tool request body.
- Card blocking and ticket creation run in one Postgres transaction through an RPC function.
- An idempotency key prevents retrying a tool call from creating multiple tickets.
- Twilio and Supabase secrets remain in backend environment variables.
- Use HTTPS when exposing this API to AIDA, such as a deployed host or an HTTPS tunnel during development.
