from pathlib import Path
from datetime import datetime, timedelta
import ipaddress

import uvicorn
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID


ROOT = Path(__file__).resolve().parent
CERTS = ROOT / "certs"


def ensure_local_certificate():
    """Create a development-only certificate when a clone has no local certs."""
    key_path = CERTS / "localhost-key.pem"
    cert_path = CERTS / "localhost-cert.pem"
    if key_path.exists() and cert_path.exists():
        return key_path, cert_path

    CERTS.mkdir(parents=True, exist_ok=True)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "AuraBooking local development"),
        x509.NameAttribute(NameOID.COMMON_NAME, "localhost"),
    ])
    certificate = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(datetime.utcnow() - timedelta(minutes=1))
        .not_valid_after(datetime.utcnow() + timedelta(days=365))
        .add_extension(x509.SubjectAlternativeName([
            x509.DNSName("localhost"),
            x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
        ]), critical=False)
        .sign(key, hashes.SHA256())
    )
    key_path.write_bytes(key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.TraditionalOpenSSL,
        serialization.NoEncryption(),
    ))
    cert_path.write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    print(f"Generated local HTTPS certificate in {CERTS}")
    return key_path, cert_path


if __name__ == "__main__":
    key_path, cert_path = ensure_local_certificate()
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        ssl_keyfile=str(key_path),
        ssl_certfile=str(cert_path),
    )
