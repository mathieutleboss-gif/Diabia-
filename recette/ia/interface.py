"""Interface réservée à la boucle locale. Aucun démarrage par Next ou le Worker."""

from functools import partial
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import secrets

ICI = Path(__file__).resolve().parent


class DiscussionHTTP(BaseHTTPRequestHandler):
    def __init__(self, *args, cle, lire, envoyer, **kwargs):
        self.cle, self.lire, self.envoyer = cle, lire, envoyer
        super().__init__(*args, **kwargs)

    def log_message(self, format, *args):
        pass  # Ne journaliser ni les questions ni l’adresse privée.

    def repondre(self, code, corps=b"", mime="application/json"):
        self.send_response(code)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        )
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def autoriser(self, ecriture=False):
        hote = f"127.0.0.1:{self.server.server_port}"
        return (
            self.headers.get("Host") == hote
            and secrets.compare_digest(
                self.headers.get("Authorization", "").encode(),
                ("Bearer " + self.cle).encode(),
            )
            and (not ecriture or self.headers.get("Origin") == "http://" + hote)
        )

    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            return self.repondre(403)
        if self.path == "/":
            return self.repondre(
                200, (ICI / "interface.html").read_bytes(), "text/html;charset=utf-8"
            )
        if self.path == "/discussion.js":
            return self.repondre(
                200,
                (ICI / "discussion.js").read_bytes(),
                "text/javascript;charset=utf-8",
            )
        if self.path != "/fil":
            return self.repondre(404)
        if not self.autoriser():
            return self.repondre(403)
        self.repondre(200, json.dumps(self.lire()).encode())

    def do_POST(self):
        if self.path != "/fil" or not self.autoriser(True):
            return self.repondre(403)
        if self.headers.get_content_type() != "application/json":
            return self.repondre(415)
        try:
            taille = int(self.headers.get("Content-Length", "0"))
            if not 0 < taille <= 6000:
                return self.repondre(413)
            body = json.loads(self.rfile.read(taille))
            if (
                not isinstance(body, dict)
                or set(body) != {"question"}
                or not isinstance(body["question"], str)
            ):
                return self.repondre(400)
            question = body["question"].strip()
            if not 0 < len(question) <= 600:
                return self.repondre(400)
        except (ValueError, UnicodeError):
            return self.repondre(400)
        try:
            tour = self.envoyer(question)
        except Exception:
            return self.repondre(503)
        self.repondre(200, json.dumps(tour).encode())


def serveur(lire, envoyer):
    cle = secrets.token_urlsafe(32)
    httpd = HTTPServer(
        ("127.0.0.1", 0), partial(DiscussionHTTP, cle=cle, lire=lire, envoyer=envoyer)
    )
    return httpd, f"http://127.0.0.1:{httpd.server_port}/#{cle}"
