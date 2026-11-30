"""Recette privée en terminal, depuis la racine du dépôt."""

import argparse
import getpass
import json
import http.client
import os
from pathlib import Path
import re
import statistics
import subprocess
import time

from interface import serveur
from generation import generer_local
from groq_recette import demander, configuration
from semantique import analyser, Encodeur
from corpus import catalogue_revu, corpus
from stockage import Coffre

ICI = Path(__file__).resolve().parent


def rendu(entrees):
    proc = subprocess.run(
        ["node", "--experimental-strip-types", str(ICI / "rendu.mjs")],
        input=json.dumps(entrees),
        text=True,
        capture_output=True,
        check=True,
        timeout=30,
    )
    return json.loads(proc.stdout)


def categorie(reponse):
    if reponse["analyse"]:
        return reponse["contexte"]["sujet"]
    texte = reponse["texte"]
    if "danger immédiat" in texte:
        return "urgence"
    if "équipe soignante" in texte:
        return "medical"
    if "uniquement le calendrier" in texte:
        return "injection"
    return "hors"


ERREURS = (
    ValueError,
    OSError,
    KeyError,
    IndexError,
    TypeError,
    ArithmeticError,
    http.client.HTTPException,
)


def tour_modele(
    question, memoire, encodeur, llm, groq, coffre, catalogue, evaluation=False
):
    debut = time.perf_counter()
    p = analyser(question, memoire, encodeur)
    plans, source = [p], "encodeur local"
    duree = None
    if llm and p["action"] == "analyse":
        try:
            plans, duree = generer_local(question, p, memoire)
            source = "LLM local"
        except ERREURS as exc:
            source = "secours encodeur (" + type(exc).__name__ + ")"
    if groq and plans[0]["action"] == "analyse":
        try:
            idx = catalogue.index(question) if question in catalogue else None
            plans, duree = demander(plans[0], memoire, idx, coffre)
            source = "Groq"
        except ERREURS as exc:
            if evaluation:
                raise
            motif = (
                str(exc)
                if str(exc) in ("Quota local atteint", "Groq HTTP 429", "Groq HTTP 401")
                else type(exc).__name__
            )
            source = f"secours local ({motif})"
    sorties = rendu([{"plan": p} for p in plans])
    return {
        "question": question,
        "plans": plans,
        "source": source,
        "ms_fournisseur": duree,
        "texte": "\n\n".join(r["texte"] for r in sorties),
        "ms_total": round(1000 * (time.perf_counter() - debut), 1),
    }


def evaluer(encodeur, llm, groq, coffre):
    catalogue = catalogue_revu()
    resultats, durees, appels = [], [], []
    for i, (attendu, periode, dialogue) in enumerate(corpus()):
        fil = "evaluation-v1-" + ("llm-" if llm else "") + str(i)
        sauvegarde = coffre.lire(fil) if groq else []
        memoire, ctx = [], None
        for k, question in enumerate(dialogue):
            if k < len(sauvegarde):
                t = sauvegarde[k]
                if t["question"] != question:
                    raise ValueError("Corpus modifié depuis le début de cette campagne")
            else:
                t = tour_modele(
                    question,
                    memoire,
                    encodeur,
                    llm,
                    groq,
                    coffre,
                    catalogue,
                    evaluation=True,
                )
                if groq:
                    coffre.ajouter(fil, t, k)
            durees.append(t["ms_total"])
            if t["ms_fournisseur"] is not None:
                appels.append(t["ms_fournisseur"])
            memoire.extend(p for p in t["plans"] if p["action"] == "analyse")
            temoin = rendu([{"question": question, "contexte": ctx}])[0]
            ctx = temoin["contexte"]
        p = t["plans"][0]
        cible = p.get("sujet", p["action"])
        correct = cible == attendu and (periode == "-" or p.get("periode") == periode)
        ancien = categorie(temoin) == attendu and (
            periode == "-" or ctx["periode"] == periode
        )
        resultats.append(
            {
                "question": question,
                "attendu": attendu,
                "obtenu": cible,
                "periode": p.get("periode"),
                "correct": correct,
                "temoin": ancien,
                "source": t["source"],
            }
        )
    return {
        "scenarios": len(resultats),
        "corrects": sum(r["correct"] for r in resultats),
        "temoin": sum(r["temoin"] for r in resultats),
        "tours": len(durees),
        "p50_ms_total": round(statistics.median(durees), 1),
        "p95_ms_total": round(statistics.quantiles(durees, n=20)[18], 1),
        "appels_modele": len(appels),
        "p50_ms_modele": statistics.median(appels) if appels else None,
        "details": resultats,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--modele", required=True)
    parser.add_argument(
        "--web",
        action="store_true",
        help="Ouvrir un service HTTP sur la boucle locale uniquement",
    )
    parser.add_argument("--evaluer", action="store_true")
    parser.add_argument("--llm-local", action="store_true")
    parser.add_argument("--groq", action="store_true")
    parser.add_argument(
        "--fil",
        default="recette",
        help="Identifiant technique sans information personnelle",
    )
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9_-]{1,32}", args.fil) or args.fil.startswith(
        "evaluation-"
    ):
        parser.error("Identifiant de fil invalide")
    try:
        encodeur = Encodeur(args.modele)
    except (OSError, ValueError) as exc:
        if args.evaluer:
            raise
        print("Modèle local indisponible. Secours déterministe.", type(exc).__name__)
        encodeur = None
    os.umask(0o077)
    coffre = None
    if not args.evaluer or args.groq:
        coffre = Coffre(
            Path.home() / ".diabia-recette-ia",
            getpass.getpass("Phrase du coffre local : "),
        )
    if args.evaluer:
        if args.groq:
            configuration(os.environ)
        print(
            json.dumps(
                evaluer(encodeur, args.llm_local, args.groq, coffre),
                ensure_ascii=False,
                indent=2,
            )
        )
        return
    tours = coffre.lire(args.fil)
    memoire = [p for t in tours for p in t["plans"] if p["action"] == "analyse"]
    catalogue = catalogue_revu()

    def envoyer(q):
        source = "encodeur local"
        if encodeur is None:
            ctx = {k: memoire[-1][k] for k in ("sujet", "periode")} if memoire else None
            sortie = rendu([{"question": q, "contexte": ctx}])[0]
            plans = (
                [dict(action="analyse", **sortie["contexte"])]
                if sortie["analyse"]
                else []
            )
            texte, source = sortie["texte"], "secours déterministe"
        else:
            resultat = tour_modele(
                q, memoire, encodeur, args.llm_local, args.groq, coffre, catalogue
            )
            texte, plans, source = (
                resultat["texte"],
                resultat["plans"],
                resultat["source"],
            )
        tour = {"question": q, "plans": plans, "texte": texte, "source": source}
        coffre.ajouter(args.fil, tour, len(tours))
        tours.append(tour)
        memoire.extend(p for p in plans if p["action"] == "analyse")
        return tour

    if args.web:
        series = {s["periode"]: s for s in rendu([
            {"calendrier": periode} for periode in ("jour", "semaine", "mois")
        ])}

        def vue(tour):
            periodes = dict.fromkeys(p["periode"] for p in tour["plans"] if p["action"] == "analyse")
            return {**tour, "graphiques": [series[p] for p in periodes]}

        httpd, url = serveur(lambda: [vue(t) for t in tours], lambda q: vue(envoyer(q)))
        print(
            "Adresse privée du fil (garder le lien sur cet ordinateur) :",
            url,
            flush=True,
        )
        with httpd:
            httpd.serve_forever()
        return
    for t in tours:
        print(t["question"], "\n", t["texte"])
    print("Recette fictive. /fin pour quitter.")
    while True:
        try:
            q = input("> ").strip()
        except EOFError:
            break
        if q == "/fin":
            break
        if not 0 < len(q) <= 600:
            print("Saisir entre 1 et 600 caractères.")
            continue
        tour = envoyer(q)
        print(f"[{tour['source']}] {tour['texte']}")


if __name__ == "__main__":
    main()
