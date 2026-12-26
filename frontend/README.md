<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

## Self-hosted deployment

See the repository-level [DEPLOYMENT.md](../DEPLOYMENT.md) for the Docker, Nginx, MongoDB, HTTPS, admin, and backup setup.

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/23f94ba9-dd2c-4985-bae3-0f85a3f4d752

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
