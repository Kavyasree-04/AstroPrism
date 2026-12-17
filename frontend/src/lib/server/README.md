# Server database foundation

`db.ts` exposes a lazy PostgreSQL pool for server-side Next.js code. It is marked
with `server-only`; do not import it from Client Components or browser code.

Set `DATABASE_URL` in the frontend server environment (locally in
`frontend/.env.local`, or in the deployment environment). Use the Neon pooled
connection URL and the restricted `astroprism_runtime` credentials. Never prefix
this variable with `NEXT_PUBLIC_` or expose it to the browser.

Authentication, customer operations, and admin operations run through these
Next.js server-only modules. The Express backend is not part of the Vercel
deployment architecture. Its source, tests, docs, and local first-admin
provisioning CLI remain in `backend/` as legacy local material.

This module only configures the connection pool. It does not connect until a
caller runs a query, and it does not define queries or change database objects.

Authentication uses the restricted database runtime role and the existing
`register_customer` function. Login and current-user checks only read user rows.
The application currently uses stateless JWTs: logout clears the browser cookie,
but a copied token remains valid until expiry unless its account is suspended.
Signup and login use an atomic sliding-window limiter through the Upstash Redis
REST API. Configure `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` in the server environment. The limiter fails closed
if these values are missing or the shared store cannot be reached. It uses the
Vercel-overwritten `x-forwarded-for` header and HMACs the client address with
`AUTH_JWT_SECRET` before using it as a Redis key.
