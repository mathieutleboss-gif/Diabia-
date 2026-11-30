"""Client HTTPS fixe, sans redirection, retry, outil ou sortie médicale libre."""

import http.client
import json
import os
import time

from corpus import catalogue_revu
from generation import SCHEMA, decoder, messages

MODELE = "openai/gpt-oss-20b"


def configuration(env):
    if env.get("ASSISTANT_FREE_PLAN_CONFIRMED") != "true" or not env.get(
        "GROQ_API_KEY"
    ):
        raise ValueError("Clé de recette ou confirmation du plan gratuit absente")
    quotas = [
        int(env.get("GROQ_QUOTA_" + k, "0")) for k in ("RPM", "RPD", "TPM", "TPD")
    ]
    rpm, rpd, tpm, tpd = quotas
    minute = min(2, max(1, rpm * 4 // 5), tpm * 4 // 5 // 4096)
    jour = min(10, max(1, rpd * 4 // 5), tpd * 4 // 5 // 4096)
    if min(*quotas, minute, jour) < 1:
        raise ValueError("Quotas insuffisants ou absents")
    return minute, jour


def demander(plan, memoire, exemple, coffre):
    """exemple est un index interne dans le corpus revu, jamais le texte saisi."""
    minute, jour = configuration(os.environ)
    question = catalogue_revu()[exemple] if exemple is not None else None
    body = json.dumps(
        {
            "model": MODELE,
            "messages": messages(question, plan, memoire),
            "temperature": 0,
            "max_completion_tokens": 512,
            "reasoning_effort": "low",
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "plan", "strict": True, "schema": SCHEMA},
            },
        }
    )
    if len(body.encode()) + 512 + 256 > 4096:
        raise ValueError("Réservation tokens insuffisante")
    if not coffre.reserver(minute, jour):
        raise ValueError("Quota local atteint")
    debut = time.monotonic()
    conn = http.client.HTTPSConnection("api.groq.com", timeout=15)
    try:
        conn.request(
            "POST",
            "/openai/v1/chat/completions",
            body.encode(),
            {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + os.environ["GROQ_API_KEY"],
            },
        )
        r = conn.getresponse()
        if r.status == 429:
            delai = r.getheader("retry-after", "")
            coffre.suspendre(
                max(60, int(delai)) if delai.isdecimal() and len(delai) < 9 else 86400
            )
        if r.status != 200:
            raise ValueError(f"Groq HTTP {r.status}")
        return decoder(r.read(65537)), round((time.monotonic() - debut) * 1000)
    finally:
        conn.close()
