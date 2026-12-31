"""MySQL/MariaDB persistence for the production Hostinger deployment.

The Flask app keeps its established dictionary-shaped records during the
migration.  This repository persists those records in normalized domain tables
with indexed business columns, so no application data depends on JSON files in
production.
"""

from __future__ import annotations

import json
import hashlib
import os
import ssl as ssl_lib
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from queue import Empty, Queue
from typing import Any, Iterator
from urllib.parse import unquote, urlparse


class DatabaseConfigurationError(RuntimeError):
    pass


class DatabaseStorageError(RuntimeError):
    pass


COLLECTIONS = {
    "cars": ("fleet_records", "car_number"),
    "providers": ("car_providers", "provider_id"),
    "drivers": ("drivers", "driver_id"),
    "employees": ("users", "user_key"),
    "slips": ("duty_slips", "slip_no"),
    "submissions": ("driver_submissions", "slip_no"),
}


@dataclass(frozen=True)
class DatabaseConfig:
    host: str
    port: int
    user: str
    password: str
    database: str


def database_config_from_environment() -> DatabaseConfig:
    """Read either DATABASE_URL or Hostinger's separate MYSQL_* variables."""
    database_url = (os.environ.get("DATABASE_URL") or "").strip()
    if database_url:
        parsed = urlparse(database_url.replace("mysql+pymysql://", "mysql://", 1))
        if parsed.scheme not in {"mysql", "mariadb"} or not parsed.hostname or not parsed.path:
            raise DatabaseConfigurationError("DATABASE_URL must be a MySQL/MariaDB connection URL.")
        return DatabaseConfig(
            host=parsed.hostname,
            port=parsed.port or 3306,
            user=unquote(parsed.username or ""),
            password=unquote(parsed.password or ""),
            database=parsed.path.lstrip("/"),
        )

    values = {
        "host": (os.environ.get("MYSQL_HOST") or "").strip(),
        "user": (os.environ.get("MYSQL_USER") or "").strip(),
        "password": os.environ.get("MYSQL_PASSWORD") or "",
        "database": (os.environ.get("MYSQL_DATABASE") or "").strip(),
    }
    missing = [name for name, value in values.items() if not value and name != "password"]
    if missing:
        raise DatabaseConfigurationError(
            "Set DATABASE_URL or MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE."
        )
    try:
        port = int((os.environ.get("MYSQL_PORT") or "3306").strip())
    except ValueError as exc:
        raise DatabaseConfigurationError("MYSQL_PORT must be a valid number.") from exc
    return DatabaseConfig(port=port, **values)


class MySQLStorage:
    """Small PyMySQL repository with explicit transactions and parameterized SQL."""

    def __init__(self, config: DatabaseConfig):
        self.config = config
        try:
            pool_size = int((os.environ.get("MYSQL_POOL_SIZE") or "5").strip())
        except ValueError:
            pool_size = 5
        self._pool: Queue[Any] = Queue(maxsize=max(1, min(pool_size, 20)))

    @staticmethod
    def from_environment() -> "MySQLStorage":
        return MySQLStorage(database_config_from_environment())

    def _driver(self):
        try:
            import pymysql
        except ImportError as exc:  # pragma: no cover - exercised on Hostinger
            raise DatabaseConfigurationError(
                "PyMySQL is required for MySQL storage. Install backend/requirements.txt."
            ) from exc
        return pymysql

    def _ssl_context(self) -> ssl_lib.SSLContext | None:
        if (os.environ.get("MYSQL_SSL_DISABLED") or "").strip().lower() in {"1", "true", "yes"}:
            return None
        if self.config.host in {"localhost", "127.0.0.1"} and not os.environ.get("MYSQL_SSL_CA"):
            return None
        ca_path = (os.environ.get("MYSQL_SSL_CA") or "").strip()
        context = ssl_lib.create_default_context(cafile=ca_path or None)
        if not ca_path:
            # Hosted providers like Aiven require TLS but a CA file is optional;
            # without one we still encrypt the connection, just without verifying identity.
            context.check_hostname = False
            context.verify_mode = ssl_lib.CERT_NONE
        return context

    def _connection(self):
        pymysql = self._driver()
        try:
            return pymysql.connect(
                host=self.config.host,
                port=self.config.port,
                user=self.config.user,
                password=self.config.password,
                database=self.config.database,
                charset="utf8mb4",
                autocommit=False,
                cursorclass=pymysql.cursors.DictCursor,
                connect_timeout=10,
                read_timeout=20,
                write_timeout=20,
                ssl=self._ssl_context(),
            )
        except pymysql.MySQLError as exc:
            raise DatabaseStorageError("Unable to connect to the configured MySQL/MariaDB database.") from exc

    @contextmanager
    def transaction(self) -> Iterator[Any]:
        try:
            connection = self._pool.get_nowait()
            connection.ping(reconnect=True)
        except Empty:
            connection = self._connection()
        except Exception:
            connection = self._connection()
        reusable = True
        try:
            with connection.cursor() as cursor:
                yield cursor
            connection.commit()
        except Exception:
            connection.rollback()
            reusable = False
            raise
        finally:
            close_connection = True
            if reusable and getattr(connection, "open", False):
                try:
                    self._pool.put_nowait(connection)
                    close_connection = False
                except Exception:
                    close_connection = True
            if close_connection:
                connection.close()

    def initialize_schema(self) -> None:
        statements = [
            """
            CREATE TABLE IF NOT EXISTS schema_metadata (
                meta_key VARCHAR(191) PRIMARY KEY,
                meta_value LONGTEXT NOT NULL,
                updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                    ON UPDATE CURRENT_TIMESTAMP(6)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS users (
                user_key VARCHAR(191) PRIMARY KEY,
                username VARCHAR(191) NOT NULL,
                display_name VARCHAR(191) NOT NULL,
                role_name VARCHAR(32) NOT NULL DEFAULT 'employee',
                is_archived TINYINT(1) NOT NULL DEFAULT 0,
                payload LONGTEXT NOT NULL,
                created_at VARCHAR(40) NOT NULL DEFAULT '',
                updated_at VARCHAR(40) NOT NULL DEFAULT '',
                UNIQUE KEY uq_users_username (username),
                KEY idx_users_role_archived (role_name, is_archived)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS fleet_records (
                car_number VARCHAR(80) PRIMARY KEY,
                driver_name VARCHAR(191) NOT NULL DEFAULT '',
                driver_phone VARCHAR(80) NOT NULL DEFAULT '',
                is_archived TINYINT(1) NOT NULL DEFAULT 0,
                payload LONGTEXT NOT NULL,
                KEY idx_fleet_driver_phone (driver_phone)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS car_providers (
                provider_id VARCHAR(64) PRIMARY KEY,
                provider_name VARCHAR(191) NOT NULL,
                is_archived TINYINT(1) NOT NULL DEFAULT 0,
                payload LONGTEXT NOT NULL,
                UNIQUE KEY uq_provider_name (provider_name)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS drivers (
                driver_id VARCHAR(64) PRIMARY KEY,
                driver_name VARCHAR(191) NOT NULL,
                contact_number VARCHAR(40) NOT NULL DEFAULT '',
                is_archived TINYINT(1) NOT NULL DEFAULT 0,
                payload LONGTEXT NOT NULL,
                UNIQUE KEY uq_driver_identity (driver_name, contact_number)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS duty_slips (
                slip_no VARCHAR(40) PRIMARY KEY,
                car_number VARCHAR(80) NOT NULL DEFAULT '',
                duty_date VARCHAR(32) NOT NULL DEFAULT '',
                status VARCHAR(32) NOT NULL DEFAULT 'pending',
                driver_token_hash CHAR(64) NOT NULL DEFAULT '',
                is_archived TINYINT(1) NOT NULL DEFAULT 0,
                archived_at VARCHAR(40) NOT NULL DEFAULT '',
                created_at VARCHAR(40) NOT NULL DEFAULT '',
                updated_at VARCHAR(40) NOT NULL DEFAULT '',
                payload LONGTEXT NOT NULL,
                KEY idx_slips_active_date (is_archived, duty_date),
                KEY idx_slips_driver_token_hash (driver_token_hash),
                KEY idx_slips_car_number (car_number),
                KEY idx_slips_status (status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS driver_submissions (
                slip_no VARCHAR(40) PRIMARY KEY,
                submission_status VARCHAR(32) NOT NULL DEFAULT 'pending',
                submitted_at VARCHAR(40) NOT NULL DEFAULT '',
                opening_image VARCHAR(500) NOT NULL DEFAULT '',
                closing_image VARCHAR(500) NOT NULL DEFAULT '',
                payload LONGTEXT NOT NULL,
                CONSTRAINT fk_submission_slip FOREIGN KEY (slip_no)
                    REFERENCES duty_slips(slip_no) ON DELETE CASCADE,
                KEY idx_submissions_status (submission_status, submitted_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS slip_counters (
                counter_key VARCHAR(64) PRIMARY KEY,
                last_value BIGINT UNSIGNED NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS monthly_record_metadata (
                year_month CHAR(7) PRIMARY KEY,
                workbook_path VARCHAR(500) NOT NULL DEFAULT '',
                generated_at VARCHAR(40) NOT NULL DEFAULT '',
                record_count INT UNSIGNED NOT NULL DEFAULT 0,
                checksum CHAR(64) NOT NULL DEFAULT ''
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
            """
            CREATE TABLE IF NOT EXISTS audit_logs (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                actor_username VARCHAR(191) NOT NULL DEFAULT '',
                actor_role VARCHAR(32) NOT NULL DEFAULT '',
                action_name VARCHAR(80) NOT NULL,
                resource_type VARCHAR(80) NOT NULL,
                resource_id VARCHAR(191) NOT NULL DEFAULT '',
                ip_address VARCHAR(64) NOT NULL DEFAULT '',
                details LONGTEXT NOT NULL,
                created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                KEY idx_audit_created_at (created_at),
                KEY idx_audit_resource (resource_type, resource_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """,
        ]
        with self.transaction() as cursor:
            for statement in statements:
                cursor.execute(statement)
            # CREATE TABLE IF NOT EXISTS does not update installations that
            # already have the table, so add the lookup index as a migration.
            cursor.execute(
                "SHOW INDEX FROM duty_slips WHERE Key_name = %s",
                ("idx_slips_driver_token_hash",),
            )
            if not cursor.fetchone():
                cursor.execute(
                    "ALTER TABLE duty_slips ADD KEY idx_slips_driver_token_hash (driver_token_hash)"
                )
            cursor.execute(
                "INSERT IGNORE INTO slip_counters (counter_key, last_value) VALUES ('duty_slip', 0)"
            )

    @staticmethod
    def _collection_name_from_path(file_path: Path) -> str | None:
        names = {
            "cars.json": "cars",
            "providers.json": "providers",
            "drivers.json": "drivers",
            "employees.json": "employees",
            "slips.json": "slips",
            "submissions.json": "submissions",
        }
        return names.get(file_path.name)

    @staticmethod
    def _key_for_record(collection: str, record: dict[str, Any]) -> str:
        if collection == "cars":
            return str(record.get("car_number") or "").strip().upper()
        if collection == "providers":
            return str(record.get("id") or "").strip()
        if collection == "drivers":
            return str(record.get("id") or "").strip()
        if collection == "employees":
            return str(record.get("id") or record.get("username") or "").strip().casefold()
        return str(record.get("slipNo") or "").strip().upper()

    @staticmethod
    def _payload(row: dict[str, Any]) -> dict[str, Any]:
        try:
            payload = json.loads(row["payload"])
        except (KeyError, TypeError, json.JSONDecodeError) as exc:
            raise DatabaseStorageError("A stored record could not be decoded.") from exc
        if not isinstance(payload, dict):
            raise DatabaseStorageError("A stored record has an invalid payload.")
        return payload

    def read_collection(self, collection: str) -> list[dict[str, Any]]:
        if collection not in COLLECTIONS:
            raise DatabaseStorageError(f"Unsupported storage collection: {collection}.")
        table, key_column = COLLECTIONS[collection]
        archived_filter = " WHERE is_archived = 0" if collection in {"cars", "employees", "slips"} else ""
        with self.transaction() as cursor:
            cursor.execute(f"SELECT payload FROM {table}{archived_filter} ORDER BY {key_column}")
            return [self._payload(row) for row in cursor.fetchall()]

    def get_slip_by_driver_token_hash(self, token_hash: str) -> dict[str, Any] | None:
        if not token_hash:
            return None
        with self.transaction() as cursor:
            cursor.execute(
                "SELECT payload FROM duty_slips WHERE driver_token_hash = %s AND is_archived = 0 LIMIT 1",
                (token_hash,),
            )
            row = cursor.fetchone()
        return self._payload(row) if row else None

    def _upsert_record(self, cursor, collection: str, record: dict[str, Any]) -> None:
        key = self._key_for_record(collection, record)
        if not key:
            raise DatabaseStorageError(f"Cannot save a {collection} record without its business identifier.")
        safe_record = dict(record)
        if collection == "slips":
            legacy_token = str(safe_record.pop("driverAccessToken", "") or "")
            if legacy_token and not safe_record.get("driverTokenHash"):
                safe_record["driverTokenHash"] = hashlib.sha256(legacy_token.encode("utf-8")).hexdigest()
            safe_record.setdefault("driverTokenHash", "")
            safe_record.setdefault("driverTokenExpiresAt", "")
            safe_record.setdefault("driverTokenRevokedAt", "")
        payload = json.dumps(safe_record, ensure_ascii=False, separators=(",", ":"))
        if collection == "cars":
            cursor.execute(
                """INSERT INTO fleet_records (car_number, driver_name, driver_phone, is_archived, payload)
                   VALUES (%s, %s, %s, 0, %s)
                   ON DUPLICATE KEY UPDATE driver_name=VALUES(driver_name), driver_phone=VALUES(driver_phone),
                   is_archived=0, payload=VALUES(payload)""",
                (key, record.get("driver_name", ""), record.get("phone", ""), payload),
            )
        elif collection == "providers":
            cursor.execute(
                "SELECT provider_id FROM car_providers WHERE provider_name = %s AND provider_id <> %s FOR UPDATE",
                (record.get("name", ""), key),
            )
            if cursor.fetchone():
                raise DatabaseStorageError("A provider with this name already exists.")
            cursor.execute(
                """INSERT INTO car_providers (provider_id, provider_name, is_archived, payload)
                   VALUES (%s, %s, 0, %s) ON DUPLICATE KEY UPDATE
                   provider_name=VALUES(provider_name), is_archived=0, payload=VALUES(payload)""",
                (key, record.get("name", ""), payload),
            )
        elif collection == "drivers":
            cursor.execute(
                "SELECT driver_id FROM drivers WHERE driver_name = %s AND contact_number = %s AND driver_id <> %s FOR UPDATE",
                (record.get("name", ""), record.get("contactNumber", ""), key),
            )
            if cursor.fetchone():
                raise DatabaseStorageError("This driver already exists.")
            cursor.execute(
                """INSERT INTO drivers (driver_id, driver_name, contact_number, is_archived, payload)
                   VALUES (%s, %s, %s, 0, %s) ON DUPLICATE KEY UPDATE
                   driver_name=VALUES(driver_name), contact_number=VALUES(contact_number),
                   is_archived=0, payload=VALUES(payload)""",
                (key, record.get("name", ""), record.get("contactNumber", ""), payload),
            )
        elif collection == "employees":
            cursor.execute(
                """INSERT INTO users (user_key, username, display_name, role_name, is_archived, payload, created_at, updated_at)
                   VALUES (%s, %s, %s, 'employee', 0, %s, %s, %s)
                   ON DUPLICATE KEY UPDATE username=VALUES(username), display_name=VALUES(display_name),
                   is_archived=0, payload=VALUES(payload), updated_at=VALUES(updated_at)""",
                (key, record.get("username", ""), record.get("displayName", ""), payload,
                 record.get("createdAt", ""), record.get("updatedAt", "")),
            )
        elif collection == "slips":
            submission = record.get("driverSubmission") or {}
            status = submission.get("submissionStatus") or "pending"
            cursor.execute(
                """INSERT INTO duty_slips (slip_no, car_number, duty_date, status, driver_token_hash, is_archived,
                   created_at, updated_at, payload)
                   VALUES (%s, %s, %s, %s, %s, 0, %s, %s, %s)
                   ON DUPLICATE KEY UPDATE car_number=VALUES(car_number), duty_date=VALUES(duty_date),
                   status=VALUES(status), driver_token_hash=VALUES(driver_token_hash), payload=VALUES(payload),
                   updated_at=VALUES(updated_at)""",
                (key, record.get("carNumber", ""), record.get("dutyDate", ""), status,
                 safe_record.get("driverTokenHash", ""), record.get("createdAt", ""),
                 record.get("updatedAt", ""), payload),
            )
        else:
            cursor.execute(
                """INSERT INTO driver_submissions (slip_no, submission_status, submitted_at, opening_image, closing_image, payload)
                   VALUES (%s, %s, %s, %s, %s, %s)
                   ON DUPLICATE KEY UPDATE submission_status=VALUES(submission_status), submitted_at=VALUES(submitted_at),
                   opening_image=VALUES(opening_image), closing_image=VALUES(closing_image), payload=VALUES(payload)""",
                (key, record.get("submissionStatus", "pending"), record.get("submittedAt", ""),
                 record.get("openingImage", ""), record.get("closingImage", ""), payload),
            )

    def upsert_collection(self, collection: str, records: list[dict[str, Any]]) -> None:
        """Persist supplied records without deleting absent rows.

        Existing Flask operations often start from a list snapshot.  Retaining
        omitted rows prevents one worker from erasing a record created by a
        concurrent worker.  Explicit archive/delete operations use dedicated
        repository methods instead.
        """
        with self.transaction() as cursor:
            for record in records:
                self._upsert_record(cursor, collection, record)

    def reserve_next_slip_number(self) -> str:
        """Allocate the next number inside a row lock shared by all workers."""
        with self.transaction() as cursor:
            cursor.execute(
                "SELECT last_value FROM slip_counters WHERE counter_key = 'duty_slip' FOR UPDATE"
            )
            row = cursor.fetchone()
            if not row:
                cursor.execute("INSERT INTO slip_counters (counter_key, last_value) VALUES ('duty_slip', 0)")
                last_value = 0
            else:
                last_value = int(row["last_value"])
            next_value = last_value + 1
            cursor.execute(
                "UPDATE slip_counters SET last_value = %s WHERE counter_key = 'duty_slip'", (next_value,)
            )
        return f"TIC-{next_value:04d}"

    def create_slip(self, slip: dict[str, Any]) -> dict[str, Any]:
        """Allocate and persist a slip in one transaction, without number gaps on success."""
        stored_slip = dict(slip)
        with self.transaction() as cursor:
            cursor.execute(
                "SELECT last_value FROM slip_counters WHERE counter_key = 'duty_slip' FOR UPDATE"
            )
            row = cursor.fetchone()
            last_value = int(row["last_value"]) if row else 0
            next_value = last_value + 1
            if not row:
                cursor.execute("INSERT INTO slip_counters (counter_key, last_value) VALUES ('duty_slip', %s)", (next_value,))
            else:
                cursor.execute(
                    "UPDATE slip_counters SET last_value = %s WHERE counter_key = 'duty_slip'", (next_value,)
                )
            stored_slip["slipNo"] = f"TIC-{next_value:04d}"
            self._upsert_record(cursor, "slips", stored_slip)
        return stored_slip

    def save_driver_submission(self, slip_no: str, submission: dict[str, Any]) -> None:
        """Lock and update the exact slip/submission pair, protecting other users' data."""
        with self.transaction() as cursor:
            cursor.execute(
                "SELECT payload FROM duty_slips WHERE slip_no = %s AND is_archived = 0 FOR UPDATE",
                (slip_no,),
            )
            row = cursor.fetchone()
            if not row:
                raise DatabaseStorageError("Duty slip not found or archived.")
            slip = self._payload(row)
            slip["driverSubmission"] = submission
            slip["updatedAt"] = submission.get("updatedAt") or submission.get("submittedAt") or ""
            self._upsert_record(cursor, "submissions", submission)
            self._upsert_record(cursor, "slips", slip)

    def save_slip(self, slip: dict[str, Any]) -> None:
        slip_no = self._key_for_record("slips", slip)
        with self.transaction() as cursor:
            cursor.execute(
                "SELECT slip_no FROM duty_slips WHERE slip_no = %s AND is_archived = 0 FOR UPDATE", (slip_no,)
            )
            if not cursor.fetchone():
                raise DatabaseStorageError("Duty slip not found or archived.")
            self._upsert_record(cursor, "slips", slip)

    def preview_next_slip_number(self) -> str:
        with self.transaction() as cursor:
            cursor.execute("SELECT last_value FROM slip_counters WHERE counter_key = 'duty_slip'")
            row = cursor.fetchone()
        return f"TIC-{int(row['last_value']) + 1 if row else 1:04d}"

    def log_audit(
        self, *, actor_username: str, actor_role: str, action_name: str,
        resource_type: str, resource_id: str = "", ip_address: str = "", details: dict[str, Any] | None = None,
    ) -> None:
        with self.transaction() as cursor:
            cursor.execute(
                """INSERT INTO audit_logs (actor_username, actor_role, action_name, resource_type, resource_id, ip_address, details)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (actor_username, actor_role, action_name, resource_type, resource_id, ip_address,
                 json.dumps(details or {}, ensure_ascii=False, separators=(",", ":"))),
            )

    def export_logical_backup(self) -> dict[str, Any]:
        """Return a portable, JSON-safe database backup for the Drive archive."""
        collections = {name: self.read_collection(name) for name in COLLECTIONS}
        with self.transaction() as cursor:
            cursor.execute("SELECT last_value FROM slip_counters WHERE counter_key = 'duty_slip'")
            counter = cursor.fetchone() or {"last_value": 0}
        return {
            "format": "tic-mysql-logical-backup-v1",
            "collections": collections,
            "slipCounter": int(counter["last_value"]),
        }

    def restore_logical_backup(self, backup: dict[str, Any]) -> None:
        """Restore business data atomically from a verified logical backup."""
        if backup.get("format") != "tic-mysql-logical-backup-v1":
            raise DatabaseStorageError("The database backup format is not supported.")
        collections = backup.get("collections")
        if not isinstance(collections, dict):
            raise DatabaseStorageError("The database backup has no record collections.")
        with self.transaction() as cursor:
            cursor.execute("DELETE FROM driver_submissions")
            cursor.execute("DELETE FROM duty_slips")
            cursor.execute("DELETE FROM fleet_records")
            cursor.execute("DELETE FROM car_providers")
            cursor.execute("DELETE FROM drivers")
            cursor.execute("DELETE FROM users WHERE role_name = 'employee'")
            for collection in ("cars", "providers", "drivers", "employees", "slips", "submissions"):
                records = collections.get(collection, [])
                if not isinstance(records, list) or not all(isinstance(item, dict) for item in records):
                    raise DatabaseStorageError(f"The {collection} backup records are invalid.")
                for record in records:
                    self._upsert_record(cursor, collection, record)
            try:
                counter = max(0, int(backup.get("slipCounter", 0)))
            except (TypeError, ValueError) as exc:
                raise DatabaseStorageError("The backup slip counter is invalid.") from exc
            cursor.execute(
                "UPDATE slip_counters SET last_value = %s WHERE counter_key = 'duty_slip'", (counter,)
            )

    def get_slip(self, slip_no: str, *, include_archived: bool = False) -> dict[str, Any] | None:
        clause = "" if include_archived else " AND is_archived = 0"
        with self.transaction() as cursor:
            cursor.execute(
                f"SELECT payload FROM duty_slips WHERE slip_no = %s{clause}", (slip_no,)
            )
            row = cursor.fetchone()
        return self._payload(row) if row else None

    def archive_slip(self, slip_no: str, archived_at: str) -> bool:
        with self.transaction() as cursor:
            cursor.execute(
                """UPDATE duty_slips SET is_archived = 1, archived_at = %s, updated_at = %s
                   WHERE slip_no = %s AND is_archived = 0""",
                (archived_at, archived_at, slip_no),
            )
            return cursor.rowcount == 1

    def restore_slip(self, slip_no: str, restored_at: str) -> bool:
        with self.transaction() as cursor:
            cursor.execute(
                """UPDATE duty_slips SET is_archived = 0, archived_at = '', updated_at = %s
                   WHERE slip_no = %s AND is_archived = 1""",
                (restored_at, slip_no),
            )
            return cursor.rowcount == 1

    def permanently_delete_slip(self, slip_no: str) -> bool:
        with self.transaction() as cursor:
            cursor.execute("DELETE FROM duty_slips WHERE slip_no = %s AND is_archived = 1", (slip_no,))
            return cursor.rowcount == 1

    def list_audit_logs(self, limit: int = 200) -> list[dict[str, Any]]:
        limit = max(1, min(int(limit), 500))
        with self.transaction() as cursor:
            cursor.execute(
                """SELECT id, actor_username, actor_role, action_name, resource_type, resource_id,
                   ip_address, details, created_at FROM audit_logs ORDER BY id DESC LIMIT %s""",
                (limit,),
            )
            rows = cursor.fetchall()
        for row in rows:
            try:
                row["details"] = json.loads(row["details"])
            except (TypeError, json.JSONDecodeError):
                row["details"] = {}
            row["created_at"] = str(row["created_at"])
        return rows

    def list_archived_slips(self, limit: int = 200) -> list[dict[str, Any]]:
        limit = max(1, min(int(limit), 500))
        with self.transaction() as cursor:
            cursor.execute(
                """SELECT payload, archived_at FROM duty_slips WHERE is_archived = 1
                   ORDER BY archived_at DESC, slip_no DESC LIMIT %s""",
                (limit,),
            )
            rows = cursor.fetchall()
        archived = []
        for row in rows:
            payload = self._payload(row)
            payload["archivedAt"] = row["archived_at"]
            archived.append(payload)
        return archived

    def migrate_legacy_json(self, data_dir: Path) -> dict[str, int]:
        """One-time, idempotent import of the existing JSON data; source files remain unchanged."""
        marker = "legacy_json_import_v1"
        with self.transaction() as cursor:
            cursor.execute("SELECT meta_value FROM schema_metadata WHERE meta_key = %s", (marker,))
            if cursor.fetchone():
                return {collection: 0 for collection in COLLECTIONS}

        imported = {collection: 0 for collection in COLLECTIONS}
        for file_name, collection in (("cars.json", "cars"), ("providers.json", "providers"),
                                      ("drivers.json", "drivers"), ("employees.json", "employees"),
                                      ("slips.json", "slips"), ("submissions.json", "submissions")):
            source = data_dir / file_name
            if not source.exists():
                continue
            try:
                records = json.loads(source.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                raise DatabaseStorageError(f"Cannot import legacy {file_name}.") from exc
            if not isinstance(records, list) or not all(isinstance(item, dict) for item in records):
                raise DatabaseStorageError(f"Legacy {file_name} is not a record list.")
            self.upsert_collection(collection, records)
            imported[collection] = len(records)

        with self.transaction() as cursor:
            cursor.execute(
                """INSERT INTO schema_metadata (meta_key, meta_value) VALUES (%s, %s)
                   ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)""",
                (marker, json.dumps(imported, sort_keys=True)),
            )
            cursor.execute("SELECT COALESCE(MAX(CAST(SUBSTRING(slip_no, 5) AS UNSIGNED)), 0) AS highest FROM duty_slips")
            highest = int(cursor.fetchone()["highest"])
            cursor.execute(
                "UPDATE slip_counters SET last_value = GREATEST(last_value, %s) WHERE counter_key = 'duty_slip'",
                (highest,),
            )
        return imported
