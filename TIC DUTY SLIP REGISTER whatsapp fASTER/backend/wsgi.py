"""WSGI entry point for Hostinger Python App / Passenger deployments."""

try:
    # Loaded as the `backend.wsgi` package submodule, e.g. by the Procfile's
    # `gunicorn backend.wsgi:application` from the project root.
    from .app import app as application
except ImportError:
    # Loaded with `backend/` itself on sys.path, e.g. by Passenger.
    from app import app as application
