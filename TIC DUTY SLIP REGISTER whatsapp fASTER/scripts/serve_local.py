"""Run the app on this machine as a LAN test server, over HTTPS.

Phone browsers only expose the camera and GPS in a "secure context": HTTPS, or
localhost. Plain http://<lan-ip>:3000 leaves navigator.mediaDevices undefined,
so the driver page fails with "This browser does not support camera capture."
This script serves HTTPS with a self-signed certificate that is valid for this
machine's LAN address, which makes the driver flow testable from a real phone.

Development only. It is not a production server -- Hostinger terminates TLS
itself and runs the app through Procfile/passenger_wsgi.py.

    python scripts/serve_local.py
"""

from __future__ import annotations

import ipaddress
import socket
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

CERT_DIR = PROJECT_ROOT / ".certs"
CERT_FILE = CERT_DIR / "local-server.crt"
KEY_FILE = CERT_DIR / "local-server.key"
CERT_VALID_DAYS = 365


def detect_lan_ip() -> str:
    """Find the address other devices on the same Wi-Fi should connect to."""
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # No packets are sent; this just asks the OS which interface it would use.
        probe.connect(("8.8.8.8", 80))
        return probe.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        probe.close()


def certificate_covers(host: str) -> bool:
    if not CERT_FILE.exists() or not KEY_FILE.exists():
        return False

    from cryptography import x509

    try:
        certificate = x509.load_pem_x509_certificate(CERT_FILE.read_bytes())
    except ValueError:
        return False

    if certificate.not_valid_after_utc <= datetime.now(timezone.utc):
        return False

    try:
        san = certificate.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
    except x509.ExtensionNotFound:
        return False
    return ipaddress.ip_address(host) in san.get_values_for_type(x509.IPAddress)


def create_certificate(lan_ip: str) -> None:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID

    CERT_DIR.mkdir(parents=True, exist_ok=True)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = x509.Name(
        [x509.NameAttribute(NameOID.COMMON_NAME, "Travel Info Center local test server")]
    )
    now = datetime.now(timezone.utc)
    certificate = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(subject)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=CERT_VALID_DAYS))
        .add_extension(
            x509.SubjectAlternativeName(
                [
                    x509.DNSName("localhost"),
                    x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
                    x509.IPAddress(ipaddress.ip_address(lan_ip)),
                ]
            ),
            critical=False,
        )
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .sign(key, hashes.SHA256())
    )

    CERT_FILE.write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    KEY_FILE.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )


def main() -> int:
    lan_ip = detect_lan_ip()
    if not certificate_covers(lan_ip):
        print(f"Creating a self-signed certificate for {lan_ip} ...")
        create_certificate(lan_ip)

    from backend.app import DATA_DIR, UPLOADS_DIR, app

    port = int(__import__("os").environ.get("PORT", "3000"))
    print()
    print("  Travel Info Center - local test server")
    print("  " + "-" * 44)
    print(f"  This laptop : https://localhost:{port}")
    print(f"  Phone / LAN : https://{lan_ip}:{port}")
    print()
    print(f"  Data   -> {DATA_DIR}")
    print(f"  Images -> {UPLOADS_DIR}")
    print()
    print("  The certificate is self-signed, so each device shows a warning once.")
    print("  Accept it (Advanced -> Proceed) to get camera and GPS access.")
    print("  Stop the server with Ctrl+C.")
    print()

    app.run(host="0.0.0.0", port=port, debug=False, ssl_context=(str(CERT_FILE), str(KEY_FILE)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
