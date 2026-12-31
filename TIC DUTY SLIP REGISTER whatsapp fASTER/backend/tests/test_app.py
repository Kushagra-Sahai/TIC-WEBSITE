import importlib
import base64
import hashlib
import hmac
import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

from PIL import Image


PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

ENV_KEYS = (
    "TIC_DATA_DIR",
    "TIC_UPLOADS_DIR",
    "EXCEL_SYNC_DELAY_SECONDS",
    "ADMIN_USERNAME",
    "ADMIN_PASSWORD",
    "ADMIN_PASSWORD_HASH",
    "DISABLE_BOOTSTRAP_ADMIN",
    "EMPLOYEE_PASSWORD_ENCRYPTION_KEY",
    "LOGIN_ATTEMPT_WINDOW_SECONDS",
    "LOGIN_LOCKOUT_SECONDS",
    "LOGIN_MAX_ATTEMPTS",
    "SECRET_KEY",
    "SESSION_COOKIE_SECURE",
    "GOOGLE_DRIVE_BACKUP_ENABLED",
    "GOOGLE_DRIVE_FOLDER_ID",
    "GOOGLE_DRIVE_CLIENT_ID",
    "GOOGLE_DRIVE_CLIENT_SECRET",
    "GOOGLE_DRIVE_REFRESH_TOKEN",
    "GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON",
    "GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE",
    "GOOGLE_DRIVE_BACKUP_DELAY_SECONDS",
    "GOOGLE_DRIVE_ALLOW_MANUAL_RESTORE_OVERWRITE",
    "VERCEL",
    "VERCEL_ENV",
    "DRIVER_RECOVERY_GRANT_ENABLED",
    "TRUSTED_PROXY_HOPS",
)


class TravelInfoCenterAppTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tempdir.name)
        self.data_dir = self.root / "data"
        self.uploads_dir = self.root / "uploads"
        self.previous_env = {key: os.environ.get(key) for key in ENV_KEYS}

        os.environ["TIC_DATA_DIR"] = str(self.data_dir)
        os.environ["TIC_UPLOADS_DIR"] = str(self.uploads_dir)
        os.environ["ADMIN_USERNAME"] = "admin"
        os.environ["ADMIN_PASSWORD"] = "AdminPass123"
        os.environ["EMPLOYEE_PASSWORD_ENCRYPTION_KEY"] = "test-employee-password-key"
        os.environ["SECRET_KEY"] = "test-secret-key"
        os.environ["GOOGLE_DRIVE_BACKUP_ENABLED"] = "false"
        # 0 = rebuild reports inline, so assertions never race the timer.
        os.environ["EXCEL_SYNC_DELAY_SECONDS"] = "0"
        os.environ.pop("ADMIN_PASSWORD_HASH", None)
        os.environ.pop("GOOGLE_DRIVE_FOLDER_ID", None)
        os.environ.pop("GOOGLE_DRIVE_CLIENT_ID", None)
        os.environ.pop("GOOGLE_DRIVE_CLIENT_SECRET", None)
        os.environ.pop("GOOGLE_DRIVE_REFRESH_TOKEN", None)
        os.environ.pop("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON", None)
        os.environ.pop("GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE", None)
        os.environ.pop("GOOGLE_DRIVE_ALLOW_MANUAL_RESTORE_OVERWRITE", None)
        os.environ.pop("VERCEL", None)
        os.environ.pop("VERCEL_ENV", None)
        os.environ.pop("TRUSTED_PROXY_HOPS", None)

        self.app_module = None
        self.client = None

    def tearDown(self):
        sys.modules.pop("app", None)
        for key, value in self.previous_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        self.tempdir.cleanup()

    def load_app(self, *, employee_records=None):
        self.data_dir.mkdir(parents=True, exist_ok=True)
        if employee_records is not None:
            (self.data_dir / "employees.json").write_text(
                json.dumps(employee_records, indent=2),
                encoding="utf-8",
            )

        sys.modules.pop("app", None)
        self.app_module = importlib.import_module("app")
        self.app_module.app.config["TESTING"] = True
        self.client = self.app_module.app.test_client()

    def login(self, username="admin", password="AdminPass123"):
        return self.client.post(
            "/api/login",
            json={"username": username, "password": password, "next": "/"},
        )

    def image_upload(self, filename="dashboard.jpg"):
        buffer = io.BytesIO()
        Image.new("RGB", (8, 8), (20, 90, 160)).save(buffer, format="JPEG")
        buffer.seek(0)
        return buffer, filename

    def test_provider_driver_car_slip_and_separate_workbook_flow(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        provider_response = self.client.post("/api/providers", json={
            "name": "Amit Sahai", "contactNumber": "9876543210",
        })
        self.assertEqual(provider_response.status_code, 201)
        provider = provider_response.get_json()["provider"]
        self.assertTrue((self.data_dir / "provider_records" / f"provider-{provider['id']}.xlsx").exists())

        driver_response = self.client.post("/api/drivers", json={
            "name": "Feature Test Driver", "contactNumber": "9123456780",
        })
        self.assertEqual(driver_response.status_code, 201)
        driver = driver_response.get_json()["driver"]
        car_response = self.client.post("/api/cars", json={
            "car_number": "UP65TEST01", "model": "Test Sedan", "providerId": provider["id"],
        })
        self.assertEqual(car_response.status_code, 201)

        slip_response = self.client.post("/api/slips", json={
            "providerId": provider["id"], "driverId": driver["id"], "carNumber": "UP65TEST01",
            "guestName": "Isolated Test", "guestMobile": "9000000000", "dutyDate": "2027-01-05",
            "startTime": "09:00", "reportingPlace": "Test pickup",
        })
        self.assertEqual(slip_response.status_code, 201, slip_response.get_json())
        slip = slip_response.get_json()["slip"]
        self.assertEqual(slip["providerName"], "Amit Sahai")
        self.assertEqual(slip["driverName"], "Feature Test Driver")
        from openpyxl import load_workbook

        provider_sheets = self.app_module.monthly_workbook_sheets(
            slips=[slip], submissions=[], providers=[provider],
        )
        provider_sheet = next(sheet for sheet in provider_sheets if sheet[0] == "Provider - Amit Sahai")
        self.assertEqual(provider_sheet[2][0][0], slip["slipNo"])
        monthly_path = self.app_module.monthly_excel_path(2027, 1)
        monthly_workbook = load_workbook(monthly_path, read_only=True)
        self.assertIn("Provider - Amit Sahai", monthly_workbook.sheetnames)
        self.assertEqual(monthly_workbook["Provider - Amit Sahai"].cell(row=2, column=1).value, slip["slipNo"])
        monthly_workbook.close()

        workbook_path = self.data_dir / "provider_records" / f"provider-{provider['id']}.xlsx"
        workbook = load_workbook(workbook_path, read_only=True)
        self.assertEqual(workbook.active.max_row, 2)
        self.assertEqual(workbook.active.cell(row=2, column=1).value, slip["slipNo"])
        workbook.close()
        self.app_module.sync_provider_workbook(provider, slip)
        workbook = load_workbook(workbook_path, read_only=True)
        self.assertEqual(workbook.active.max_row, 2)
        workbook.close()

        other_provider = self.client.post("/api/providers", json={
            "name": "Isolated External Provider", "contactNumber": "9988776655",
        }).get_json()["provider"]
        mismatch = self.client.post("/api/slips", json={
            "providerId": other_provider["id"], "driverId": driver["id"], "carNumber": "UP65TEST01",
            "guestName": "Isolated Test", "guestMobile": "9000000000", "dutyDate": "2027-01-05",
            "startTime": "09:00", "reportingPlace": "Test pickup",
        })
        self.assertEqual(mismatch.status_code, 400)
        self.assertEqual(self.client.get("/api/providers").get_json()["defaultProviderId"], provider["id"])

        providers_payload = self.client.get("/api/providers").get_json()
        self.assertEqual(providers_payload["defaultProviderId"], provider["id"])

    def test_employee_passwords_are_hashed_and_never_returned_to_admin(self):
        self.load_app()

        admin_login = self.login()
        self.assertEqual(admin_login.status_code, 200)

        create_response = self.client.post(
            "/api/employees",
            json={"username": "Kamal Kishor", "password": "9876543210"},
        )
        self.assertEqual(create_response.status_code, 201)
        created_payload = create_response.get_json()
        self.assertNotIn("password", created_payload["employee"])
        self.assertNotIn("passwordHash", created_payload["employee"])
        self.assertTrue(created_payload["employee"]["passwordConfigured"])

        list_response = self.client.get("/api/employees")
        self.assertEqual(list_response.status_code, 200)
        employee_payload = list_response.get_json()["employees"][0]
        self.assertNotIn("password", employee_payload)
        self.assertNotIn("passwordHash", employee_payload)
        self.assertTrue(employee_payload["passwordConfigured"])

        stored_employees = json.loads((self.data_dir / "employees.json").read_text(encoding="utf-8"))
        self.assertEqual(len(stored_employees), 1)
        self.assertNotIn("password", stored_employees[0])
        self.assertNotIn("passwordEncrypted", stored_employees[0])
        self.assertIn("passwordHash", stored_employees[0])
        self.assertNotEqual(stored_employees[0]["passwordHash"], "9876543210")

        self.client.post("/api/logout")
        employee_login = self.login("Kamal Kishor", "9876543210")
        self.assertEqual(employee_login.status_code, 200)
        self.assertEqual(employee_login.get_json()["role"], "employee")

    def test_legacy_reversible_password_is_migrated_to_hash_and_removed(self):
        self.load_app()
        encrypted = self.app_module.encrypt_employee_password("9876543210")
        (self.data_dir / "employees.json").write_text(json.dumps([{
            "id": "legacy-1", "username": "Kamal", "displayName": "Kamal",
            "passwordEncrypted": encrypted, "passwordHash": "",
        }]), encoding="utf-8")
        self.app_module.read_employees()

        migrated = json.loads((self.data_dir / "employees.json").read_text(encoding="utf-8"))
        self.assertEqual(len(migrated), 1)
        self.assertNotIn("passwordEncrypted", migrated[0])
        self.assertTrue(migrated[0]["passwordHash"].startswith(("scrypt:", "pbkdf2:", "argon2:")))
        self.assertTrue(self.app_module.password_matches("9876543210", migrated[0]["passwordHash"], normalizer=self.app_module.normalize_employee_password))

    def test_legacy_password_without_migration_key_preserves_account_for_reset(self):
        self.load_app()
        encrypted = self.app_module.encrypt_employee_password("9876543210")
        os.environ["EMPLOYEE_PASSWORD_ENCRYPTION_KEY"] = ""
        (self.data_dir / "employees.json").write_text(json.dumps([{
            "id": "legacy-2", "username": "Kamal", "displayName": "Kamal",
            "passwordEncrypted": encrypted, "passwordHash": "",
        }]), encoding="utf-8")
        employees = self.app_module.read_employees()

        self.assertEqual(len(employees), 1)
        self.assertEqual(employees[0]["id"], "legacy-2")
        self.assertEqual(employees[0]["passwordHash"], "")
        stored = json.loads((self.data_dir / "employees.json").read_text(encoding="utf-8"))
        self.assertEqual(len(stored), 1)
        self.assertNotIn("passwordEncrypted", stored[0])

    def test_admin_login_is_case_insensitive(self):
        self.load_app()

        response = self.login("Admin", "AdminPass123")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["role"], "admin")

    def test_secure_session_cookie_flag_can_be_enabled(self):
        os.environ["SESSION_COOKIE_SECURE"] = "true"
        self.load_app()

        self.assertTrue(self.app_module.app.config["SESSION_COOKIE_SECURE"])

    def test_admin_login_rate_limit_temporarily_locks_the_client(self):
        os.environ["LOGIN_MAX_ATTEMPTS"] = "2"
        os.environ["LOGIN_ATTEMPT_WINDOW_SECONDS"] = "60"
        os.environ["LOGIN_LOCKOUT_SECONDS"] = "60"
        self.load_app()

        first_attempt = self.login(password="wrong-password")
        self.assertEqual(first_attempt.status_code, 401)

        second_attempt = self.login(password="wrong-password")
        self.assertEqual(second_attempt.status_code, 429)
        self.assertIn("Too many login attempts", second_attempt.get_json()["error"])

        locked_attempt = self.login()
        self.assertEqual(locked_attempt.status_code, 429)

    def test_spoofed_forwarded_for_does_not_escape_login_lockout(self):
        # Without a trusted proxy the header is the client's own claim, so a
        # fresh fake IP per attempt must not reset the lockout counter.
        os.environ["LOGIN_MAX_ATTEMPTS"] = "2"
        os.environ["LOGIN_ATTEMPT_WINDOW_SECONDS"] = "60"
        os.environ["LOGIN_LOCKOUT_SECONDS"] = "60"
        self.load_app()

        for fake_ip in ("10.0.0.1", "10.0.0.2"):
            self.client.post(
                "/api/login",
                json={"username": "admin", "password": "wrong-password"},
                headers={"X-Forwarded-For": fake_ip},
            )
        locked = self.client.post(
            "/api/login",
            json={"username": "admin", "password": "AdminPass123"},
            headers={"X-Forwarded-For": "10.0.0.3"},
        )
        self.assertEqual(locked.status_code, 429)

    def test_trusted_proxy_hops_uses_the_proxy_reported_client(self):
        # Behind nginx every request arrives from 127.0.0.1; without ProxyFix
        # one locked-out driver would lock out the whole office.
        os.environ["TRUSTED_PROXY_HOPS"] = "1"
        os.environ["LOGIN_MAX_ATTEMPTS"] = "2"
        os.environ["LOGIN_ATTEMPT_WINDOW_SECONDS"] = "60"
        os.environ["LOGIN_LOCKOUT_SECONDS"] = "60"
        self.load_app()

        for _ in range(2):
            self.client.post(
                "/api/login",
                json={"username": "admin", "password": "wrong-password"},
                headers={"X-Forwarded-For": "203.0.113.5"},
            )
        other_client = self.client.post(
            "/api/login",
            json={"username": "admin", "password": "AdminPass123"},
            headers={"X-Forwarded-For": "203.0.113.9"},
        )
        self.assertEqual(other_client.status_code, 200)

    def test_bootstrap_admin_can_be_disabled(self):
        os.environ["DISABLE_BOOTSTRAP_ADMIN"] = "true"
        os.environ["ADMIN_PASSWORD"] = ""
        os.environ["ADMIN_PASSWORD_HASH"] = ""
        os.environ["ADMIN_USERNAME"] = ""

        with self.assertRaises(RuntimeError):
            self.load_app()

    def test_runtime_secrets_file_is_not_created_when_env_is_fully_configured(self):
        self.load_app()

        self.assertFalse((self.data_dir / "runtime_secrets.json").exists())

    def test_plaintext_admin_password_hash_env_is_rejected(self):
        os.environ["ADMIN_PASSWORD"] = ""
        os.environ["ADMIN_PASSWORD_HASH"] = "plain-admin-password"

        with self.assertRaisesRegex(RuntimeError, "ADMIN_PASSWORD_HASH"):
            self.load_app()

    def test_legacy_plaintext_runtime_admin_secret_is_migrated(self):
        os.environ["ADMIN_PASSWORD"] = ""
        os.environ["ADMIN_PASSWORD_HASH"] = ""
        os.environ["DISABLE_BOOTSTRAP_ADMIN"] = "false"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        (self.data_dir / "runtime_secrets.json").write_text(
            json.dumps(
                {
                    "secretKey": "legacy-secret-key",
                    "adminUsername": "admin",
                    "adminPasswordHash": "LegacyAdminPass123",
                },
                indent=2,
            ),
            encoding="utf-8",
        )

        self.load_app()

        self.assertEqual(self.login(password="LegacyAdminPass123").status_code, 200)
        stored_secrets = json.loads((self.data_dir / "runtime_secrets.json").read_text(encoding="utf-8"))
        self.assertNotEqual(stored_secrets["adminPasswordHash"], "LegacyAdminPass123")
        self.assertTrue(stored_secrets["adminPasswordHash"].startswith(("scrypt:", "pbkdf2:", "argon2:")))

    def test_legacy_plaintext_employee_passwords_are_migrated(self):
        self.load_app(
            employee_records=[
                {
                    "username": "Legacy User",
                    "displayName": "Legacy User",
                    "password": "0987654321",
                }
            ]
        )

        employee_login = self.login("Legacy User", "0987654321")
        self.assertEqual(employee_login.status_code, 200)
        self.assertEqual(employee_login.get_json()["role"], "employee")

        stored_employees = json.loads((self.data_dir / "employees.json").read_text(encoding="utf-8"))
        self.assertNotIn("password", stored_employees[0])
        self.assertNotIn("passwordEncrypted", stored_employees[0])
        self.assertIn("passwordHash", stored_employees[0])

    def test_employee_access_is_limited_to_shared_duty_slip_features(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        create_response = self.client.post(
            "/api/employees",
            json={"username": "Kamal Kishor", "password": "9876543210"},
        )
        self.assertEqual(create_response.status_code, 201)

        self.client.post("/api/logout")
        employee_login = self.login("Kamal Kishor", "9876543210")
        self.assertEqual(employee_login.status_code, 200)
        self.assertEqual(employee_login.get_json()["role"], "employee")

        self.assertEqual(self.client.get("/api/dashboard").status_code, 200)
        self.assertEqual(self.client.get("/api/cars").status_code, 200)
        self.assertEqual(self.client.get("/api/exports/excel").status_code, 200)
        self.assertEqual(self.client.get("/api/exports/images").status_code, 200)

    def test_user_access_pages_have_correct_permissions(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        admin_employee_page = self.client.get("/employees.html")
        try:
            self.assertEqual(admin_employee_page.status_code, 200)
        finally:
            admin_employee_page.close()

        create_response = self.client.post(
            "/api/employees",
            json={"username": "Panel User", "password": "9876543210"},
        )
        self.assertEqual(create_response.status_code, 201)

        self.client.post("/api/logout")
        self.assertEqual(self.login("Panel User", "9876543210").status_code, 200)

        user_home = self.client.get("/")
        try:
            self.assertEqual(user_home.status_code, 200)
        finally:
            user_home.close()

        self.assertEqual(self.client.get("/api/dashboard").status_code, 200)
        self.assertEqual(self.client.get("/api/cars").status_code, 200)
        self.assertEqual(self.client.get("/api/employees").status_code, 403)
        self.assertEqual(self.client.get("/employees.html").status_code, 302)
        self.assertEqual(self.client.get("/admin.html").status_code, 302)

    def test_duplicate_user_names_are_allowed_and_passwords_are_editable_by_id(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        first_response = self.client.post(
            "/api/employees",
            json={"username": "Same Name", "password": "1111111111"},
        )
        self.assertEqual(first_response.status_code, 201)
        second_response = self.client.post(
            "/api/employees",
            json={"username": "Same Name", "password": "2222222222"},
        )
        self.assertEqual(second_response.status_code, 201)

        employees = second_response.get_json()["employees"]
        matching_users = [item for item in employees if item["username"] == "Same Name"]
        self.assertEqual(len(matching_users), 2)
        self.assertNotEqual(matching_users[0]["id"], matching_users[1]["id"])

        self.assertTrue(all("password" not in item for item in matching_users))
        stored_employees = json.loads((self.data_dir / "employees.json").read_text(encoding="utf-8"))
        second_user = next(
            item for item in matching_users
            if self.app_module.password_matches(
                "2222222222",
                next(record["passwordHash"] for record in stored_employees if record["id"] == item["id"]),
                normalizer=self.app_module.normalize_employee_password,
            )
        )
        update_response = self.client.put(
            f"/api/employees/{second_user['id']}",
            json={"username": "Same Name", "password": "3333333333"},
        )
        self.assertEqual(update_response.status_code, 200)
        self.assertNotIn("password", update_response.get_json()["employee"])

        self.client.post("/api/logout")
        self.assertEqual(self.login("Same Name", "1111111111").status_code, 200)
        self.client.post("/api/logout")
        self.assertEqual(self.login("Same Name", "3333333333").status_code, 200)
        self.client.post("/api/logout")
        self.assertEqual(self.login("Same Name", "2222222222").status_code, 401)

    def test_backup_archive_contains_user_access_fleet_slips_excel_and_images(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        self.assertEqual(
            self.client.post(
                "/api/employees",
                json={"username": "Backup User", "password": "9876543210"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/slips",
                json={
                    "carNumber": "UP65AB1234",
                    "guestName": "Guest",
                    "guestMobile": "9876543210",
                    "dutyDate": "2026-03-26",
                    "startTime": "09:00",
                    "reportingPlace": "Airport",
                },
            ).status_code,
            201,
        )

        image_dir = self.uploads_dir / "image"
        image_dir.mkdir(parents=True, exist_ok=True)
        (image_dir / "sample.jpeg").write_bytes(b"sample-image")

        archive_buffer, file_name = self.app_module.build_google_drive_backup_archive()
        self.assertEqual(file_name, "tic-duty-slip-backup-latest.zip")
        with zipfile.ZipFile(archive_buffer) as archive:
            names = set(archive.namelist())

        self.assertIn("data/employees.json", names)
        self.assertIn("data/cars.json", names)
        self.assertIn("data/slips.json", names)
        self.assertIn("data/submissions.json", names)
        self.assertIn("data/travel_info_center_records.xlsx", names)
        self.assertIn("data/fleet_records.xlsx", names)
        self.assertIn("data/employee_records.xlsx", names)
        self.assertIn("uploads/image/sample.jpeg", names)

    def test_numeric_employee_password_does_not_accept_extra_text(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        create_response = self.client.post(
            "/api/employees",
            json={"username": "Rajeev Sharma", "password": "7309003030"},
        )
        self.assertEqual(create_response.status_code, 201)

        self.client.post("/api/logout")

        valid_login = self.login("Rajeev Sharma", "7309003030")
        self.assertEqual(valid_login.status_code, 200)

        self.client.post("/api/logout")

        invalid_login = self.login("Rajeev Sharma", "Rajeev Sharma 7309003030")
        self.assertEqual(invalid_login.status_code, 401)

    def test_driver_slip_requires_valid_token(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        car_response = self.client.post(
            "/api/cars",
            json={
                "car_number": "UP65AB1234",
                "driver_name": "Driver Test",
                "phone": "+919876543210",
            },
        )
        self.assertEqual(car_response.status_code, 201)

        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-03-26",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)
        slip = slip_response.get_json()["slip"]
        slip_no = slip["slipNo"]
        driver_token = slip["driverAccessToken"]

        denied_response = self.client.get(f"/api/slips/{slip_no}")
        self.assertEqual(denied_response.status_code, 403)

        allowed_response = self.client.get(f"/api/slips/{slip_no}?token={driver_token}")
        self.assertEqual(allowed_response.status_code, 200)
        self.assertEqual(allowed_response.get_json()["slip"]["slipNo"], slip_no)

    def test_new_driver_link_is_hashed_and_does_not_include_a_recovery_payload(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        payload = self._slip_fixture("Default Guest").get_json()
        token = payload["driverAccessToken"]
        self.assertRegex(token, r"^[A-Za-z0-9_-]{43}$")
        self.assertEqual(payload["driverRecoveryGrant"], "")

        stored = json.loads((self.data_dir / "slips.json").read_text(encoding="utf-8"))[0]
        self.assertNotIn("driverAccessToken", stored)
        self.assertEqual(stored["driverTokenHash"], hashlib.sha256(token.encode()).hexdigest())
        self.assertTrue(stored["driverTokenExpiresAt"])
        self.assertEqual(
            self.client.post("/api/driver-links/lookup", json={"token": token}).status_code,
            200,
        )

    def test_short_driver_route_and_rotation_revoke_previous_token(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        created = self._slip_fixture("Rotate Guest").get_json()
        slip_no = created["slip"]["slipNo"]
        old_token = created["driverAccessToken"]
        self.assertEqual(self.client.get(f"/d/{old_token}").status_code, 200)

        rotated = self.client.post(f"/api/slips/{slip_no}/driver-link")
        self.assertEqual(rotated.status_code, 200)
        new_token = rotated.get_json()["driverAccessToken"]
        self.assertNotEqual(old_token, new_token)
        self.assertEqual(self.client.post("/api/driver-links/lookup", json={"token": old_token}).status_code, 403)
        self.assertEqual(self.client.post("/api/driver-links/lookup", json={"token": new_token}).status_code, 200)

        revoked = self.client.post(f"/api/slips/{slip_no}/driver-link/revoke")
        self.assertEqual(revoked.status_code, 200)
        self.assertEqual(self.client.post("/api/driver-links/lookup", json={"token": new_token}).status_code, 403)

    def test_driver_link_expiration_is_enforced(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        payload = self._slip_fixture("Expired Guest").get_json()
        slips_path = self.data_dir / "slips.json"
        stored = json.loads(slips_path.read_text(encoding="utf-8"))
        stored[0]["driverTokenExpiresAt"] = (datetime.utcnow() - timedelta(days=1)).isoformat() + "Z"
        slips_path.write_text(json.dumps(stored), encoding="utf-8")
        self.assertEqual(
            self.client.post("/api/driver-links/lookup", json={"token": payload["driverAccessToken"]}).status_code,
            403,
        )

    def test_legacy_raw_driver_token_migrates_to_a_hash_and_remains_valid(self):
        self.load_app()
        legacy_token = "legacy-driver-token-1234567890"
        legacy_slip = {
            "slipNo": "TIC-0001",
            "carNumber": "UP65AB1234",
            "driverName": "Driver",
            "driverPhoneNumber": "+919876543210",
            "guestName": "Legacy Guest",
            "guestMobile": "+919876543211",
            "dutyDate": "2026-05-01",
            "startTime": "09:00",
            "reportingPlace": "Airport",
            "driverAccessToken": legacy_token,
            "createdAt": "2026-05-01T08:00:00Z",
        }
        slips_path = self.data_dir / "slips.json"
        slips_path.write_text(json.dumps([legacy_slip]), encoding="utf-8")
        self.app_module.ensure_slip_tokens()

        stored = json.loads(slips_path.read_text(encoding="utf-8"))[0]
        self.assertNotIn("driverAccessToken", stored)
        self.assertEqual(stored["driverTokenHash"], hashlib.sha256(legacy_token.encode()).hexdigest())
        self.assertEqual(
            self.client.get(f"/api/slips/TIC-0001?token={legacy_token}").status_code,
            200,
        )

    def test_driver_link_lookup_is_rate_limited(self):
        self.load_app()
        responses = [
            self.client.post("/api/driver-links/lookup", json={"token": f"invalid-{index}"})
            for index in range(41)
        ]
        self.assertEqual(responses[-1].status_code, 429)

    def test_recovery_grant_can_be_disabled_for_durable_storage(self):
        # With a real disk the server reads the slip itself, so the grant can
        # be turned off to shorten the link and stop leaking guest details.
        os.environ["DRIVER_RECOVERY_GRANT_ENABLED"] = "false"
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        payload = self._slip_fixture("Short Link Guest").get_json()
        self.assertEqual(payload["driverRecoveryGrant"], "")

        # The slip is still reachable with just its number and token.
        slip = payload["slip"]
        self.client.post("/api/logout")
        self.assertEqual(
            self.client.get(
                f"/api/slips/{slip['slipNo']}?token={slip['driverAccessToken']}"
            ).status_code,
            200,
        )

    def test_signed_driver_link_recovers_a_missing_vercel_json_cache(self):
        os.environ["DRIVER_RECOVERY_GRANT_ENABLED"] = "true"
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )

        created_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-03-26",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(created_response.status_code, 201)
        created_payload = created_response.get_json()
        slip = created_payload["slip"]
        # Reproduce a legacy signed recovery grant to verify old links remain
        # accepted, without issuing this guest-bearing format for new links.
        grant_slip = {
            key: slip.get(key, "")
            for key in (
                "slipNo", "carNumber", "driverName", "driverPhoneNumber",
                "guestName", "guestMobile", "dutyDate", "startTime",
                "reportingPlace", "driverAccessToken", "createdAt",
            )
        }
        legacy_payload = {
            "v": 1,
            "exp": int(self.app_module.utc_now().timestamp()) + 90 * 24 * 60 * 60,
            "slip": grant_slip,
        }
        encoded = base64.urlsafe_b64encode(
            json.dumps(legacy_payload, separators=(",", ":"), sort_keys=True).encode()
        ).decode().rstrip("=")
        signature = hmac.new(self.app_module.app.secret_key.encode(), encoded.encode("ascii"), hashlib.sha256).hexdigest()
        grant = f"{encoded}.{signature}"

        # Simulate a driver link reaching a separate Vercel instance with an empty /tmp cache.
        (self.data_dir / "slips.json").write_text("[]", encoding="utf-8")
        invalid_response = self.client.get(
            f"/api/slips/{slip['slipNo']}?token={slip['driverAccessToken']}&grant={grant}tampered"
        )
        self.assertEqual(invalid_response.status_code, 404)

        recovered_response = self.client.get(
            f"/api/slips/{slip['slipNo']}?token={slip['driverAccessToken']}&grant={grant}"
        )
        self.assertEqual(recovered_response.status_code, 200)
        self.assertEqual(recovered_response.get_json()["slip"]["slipNo"], slip["slipNo"])

        restored_slips = json.loads((self.data_dir / "slips.json").read_text(encoding="utf-8"))
        self.assertEqual(restored_slips[0]["slipNo"], slip["slipNo"])

    def test_monthly_excel_restores_lost_json_cache_after_restart(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        car_response = self.client.post(
            "/api/cars",
            json={
                "car_number": "UP65AB1234",
                "driver_name": "Driver Test",
                "phone": "+919876543210",
            },
        )
        self.assertEqual(car_response.status_code, 201)

        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-03-26",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)

        monthly_excels = list(self.data_dir.rglob("travel_info_center_records_*.xlsx"))
        fleet_excels = list(self.data_dir.rglob("fleet_records_*.xlsx"))
        self.assertTrue(monthly_excels)
        self.assertTrue(fleet_excels)
        self.assertTrue(any(path.parent.parent.name == "2026" for path in monthly_excels))
        workbook = self.app_module.read_excel_workbook(monthly_excels[0])
        self.assertNotIn("Fleet", workbook)
        self.assertNotIn("Employees", workbook)
        fleet_workbook = self.app_module.read_excel_workbook(fleet_excels[0])
        self.assertIn("Fleet", fleet_workbook)

        for name in ("cars.json", "slips.json", "submissions.json"):
            (self.data_dir / name).write_text("[]", encoding="utf-8")

        sys.modules.pop("app", None)
        self.app_module = importlib.import_module("app")
        self.client = self.app_module.app.test_client()
        self.assertEqual(self.login().status_code, 200)

        cars_response = self.client.get("/api/cars")
        self.assertEqual(cars_response.status_code, 200)
        self.assertEqual(cars_response.get_json()["cars"][0]["car_number"], "UP65AB1234")

        dashboard_response = self.client.get("/api/dashboard")
        self.assertEqual(dashboard_response.status_code, 200)
        restored_items = dashboard_response.get_json()["items"]
        self.assertEqual(restored_items[0]["slipNo"], "TIC-0001")

    def test_exports_can_download_selected_month_excel_and_images(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/slips",
                json={
                    "carNumber": "UP65AB1234",
                    "guestName": "Guest",
                    "guestMobile": "9876543210",
                    "dutyDate": "2026-03-26",
                    "startTime": "09:00",
                    "reportingPlace": "Airport",
                },
            ).status_code,
            201,
        )

        march_image_dir = self.uploads_dir / "image" / "2026-03" / "TIC-0001"
        april_image_dir = self.uploads_dir / "image" / "2026-04" / "TIC-0002"
        march_image_dir.mkdir(parents=True, exist_ok=True)
        april_image_dir.mkdir(parents=True, exist_ok=True)
        (march_image_dir / "opening_TIC-0001_2026-03-26.jpeg").write_bytes(b"march")
        (april_image_dir / "opening_TIC-0002_2026-04-01.jpeg").write_bytes(b"april")

        excel_response = self.client.get("/api/exports/excel?year=2026&month=3")
        self.assertEqual(excel_response.status_code, 200)
        self.assertIn(
            "travel_info_center_records_2026-03.xlsx",
            excel_response.headers.get("Content-Disposition", ""),
        )

        image_response = self.client.get("/api/exports/images?year=2026&month=3")
        self.assertEqual(image_response.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(image_response.data)) as archive:
            names = set(archive.namelist())
        self.assertIn("image/2026-03/TIC-0001/opening_TIC-0001_2026-03-26.jpeg", names)
        self.assertNotIn("image/2026-04/TIC-0002/opening_TIC-0002_2026-04-01.jpeg", names)

    def test_fleet_list_restores_from_drive_when_cache_is_empty(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        os.environ["GOOGLE_DRIVE_BACKUP_ENABLED"] = "true"
        os.environ["GOOGLE_DRIVE_FOLDER_ID"] = "drive-folder-id"

        (self.data_dir / "cars.json").write_text("[]", encoding="utf-8")
        restore_calls = []

        def fake_restore(*, force=False):
            restore_calls.append(force)
            (self.data_dir / "cars.json").write_text(
                json.dumps(
                    [
                        {
                            "car_number": "UP65AB1234",
                            "driver_name": "Driver Test",
                            "phone": "+919876543210",
                        }
                    ],
                    indent=2,
                ),
                encoding="utf-8",
            )
            return {"ok": True}

        self.app_module.restore_google_drive_backup = fake_restore

        response = self.client.get("/api/cars")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["cars"][0]["car_number"], "UP65AB1234")
        self.assertEqual(restore_calls, [True])

    def test_driver_can_submit_closing_for_employee_created_slip(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        self.assertEqual(
            self.client.post(
                "/api/employees",
                json={"username": "Employee One", "password": "9876543210"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        self.client.post("/api/logout")

        employee_login = self.login("Employee One", "9876543210")
        self.assertEqual(employee_login.status_code, 200)
        self.assertEqual(employee_login.get_json()["role"], "employee")

        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)
        slip = slip_response.get_json()["slip"]
        slip_no = slip["slipNo"]
        driver_token = slip["driverAccessToken"]
        self.client.post("/api/logout")

        driver_page_response = self.client.get(f"/driver.html?slip={slip_no}&token={driver_token}")
        try:
            self.assertEqual(driver_page_response.status_code, 200)
        finally:
            driver_page_response.close()

        opening_response = self.client.post(
            "/api/driver-submissions",
            data={
                "submissionMode": "opening",
                "driverToken": driver_token,
                "slipNo": slip_no,
                "startMeter": "100",
                "timestamp": "2026-04-19T09:00:00Z",
                "latitude": "25.3176",
                "longitude": "82.9739",
                "address": "Varanasi test address",
                "city": "Varanasi",
                "openingImage": self.image_upload("opening.jpg"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(opening_response.status_code, 201)
        self.assertEqual(opening_response.get_json()["submission"]["submissionStatus"], "opening_saved")

        closing_response = self.client.post(
            "/api/driver-submissions",
            data={
                "submissionMode": "closing",
                "driverToken": driver_token,
                "slipNo": slip_no,
                "closeDate": "2026-04-19",
                "closeTime": "18:00",
                "closeMeter": "140",
                "timestamp": "2026-04-19T18:00:00Z",
                "latitude": "25.3177",
                "longitude": "82.9740",
                "address": "Varanasi closing address",
                "city": "Varanasi",
                "closingImage": self.image_upload("closing.jpg"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(closing_response.status_code, 201)
        self.assertEqual(closing_response.get_json()["submission"]["submissionStatus"], "completed")

    def test_driver_coordinates_must_be_numeric(self):
        # Coordinates reach the staff dashboard inside a Google Maps link, so a
        # driver link holder must not be able to put markup into them.
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)
        slip = slip_response.get_json()["slip"]
        slip_no = slip["slipNo"]
        driver_token = slip["driverAccessToken"]

        def submit_opening(latitude, longitude):
            return self.client.post(
                "/api/driver-submissions",
                data={
                    "submissionMode": "opening",
                    "driverToken": driver_token,
                    "slipNo": slip_no,
                    "startMeter": "100",
                    "timestamp": "2026-04-19T09:00:00Z",
                    "latitude": latitude,
                    "longitude": longitude,
                    "address": "Varanasi test address",
                    "city": "Varanasi",
                    "openingImage": self.image_upload("opening.jpg"),
                },
                content_type="multipart/form-data",
            )

        injected = '25.3176"><script>alert(1)</script>'
        self.assertEqual(submit_opening(injected, "82.9739").status_code, 400)
        self.assertEqual(submit_opening("25.3176", injected).status_code, 400)
        # Out of range and non-finite values are rejected too.
        self.assertEqual(submit_opening("91", "82.9739").status_code, 400)
        self.assertEqual(submit_opening("25.3176", "181").status_code, 400)
        self.assertEqual(submit_opening("nan", "82.9739").status_code, 400)
        self.assertEqual(submit_opening("inf", "82.9739").status_code, 400)

        self.assertEqual(submit_opening("25.3176", "82.9739").status_code, 201)

        dashboard = self.client.get("/api/dashboard").get_json()
        row = next(item for item in dashboard["items"] if item["slipNo"] == slip_no)
        self.assertEqual(row["mapLink"], "https://www.google.com/maps?q=25.3176,82.9739")
        self.assertNotIn("<script>", row["mapLink"])

    def test_slip_files_under_the_month_the_duty_started(self):
        # A slip written up for a duty next month, but actually started by the
        # driver today, belongs to this month -- and so does its image.
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )

        created_on = datetime.utcnow()
        duty_day = created_on + timedelta(days=40)
        self.assertNotEqual(
            (created_on.year, created_on.month),
            (duty_day.year, duty_day.month),
            "test needs a duty date in a different month from today",
        )
        duty_date = duty_day.strftime("%Y-%m-%d")

        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Future Duty",
                "guestMobile": "9876543210",
                "dutyDate": duty_date,
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)
        slip = slip_response.get_json()["slip"]

        # Until a driver starts it, the planned duty date is all there is.
        self.assertEqual(
            self.app_module.slip_month_key(slip), (duty_day.year, duty_day.month)
        )
        self.assertTrue(
            self.app_module.monthly_excel_path(duty_day.year, duty_day.month).exists(),
            "a pending slip should file under its planned duty month",
        )

        # The driver starts the duty today, ahead of the planned date.
        self.assertEqual(
            self.client.post(
                "/api/driver-submissions",
                data={
                    "submissionMode": "opening",
                    "driverToken": slip["driverAccessToken"],
                    "slipNo": slip["slipNo"],
                    "startMeter": "100",
                    "timestamp": f"{created_on.strftime('%Y-%m-%d')}T09:00:00Z",
                    "latitude": "25.3176",
                    "longitude": "82.9739",
                    "address": "Varanasi test address",
                    "city": "Varanasi",
                    "openingImage": self.image_upload("opening.jpg"),
                },
                content_type="multipart/form-data",
            ).status_code,
            201,
        )

        started_slip = next(
            item
            for item in self.app_module.read_json(self.app_module.SLIPS_FILE)
            if item["slipNo"] == slip["slipNo"]
        )
        self.assertEqual(
            self.app_module.slip_month_key(started_slip),
            (created_on.year, created_on.month),
            "once started, the slip moves to the month the work began",
        )

        image_month = created_on.strftime("%Y-%m")
        images = list((self.uploads_dir / "image" / image_month).rglob("*.jpeg"))
        self.assertEqual(len(images), 1, f"expected one image under {image_month}")
        self.assertIn(slip["slipNo"], images[0].parent.name)

    def test_multi_month_duty_stays_in_the_month_it_started(self):
        # A duty that starts in one month and closes months later keeps both
        # its record and both photos in the month it began.
        #
        # The opening is stamped with the server clock, so the start month is
        # whatever month the suite runs in -- pinning it to a literal date made
        # this pass only during that one calendar month.
        self.load_app()
        started = self.app_module.utc_now()
        start_month = (started.year, started.month)
        close_month = (start_month[0] + (start_month[1] + 3) // 12, (start_month[1] + 3) % 12 + 1)
        start_folder = f"{start_month[0]:04d}-{start_month[1]:02d}"
        close_folder = f"{close_month[0]:04d}-{close_month[1]:02d}"
        start_date = f"{start_folder}-15"
        close_date = f"{close_folder}-04"
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        slip = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Long Duty",
                "guestMobile": "9876543210",
                "dutyDate": start_date,
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        ).get_json()["slip"]
        slip_no, token = slip["slipNo"], slip["driverAccessToken"]

        self.assertEqual(
            self.client.post(
                "/api/driver-submissions",
                data={
                    "submissionMode": "opening", "driverToken": token, "slipNo": slip_no,
                    "startMeter": "100", "timestamp": f"{start_date}T09:00:00Z",
                    "latitude": "25.3176", "longitude": "82.9739",
                    "address": "Varanasi", "city": "Varanasi",
                    "openingImage": self.image_upload("opening.jpg"),
                },
                content_type="multipart/form-data",
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/driver-submissions",
                data={
                    "submissionMode": "closing", "driverToken": token, "slipNo": slip_no,
                    "closeDate": close_date, "closeTime": "18:00", "closeMeter": "900",
                    "timestamp": f"{close_date}T18:00:00Z",
                    "latitude": "25.3177", "longitude": "82.9740",
                    "address": "Varanasi", "city": "Varanasi",
                    "closingImage": self.image_upload("closing.jpg"),
                },
                content_type="multipart/form-data",
            ).status_code,
            201,
        )

        submission = next(
            item
            for item in self.app_module.read_json(self.app_module.SUBMISSIONS_FILE)
            if item["slipNo"] == slip_no
        )
        self.assertEqual(self.app_module.submission_month_key(submission), start_month)

        # Both photos live under the starting month, not the closing one.
        opened = sorted(p.name for p in (self.uploads_dir / "image" / start_folder).rglob("*.jpeg"))
        self.assertEqual(len(opened), 2, f"both images should be under {start_folder}, got {opened}")
        self.assertFalse((self.uploads_dir / "image" / close_folder).exists())

    def test_unknown_slip_does_not_force_a_drive_restore_off_vercel(self):
        # A forced restore overwrites newer local records, and these driver
        # endpoints need no login -- so a made-up slip number must not trigger it.
        self.load_app()
        calls = []
        self.app_module.google_drive_backup_enabled = lambda: True
        self.app_module.restore_google_drive_backup = lambda **kwargs: calls.append(kwargs)

        self.assertEqual(self.client.get("/api/slips/TIC-99999?token=x").status_code, 404)
        self.assertEqual(self.client.get("/driver.html?slip=TIC-99999&token=x").status_code, 403)
        self.assertEqual(calls, [])

    def test_reverse_geocode_requires_staff_or_a_valid_driver_link(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        slip = self._slip_fixture().get_json()["slip"]
        self.client.post("/api/logout")

        lookups = []

        class FakeResponse:
            def raise_for_status(self):
                pass

            def json(self):
                return {"display_name": "Varanasi", "address": {"city": "Varanasi"}}

        self.app_module.requests.get = lambda *args, **kwargs: lookups.append(kwargs) or FakeResponse()

        anonymous = self.client.get("/api/reverse-geocode?lat=25.3&lon=82.9")
        self.assertEqual(anonymous.status_code, 403)
        wrong_token = self.client.get(
            f"/api/reverse-geocode?lat=25.3&lon=82.9&slip={slip['slipNo']}&token=wrong"
        )
        self.assertEqual(wrong_token.status_code, 403)
        self.assertEqual(lookups, [])

        driver = self.client.get(
            f"/api/reverse-geocode?lat=25.3&lon=82.9&slip={slip['slipNo']}"
            f"&token={slip['driverAccessToken']}"
        )
        self.assertEqual(driver.status_code, 200)
        self.assertEqual(driver.get_json()["city"], "Varanasi")
        self.assertEqual(len(lookups), 1)

    def _slip_fixture(self, guest="Guest"):
        return self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": guest,
                "guestMobile": "9876543210",
                "dutyDate": "2026-07-30",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )

    def test_archive_restore_and_permanent_delete_work_on_json_storage(self):
        # These were previously refused with "available after the MySQL
        # migration", which left the owner panel's buttons dead.
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        slip_no = self._slip_fixture("Archive Me").get_json()["slip"]["slipNo"]

        self.assertEqual(self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False}).status_code, 200)
        self.assertEqual(
            self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False}).status_code,
            409,
            "archiving twice should conflict",
        )
        archived = self.client.get("/api/slips/archived")
        self.assertEqual(archived.status_code, 200)
        self.assertEqual([i["slipNo"] for i in archived.get_json()["slips"]], [slip_no])
        self.assertNotIn(
            slip_no,
            [i["slipNo"] for i in self.client.get("/api/dashboard").get_json()["items"]],
            "archived slips must not show on the dashboard",
        )

        self.assertEqual(self.client.post(f"/api/slips/{slip_no}/restore").status_code, 200)
        self.assertIn(slip_no, [i["slipNo"] for i in self.client.get("/api/dashboard").get_json()["items"]])

        # Permanent delete requires archiving first, then the owner password.
        self.assertEqual(
            self.client.delete(f"/api/slips/{slip_no}", json={"permanent": True, "ownerPassword": "AdminPass123"}).status_code,
            409,
        )
        self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False})
        self.assertEqual(self.client.delete(f"/api/slips/{slip_no}", json={"permanent": True}).status_code, 403)
        self.assertEqual(
            self.client.delete(f"/api/slips/{slip_no}", json={"permanent": True, "ownerPassword": "wrong"}).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f"/api/slips/{slip_no}", json={"permanent": True, "ownerPassword": "AdminPass123"}).status_code,
            200,
        )
        self.assertEqual(self.client.get("/api/slips/archived").get_json()["slips"], [])

    def test_permanently_deleted_slip_is_retained_in_the_drive_backup(self):
        # A permanently deleted slip leaves the live register but must stay
        # retrievable from the Google Drive backup for later disputes/audits.
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        slip = self._slip_fixture("Retained Guest").get_json()["slip"]
        slip_no, token = slip["slipNo"], slip["driverAccessToken"]
        self.assertEqual(
            self.client.post(
                "/api/driver-submissions",
                data={
                    "submissionMode": "opening", "driverToken": token, "slipNo": slip_no,
                    "startMeter": "1000", "timestamp": "2026-07-28T09:00:00Z",
                    "latitude": "25.3176", "longitude": "82.9739",
                    "address": "Varanasi", "city": "Varanasi",
                    "openingImage": self.image_upload("opening.jpg"),
                },
                content_type="multipart/form-data",
            ).status_code,
            201,
        )

        self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False})
        self.client.delete(
            f"/api/slips/{slip_no}", json={"permanent": True, "ownerPassword": "AdminPass123"}
        )

        # Gone from the live register.
        self.assertNotIn(
            slip_no, [i["slipNo"] for i in self.client.get("/api/dashboard").get_json()["items"]]
        )

        # Still present in the backup archive, with its photo.
        archive, _name = self.app_module.build_google_drive_backup_archive()
        with zipfile.ZipFile(archive) as bundle:
            retained = [n for n in bundle.namelist() if f"deleted-records/{slip_no}/" in n]
            self.assertTrue(retained, "the deleted slip should be in the backup zip")
            record_name = next(n for n in retained if n.endswith("record.json"))
            record = json.loads(bundle.read(record_name))
            self.assertEqual(record["slip"]["guestName"], "Retained Guest")
            self.assertEqual(record["submission"]["startMeter"], 1000.0)
            self.assertTrue(record.get("permanentlyDeletedAt"))
            self.assertEqual(len([n for n in retained if n.endswith(".jpeg")]), 1)

    def test_owner_can_view_deleted_records_and_their_images(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "Ramesh", "phone": "+919876543210"},
        )
        self.client.post(
            "/api/employees", json={"username": "Staff View", "password": "9876543210"}
        )
        slip = self._slip_fixture("Viewable Guest").get_json()["slip"]
        slip_no, token = slip["slipNo"], slip["driverAccessToken"]
        self.client.post(
            "/api/driver-submissions",
            data={
                "submissionMode": "opening", "driverToken": token, "slipNo": slip_no,
                "startMeter": "1000", "timestamp": "2026-07-28T09:00:00Z",
                "latitude": "25.3176", "longitude": "82.9739",
                "address": "Varanasi Cantt", "city": "Varanasi",
                "openingImage": self.image_upload("opening.jpg"),
            },
            content_type="multipart/form-data",
        )

        # Archived only: belongs in the archived list, not the deleted list.
        self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False})
        self.assertEqual(self.client.get("/api/deleted-records").get_json()["items"], [])

        self.client.delete(
            f"/api/slips/{slip_no}", json={"permanent": True, "ownerPassword": "AdminPass123"}
        )
        listing = self.client.get("/api/deleted-records")
        self.assertEqual(listing.status_code, 200)
        items = listing.get_json()["items"]
        self.assertEqual(len(items), 1)
        record = items[0]
        self.assertEqual(record["slipNo"], slip_no)
        self.assertEqual(record["guestName"], "Viewable Guest")
        self.assertEqual(record["openingAddress"], "Varanasi Cantt")
        self.assertTrue(record["deletedAt"])

        # The retained photo is served from the retention folder.
        self.assertTrue(record["openingImage"].startswith("/api/deleted-records/"))
        self.assertEqual(self.client.get(record["openingImage"]).status_code, 200)

        # Hardening: only images, only inside the retention folder, admin only.
        self.assertEqual(
            self.client.get(f"/api/deleted-records/{slip_no}/images/record.json").status_code, 404
        )
        self.assertEqual(
            self.client.get(f"/api/deleted-records/{slip_no}/images/..%2F..%2Fslips.json").status_code,
            404,
        )
        self.assertEqual(self.client.get("/api/deleted-records?limit=abc").status_code, 400)

        self.client.post("/api/logout")
        self.assertEqual(self.login("Staff View", "9876543210").status_code, 200)
        self.assertEqual(self.client.get("/api/deleted-records").status_code, 403)
        self.assertEqual(self.client.get(record["openingImage"]).status_code, 403)

    def test_restoring_a_slip_clears_its_deleted_copy(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        slip_no = self._slip_fixture("Back Again").get_json()["slip"]["slipNo"]
        self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False})
        archive_dir = self.app_module.deleted_slip_archive_dir(slip_no)
        self.assertTrue(archive_dir.exists())

        self.assertEqual(self.client.post(f"/api/slips/{slip_no}/restore").status_code, 200)
        self.assertFalse(
            archive_dir.exists(), "restoring should drop the archived copy, the slip is live again"
        )

    def test_deleted_slip_number_is_never_reissued(self):
        # A duty slip number can be on a printed slip or an invoice, so it must
        # not be handed to a different booking after a delete.
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        first = self._slip_fixture("First").get_json()["slip"]["slipNo"]
        second = self._slip_fixture("Second").get_json()["slip"]["slipNo"]
        self.client.delete(f"/api/slips/{second}", json={"permanent": False})
        self.client.delete(f"/api/slips/{second}", json={"permanent": True, "ownerPassword": "AdminPass123"})

        third = self._slip_fixture("Third").get_json()["slip"]["slipNo"]
        self.assertNotIn(third, {first, second})
        self.assertEqual(third, "TIC-0003")

    def test_audit_log_records_actions_on_json_storage(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "D", "phone": "+919876543210"},
        )
        slip_no = self._slip_fixture("Audited").get_json()["slip"]["slipNo"]
        self.client.delete(f"/api/slips/{slip_no}", json={"permanent": False})

        logs = self.client.get("/api/audit-logs")
        self.assertEqual(logs.status_code, 200)
        entries = logs.get_json()["logs"]
        self.assertTrue(any(e["action"] == "archived" and e["resourceId"] == slip_no for e in entries))
        self.assertEqual(entries[0]["actorRole"], "admin")
        self.assertEqual(self.client.get("/api/audit-logs?limit=abc").status_code, 400)

    def test_dashboard_search_matches_guest_and_car_not_only_slip_number(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.client.post(
            "/api/cars",
            json={"car_number": "UP65AB1234", "driver_name": "Ramesh", "phone": "+919876543210"},
        )
        self._slip_fixture("Mr Sharma")
        self._slip_fixture("Mrs Verma")

        def found(query):
            return [i["slipNo"] for i in self.client.get(f"/api/dashboard?slip={query}").get_json()["items"]]

        self.assertEqual(len(found("Sharma")), 1)
        self.assertEqual(len(found("verma")), 1, "search should be case-insensitive")
        self.assertEqual(len(found("UP65AB1234")), 2, "car number matches both slips")
        self.assertEqual(len(found("Ramesh")), 2, "driver name matches both slips")
        self.assertEqual(len(found("nothing-matches")), 0)

    def test_staff_can_view_uploaded_images_after_opening_is_locked(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        self.assertEqual(
            self.client.post(
                "/api/employees",
                json={"username": "Employee Image", "password": "9876543210"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        slip_response = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(slip_response.status_code, 201)
        slip = slip_response.get_json()["slip"]
        opening_response = self.client.post(
            "/api/driver-submissions",
            data={
                "submissionMode": "opening",
                "driverToken": slip["driverAccessToken"],
                "slipNo": slip["slipNo"],
                "startMeter": "100",
                "timestamp": "2026-04-19T09:00:00Z",
                "latitude": "25.3176",
                "longitude": "82.9739",
                "address": "Varanasi test address",
                "city": "Varanasi",
                "openingImage": self.image_upload("opening.jpg"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(opening_response.status_code, 201)
        image_url = opening_response.get_json()["submission"]["openingImage"]

        self.client.post("/api/logout")
        self.assertEqual(self.login("Employee Image", "9876543210").status_code, 200)
        image_response = self.client.get(image_url)
        try:
            self.assertEqual(image_response.status_code, 200)
            self.assertEqual(image_response.mimetype, "image/jpeg")
        finally:
            image_response.close()

    def test_backend_ignores_stale_client_slip_number(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )

        first = self.client.post(
            "/api/slips",
            json={
                "slipNo": "TIC-0001",
                "carNumber": "UP65AB1234",
                "guestName": "Guest One",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        second = self.client.post(
            "/api/slips",
            json={
                "slipNo": "TIC-0001",
                "carNumber": "UP65AB1234",
                "guestName": "Guest Two",
                "guestMobile": "9876543211",
                "dutyDate": "2026-04-20",
                "startTime": "10:00",
                "reportingPlace": "Hotel",
            },
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.get_json()["slip"]["slipNo"], "TIC-0001")
        self.assertEqual(second.get_json()["slip"]["slipNo"], "TIC-0002")

    def test_employee_can_edit_own_pending_slip_but_not_an_admin_slip(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/employees",
                json={"username": "Slip Editor", "password": "9876543210"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        admin_slip = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Admin Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        ).get_json()["slip"]
        self.client.post("/api/logout")
        self.assertEqual(self.login("Slip Editor", "9876543210").status_code, 200)
        employee_slip = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Employee Guest",
                "guestMobile": "9876543211",
                "dutyDate": "2026-04-20",
                "startTime": "10:00",
                "reportingPlace": "Hotel",
            },
        ).get_json()["slip"]

        updated = self.client.put(
            f"/api/slips/{employee_slip['slipNo']}",
            json={
                "guestName": "Updated Guest",
                "guestMobile": "9876543211",
                "dutyDate": "2026-04-20",
                "startTime": "10:30",
                "reportingPlace": "Railway Station",
            },
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["slip"]["guestName"], "Updated Guest")

        forbidden = self.client.put(
            f"/api/slips/{admin_slip['slipNo']}",
            json={
                "guestName": "Unauthorized Change",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(forbidden.status_code, 403)

    def test_production_session_writes_need_no_csrf_header(self):
        # Staff sign-in alone authorizes writes. The Lax session cookie blocks
        # cross-site posts, so no extra token is required and staff never see a
        # "security token expired" error mid-task.
        self.load_app()
        self.app_module.app.config["TESTING"] = False
        self.assertEqual(self.login().status_code, 200)
        car_payload = {
            "car_number": "UP65AB1234",
            "driver_name": "Driver Test",
            "phone": "+919876543210",
        }

        accepted = self.client.post("/api/cars", json=car_payload)
        self.assertEqual(accepted.status_code, 201)
        self.assertNotIn("csrfToken", self.client.get("/api/session").get_json())

    def test_employee_can_export_owner_created_monthly_slips(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/employees",
                json={"username": "Shared Export User", "password": "9876543210"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/cars",
                json={
                    "car_number": "UP65AB1234",
                    "driver_name": "Driver Test",
                    "phone": "+919876543210",
                },
            ).status_code,
            201,
        )
        created = self.client.post(
            "/api/slips",
            json={
                "carNumber": "UP65AB1234",
                "guestName": "Owner Created Guest",
                "guestMobile": "9876543210",
                "dutyDate": "2026-04-19",
                "startTime": "09:00",
                "reportingPlace": "Airport",
            },
        )
        self.assertEqual(created.status_code, 201)
        created_slip = created.get_json()["slip"]
        slip_no = created_slip["slipNo"]
        # The slip files under the month of its duty date, not the month it
        # happened to be created in.
        duty_year, duty_month = created_slip["dutyDate"][:7].split("-")

        self.client.post("/api/logout")
        self.assertEqual(self.login("Shared Export User", "9876543210").status_code, 200)
        dashboard = self.client.get("/api/dashboard")
        self.assertEqual(dashboard.status_code, 200)
        self.assertIn(slip_no, [item["slipNo"] for item in dashboard.get_json()["items"]])

        exported = self.client.get(f"/api/exports/excel?year={duty_year}&month={int(duty_month)}")
        self.assertEqual(exported.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(exported.data)) as workbook:
            content = b"".join(workbook.read(name) for name in workbook.namelist() if name.endswith(".xml"))
        self.assertIn(slip_no.encode("utf-8"), content)

    def test_invalid_json_returns_storage_error(self):
        self.load_app()
        self.assertEqual(self.login().status_code, 200)

        (self.data_dir / "employees.json").write_text("{invalid", encoding="utf-8")
        response = self.client.get("/api/employees")
        self.assertEqual(response.status_code, 500)
        self.assertIn("invalid JSON", response.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
