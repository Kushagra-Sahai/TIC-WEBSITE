from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import client, ensure_indexes
from .routers import auth, bookings, dispatch, employees, maps, resources


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_indexes()
    yield
    client.close()


app = FastAPI(title="TIC Company Operations API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                   allow_headers=["Content-Type", "X-CSRF-Token"])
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
