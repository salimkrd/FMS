# FESTIO public enquiry form — production setup

The homepage contact form sends `POST /api/enquiry` to a server-side Resend email integration. It **does not** automatically send through Gmail, and it must not claim success unless the delivery provider accepts the request.

## Configure delivery

1. In Resend, verify a sending domain/subdomain that you own. Do not set the From address until domain verification succeeds. A dedicated sending subdomain (e.g. `mail.festio.site`) can separate email DNS from the main website.
2. Create a restricted Resend API key.
3. In **Vercel → Project → Settings → Environment Variables**, set the following for **Production**:
   - `RESEND_API_KEY` — server-only Resend API key (never prefix with `NEXT_PUBLIC_`).
   - `FESTIO_ENQUIRY_FROM_EMAIL` — verified-domain sender, for example `FESTIO <enquiries@mail.festio.site>` **only after** that domain is verified.
   - `FESTIO_ENQUIRY_TO_EMAIL` — inbox where enquiries should be delivered.
4. Leave `NEXT_PUBLIC_ENQUIRY_ENDPOINT` unset so the form uses the default `/api/enquiry`. Remove a stale external endpoint override if one is configured.
5. Redeploy the Production build. Confirm a real test enquiry reaches the inbox and that Reply opens the visitor's email via the Reply-To header. Check spam/junk if needed.
6. In Google Analytics → Realtime, confirm `generate_lead` appears only after the API accepts a test enquiry. Mark it as a key event if desired.

## Behaviour

- Required fields are validated in both browser and server.
- The server constructs and escapes the email body, without trusting client-submitted Subject or email destination.
- Failed or unconfigured delivery returns a non-2xx response. The interface preserves the user's message and offers explicit Gmail / WhatsApp manual alternatives. These alternatives do **not** register a confirmed lead.
- A successful provider API response means **accepted for delivery**, not guaranteed inbox arrival.
- The API key and destination address remain server-side. No visitor email, message, or phone number is sent to GA4.
- A hidden field discourages basic bot spam; this is **not** a complete spam-control mechanism. Configure provider/domain rate limits, Vercel WAF, and/or an abuse-resistant verification service if volume increases. Do not assume in-memory throttling would work reliably across serverless instances.

## Smoke tests

- Invalid email / blank required field → browser validation.
- No Resend environment variables → 503 with a clear manual-contact fallback.
- Configured endpoint and correct sender → successful provider-accepted acknowledgement and `generate_lead`.
- Provider failure → no success acknowledgement and no `generate_lead`.
- Submitting twice rapidly → the form disables the submit button while pending.
