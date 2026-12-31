from contextlib import asynccontextmanager
import importlib.util
import logging
import os
import sys
from pathlib import Path

# The API's route helpers live beside this package. Vercel imports this module
# from the repository root, so make their deployed module path explicit too.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.wsgi import WSGIMiddleware
from .config import settings
from .database import client, ensure_indexes
from .routers import auth, bookings, dispatch, employees, maps, resources

log = logging.getLogger("tic-api")


@asynccontextmanager
async def lifespan(_: FastAPI):
    mongo_url_configured = bool(os.getenv("MONGO_URL") or os.getenv("MONGODB_URI"))
    if os.getenv("VERCEL") == "1":
        # A serverless cold start must not wait on MongoDB before it can serve
        # the independent WSGI Duty Slip mount. Mongo-backed handlers connect
        # when called; provision their indexes outside the request lifecycle.
        log.info("Skipping MongoDB index setup during Vercel function startup.")
    elif mongo_url_configured:
        ensure_indexes()
    else:
        log.warning("MongoDB URL is not configured; Mongo-backed API routes will be unavailable.")
    yield
    client.close()


app = FastAPI(title="TIC Company Operations API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                   allow_headers=["Content-Type", "X-CSRF-Token"])


def mount_duty_slip_app() -> None:
    """Serve the Flask Duty Slip app below /duty-slip in this FastAPI app."""
    if os.getenv("VERCEL") == "1":
        # Vercel's deployment bundle is read-only. The Flask app writes caches,
        # JSON fallbacks, exports, and uploads during initialization and use.
        os.environ["TIC_DATA_DIR"] = "/tmp/tic-duty-slip-data"
        os.environ["TIC_UPLOADS_DIR"] = "/tmp/tic-duty-slip-uploads"
        os.environ["SESSION_COOKIE_SECURE"] = "true"

    repo_root = Path(__file__).resolve().parents[2]
    duty_backend = repo_root / "TIC DUTY SLIP REGISTER whatsapp fASTER" / "backend"
    duty_app_file = duty_backend / "app.py"
    if not duty_app_file.is_file():
        raise RuntimeError(f"Duty Slip application is missing: {duty_app_file}")

    # The Flask app imports its sibling database module as `database`.
    # Loading its directory first keeps the original source in the same repo.
    duty_backend_text = str(duty_backend)
    if duty_backend_text not in sys.path:
        sys.path.insert(0, duty_backend_text)

    spec = importlib.util.spec_from_file_location("tic_duty_slip_wsgi_app", duty_app_file)
    if spec is None or spec.loader is None:
        raise RuntimeError("Could not load the Duty Slip Flask application.")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    app.mount("/duty-slip", WSGIMiddleware(module.app), name="duty-slip")


mount_duty_slip_app()


@app.get("/", tags=["system"])
def service_index():
    return {"service": "TIC API", "duty_slip": "/duty-slip/"}


app.include_router(auth.router)
app.include_router(employees.router)
app.include_router(bookings.router)
app.include_router(bookings.website_router)
app.include_router(resources.router)
app.include_router(maps.router)
app.include_router(dispatch.router)


@app.get("/health", tags=["system"])
def health():
    client.admin.command("ping")
    return {"status": "ok", "database": "ok"}


@app.get("/api/v1/health", tags=["system"])
def api_health():
    client.admin.command("ping")
    return {"status": "ok", "database": "ok"}
