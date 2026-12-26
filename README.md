# Travel Info Centre website

React and Vite frontend with a FastAPI API, self-hosted MongoDB, local file uploads, and an authenticated admin dashboard.

## Local frontend development

```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev
```

## Self-hosted deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Docker Compose, Nginx, TLS, secrets, backup, and restore setup. MongoDB and uploaded files remain on the self-hosted server.
