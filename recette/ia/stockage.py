"""Coffre de recette mono-opérateur et réservation transactionnelle de quota."""

import hashlib
import json
import os
from pathlib import Path
import sqlite3
import time

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


class Coffre:
    def __init__(self, dossier, phrase):
        if len(phrase) < 12:
            raise ValueError("Phrase secrète trop courte (12 caractères minimum)")
        dossier = Path(dossier)
        dossier.mkdir(mode=0o700, parents=True, exist_ok=True)
        if dossier.stat().st_mode & 0o077:
            raise ValueError("Le répertoire de recette doit être privé (0700)")
        self.db = sqlite3.connect(dossier / "recette.sqlite3", timeout=5)
        self.db.executescript("""
          CREATE TABLE IF NOT EXISTS meta(id INTEGER PRIMARY KEY, salt BLOB, preuve BLOB);
          CREATE TABLE IF NOT EXISTS tours(id INTEGER PRIMARY KEY, fil TEXT, contenu BLOB);
          CREATE TABLE IF NOT EXISTS reservations(instant INTEGER);
          CREATE TABLE IF NOT EXISTS suspension(id INTEGER PRIMARY KEY, fin INTEGER);
        """)
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            meta = self.db.execute("SELECT salt,preuve FROM meta WHERE id=1").fetchone()
            sel = meta[0] if meta else os.urandom(16)
            cle = hashlib.scrypt(
                phrase.encode(),
                salt=sel,
                dklen=32,
                n=2**17,
                r=8,
                p=1,
                maxmem=256 * 1024 * 1024,
            )
            self.aes = AESGCM(cle)
            if meta:
                self.ouvrir(meta[1], b"diabia-recette-v1")
            else:
                self.db.execute(
                    "INSERT INTO meta VALUES(1,?,?)",
                    (sel, self.sceller(b"OK", b"diabia-recette-v1")),
                )

    def sceller(self, texte, aad):
        nonce = os.urandom(12)
        return nonce + self.aes.encrypt(nonce, texte, aad)

    def ouvrir(self, valeur, aad):
        return self.aes.decrypt(valeur[:12], valeur[12:], aad)

    def lire(self, fil):
        rows = self.db.execute(
            "SELECT id,contenu FROM tours WHERE fil=? ORDER BY id", (fil,)
        )
        return [json.loads(self.ouvrir(val, f"{fil}:{i}".encode())) for i, val in rows]

    def ajouter(self, fil, tour, attendu):
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            if (
                self.db.execute(
                    "SELECT count(*) FROM tours WHERE fil=?", (fil,)
                ).fetchone()[0]
                != attendu
            ):
                raise ValueError("Conversation modifiée, rouvrir le fil")
            i = self.db.execute("INSERT INTO tours(fil) VALUES(?)", (fil,)).lastrowid
            contenu = self.sceller(
                json.dumps(tour, ensure_ascii=False).encode(), f"{fil}:{i}".encode()
            )
            self.db.execute("UPDATE tours SET contenu=? WHERE id=?", (contenu, i))

    def reserver(self, minute, jour):
        now = int(time.time())
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            self.db.execute("DELETE FROM reservations WHERE instant<=?", (now - 86400,))
            if self.db.execute(
                "SELECT 1 FROM suspension WHERE fin>?", (now,)
            ).fetchone():
                return False
            for fenetre, maximum in ((60, minute), (86400, jour)):
                n = self.db.execute(
                    "SELECT count(*) FROM reservations WHERE instant>?",
                    (now - fenetre,),
                ).fetchone()[0]
                if n >= maximum:
                    return False
            self.db.execute("INSERT INTO reservations VALUES(?)", (now,))
            return True

    def suspendre(self, secondes):
        with self.db:
            self.db.execute(
                "INSERT INTO suspension VALUES(1,?) ON CONFLICT(id) DO UPDATE SET fin=max(fin,excluded.fin)",
                (int(time.time()) + secondes,),
            )
