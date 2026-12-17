# AstroPrism Legacy Express API and Provisioning Tools

The application runtime now uses Next.js server-only modules in `frontend/` and
does not deploy or call this Express API. This directory is retained for its
local first-admin provisioning CLI, historical backend tests, and migration
reference material. Do not configure it as a Vercel function or public service.

## Implemented endpoints

Authentication:

- `POST /api/auth/register`: validates `fullName`, `email`, `password`; creates
  customers only through `public.register_customer`; hashes passwords with
  bcrypt; returns a generic `202` for both new and duplicate addresses.
- `POST /api/auth/login`: issues an HS256 JWT with user ID in `sub`; sends it
  only in an HttpOnly `astroprism_session` cookie. The cookie is Secure in
  production, SameSite=Lax, scoped to `/api`, and expires with the access token.
- `GET /api/auth/me`: returns the current active user from the database.
- `POST /api/auth/logout`: requires the configured frontend Origin and clears
  the cookie. JWTs are stateless, so logout clears this browser's cookie but
  cannot revoke a copied token. It remains valid until its short expiration or
  account suspension. Immediate global revocation would require a token
  denylist/session store or per-user token-version state.

Customer routes (require an active customer cookie session):

- `GET /api/customer/dashboard`: customer, introductory entitlement, appointment
  history, and future available slots.
- `GET /api/customer/appointments` and `GET /api/customer/slots`.
- `POST /api/customer/appointments` with `{ "slotId": "<uuid>" }`: calls the
  atomic booking database function and returns the pending appointment ID.
- `POST /api/customer/appointments/:appointmentId/cancel`: cancels only the
  authenticated customer's pending or confirmed appointment by calling the
  customer-owned cancellation function. The existing status trigger performs
  the one-time entitlement restoration and slot release in the same transaction.

Admin routes (require the current active database role to be admin):

- `GET /api/admin/dashboard`, `/appointments`, `/slots`, and `/customers`.
- `POST /api/admin/slots` with an offset-aware `startsAt` and
  `durationMinutes` of 30 or 60; `DELETE /api/admin/slots/:slotId`.
- `PATCH /api/admin/appointments/:appointmentId/status` with confirmed,
  completed, or cancelled.
- `PATCH /api/admin/customers/:customerId/status` with active or suspended.

All state changes call the approved SQL functions. Repositories issue SELECTs
for reads and function calls for writes; they do not issue direct table DML.
Actor IDs come from the authenticated cookie's verified JWT subject and current
user row, never request input. Authorization runs for each protected request,
so suspended accounts and changed roles take effect without waiting for token
expiry. Mutating routes require the exact configured frontend Origin; CORS allows
credentials only from that configured origin.

## Customer cancellation migration

`database/migrations/202612160002_customer_cancel_appointment.sql` adds
`public.customer_cancel_appointment(uuid, uuid)` and grants its execution only
to `astroprism_runtime`. Apply this incremental migration only after confirming
the baseline exists, using the migration owner. Do not replay the baseline or
run this SQL as the Express runtime role. Until the incremental migration is
applied to the target database, this endpoint will return a safe server error.

## Runtime configuration

Express must use the restricted `astroprism_runtime` database credential, kept
only in ignored `backend/.env`. It needs SELECT on the four application tables
and EXECUTE on the approved signup, booking, cancellation, and admin functions. It must
not receive direct table writes or schema CREATE. The schema migration and
Neon role state are managed separately; this API work does not change them.

Configure `AUTH_JWT_SECRET` with at least 32 random bytes and set
`FRONTEND_ORIGIN` to the deployed frontend origin. Never put `DATABASE_URL` or
the JWT secret in frontend variables. In production, the API is HTTPS-only for
the Secure cookie. Rate limiting is per process by default; multi-instance
deployment should configure a shared limiter store and correctly scoped proxy
trust.

## Verification

Backend HTTP tests use an in-memory repository; they do not mutate Neon. A
separate read-only integration check can exercise the PostgreSQL repository
queries using the restricted runtime connection. No frontend source or
Supabase implementation is modified by this backend stage.
