from pathlib import Path

from semantique import SUJETS

ICI = Path(__file__).resolve().parent


def corpus():
    rows = []
    for ligne in (ICI / "scenarios.tsv").read_text().splitlines():
        label, periode, dialogue = ligne.split("\t")
        rows.append((label, periode, dialogue.split(" > ")))
    return rows


def catalogue_revu():
    return tuple(
        dict.fromkeys(
            q for label, _, dialogue in corpus() if label in SUJETS for q in dialogue
        )
    )
