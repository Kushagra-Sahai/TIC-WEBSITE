# Travel Info Centre website

React and Vite frontend with a FastAPI API, self-hosted MongoDB, local file uploads, and an authenticated admin dashboard. The Flask and plain JavaScript Duty Slip Register in `TIC DUTY SLIP REGISTER whatsapp fASTER/` is wired into the self-hosted site at `/duty-slip/` and linked from the Company & Legal footer. Its admin and employee accounts also provide the shared staff portal login.

## Local frontend development

Start the Duty Slip Flask app in one PowerShell window:

```powershell
cd "C:\Users\HP\OneDrive\Desktop\tic\tic website page\TIC DUTY SLIP REGISTER whatsapp fASTER"
$env:PORT = "3001"
$env:TRUSTED_PROXY_HOPS = "1"
$env:SESSION_COOKIE_SECURE = "false"
py -3.11 backend\app.py
```

Then start the website in a second PowerShell window:

```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev
```

The Vite dev server proxies `/duty-slip/` to Flask on port 3001 so it does not collide with Vite on port 3000. Create accounts in Duty Slip Users; those credentials sign in at `/staff/login` and the Duty Slip Register. See the duty slip app's `AGENT_HANDOFF.md` for implementation notes and its README for app setup.

## Self-hosted deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Docker Compose, Nginx, TLS, secrets, backup, and restore setup. Set the duty-slip secrets listed in `.env.example` before starting Compose. MongoDB and uploaded files remain on the self-hosted server.

The Duty Slip Register's provider/car/driver management and separate provider workbooks are documented in [`TIC DUTY SLIP REGISTER whatsapp fASTER/docs/PROVIDER_MANAGEMENT.md`](TIC%20DUTY%20SLIP%20REGISTER%20whatsapp%20fASTER/docs/PROVIDER_MANAGEMENT.md).
