# Backend failure notes and prevention

This file records the deployment mistakes and debugging gaps from the Render +
Vercel Duty Slip integration. It deliberately separates confirmed facts from
theories so the next person does not repeat speculative fixes.

## Confirmed problems

1. **The Vercel Root Directory was set to `backend`.** The integration needs the
   repository root because the FastAPI app, the Duty Slip app, and its static
   files are in different top-level folders. Clear the Root Directory field in
   Vercel and save it.
2. **The Render static rewrite catch-all was above the Duty Slip rules.** A
   `/* -> /index.html` rule there intercepts `/duty-slip`. Keep specific
   `/duty-slip` rules above that catch-all.
3. **FastAPI startup ran Mongo index creation before serving Duty Slip.** Duty
   Slip does not use MongoDB, but its mount shares the FastAPI lifecycle. The
   Vercel lifecycle now skips index creation; normal non-Vercel startup still
   initializes indexes.
4. **The Vercel function bundle did not include every folder used by Flask.**
   Flask serves pages from the nested `frontend` folder as well as `backend`
   and `public`. The include pattern now names all three.
5. **The Render static service environment contained backend secrets.** A static
   site does not pass its environment to a Vercel function. Put backend
   variables in Vercel. Render only needs build-time frontend settings such as
   `VITE_API_URL`.
6. **Duty Slip uses JSON storage in the current environment.** Vercel `/tmp` is
   temporary. It is suitable for runtime scratch files, not durable slips,
   employee records, or uploads. Production requires durable database and file
   storage.

## Assistant debugging mistakes

- I recommended changing Render rewrites before confirming that Vercel had a
  live `/duty-slip` route.
- I told you to redeploy an earlier commit before checking which Vercel
  deployment was actually active.
- I initially added a Vercel function shim and then changed to a FastAPI
  entrypoint without first obtaining the runtime stack trace.
- I treated MongoDB as missing even though your Vercel environment screenshot
  showed Mongo variables. The later Vercel fix skips Mongo index setup during
  serverless startup regardless of whether those variables are present.
- I called likely causes fixes before verifying a successful live request.
- I did not obtain the runtime stack trace. The local Vercel CLI token is
  invalid, so `vercel logs --request-id ...` could not read your logs.

## Current status

- `main` has the Vercel root entrypoint configured as
  `backend.app.main:app`.
- The FastAPI app mounts the Flask Duty Slip app at `/duty-slip`.
- Vercel startup skips Mongo index setup and places Duty Slip scratch files in
  `/tmp`.
- The latest reported request still returned `500 FUNCTION_INVOCATION_FAILED`:
  `pdx1::z9f65-1798714696156-54bbe0ebe89f`.
- The exact exception for that request is **not confirmed**. The Vercel runtime
  logs are required before claiming the remaining cause is fixed.

## Debugging steps for the next agent

1. Confirm Vercel **Root Directory** is blank (repository root), then confirm
   Production is running the latest `main` commit.
2. In Vercel, open the failed deployment's **Logs** or **Runtime Logs** and
   locate the request ID above. Capture the Python traceback, not just the
   `FUNCTION_INVOCATION_FAILED` summary.
3. Check that the traceback is from the expected entrypoint
   `backend.app.main:app` and that the nested Duty Slip `backend`, `frontend`,
   and `public` folders are in the function bundle.
4. Do not infer the cause from a successful build. A successful build does not
   verify function startup or a live `/duty-slip/` request.
5. After a code change, verify these live requests on the production domain:
   - `/` returns the TIC API service index.
   - `/duty-slip/` returns the Duty Slip login page.
   - `/duty-slip/api/session` returns a session response (unauthenticated is
     expected before login).
6. Do not use Render's static-site environment as if it were Vercel function
   environment. Keep secrets out of screenshots and rotate any credentials
   already exposed in screenshots.
