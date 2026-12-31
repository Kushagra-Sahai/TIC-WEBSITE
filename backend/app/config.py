from dataclasses import dataclass
import os
from pathlib import Path

from dotenv import load_dotenv


# The workspace root is the single local configuration file for both services.
load_dotenv(Path(__file__).resolve().parents[2] / ".env", override=False)


@dataclass(frozen=True)
class Settings:
    mongo_url: str = os.getenv("MONGO_URL", "mongodb://mongo:27017")
    mongo_database: str = os.getenv("MONGO_DATABASE", "tic_database")
    jwt_secret: str = os.getenv("JWT_SECRET") or os.getenv("SESSION_SECRET", "")
    jwt_issuer: str = os.getenv("JWT_ISSUER", "tic-api")
    access_minutes: int = int(os.getenv("ACCESS_TOKEN_MINUTES", "15"))
    refresh_days: int = int(os.getenv("REFRESH_TOKEN_DAYS", "14"))
    cookie_secure: bool = os.getenv("COOKIE_SECURE", "true").lower() == "true"
    cookie_samesite: str = os.getenv("COOKIE_SAMESITE", "strict")
    storage_dir: str = os.getenv("STORAGE_DIR", "/srv/tic/storage")
    cors_origins: tuple[str, ...] = tuple(dict.fromkeys(
        [x.strip() for x in os.getenv("CORS_ORIGINS", "").split(",") if x.strip()]
        + ["https://tic-website-86gk.onrender.com"]
    ))


settings = Settings()
