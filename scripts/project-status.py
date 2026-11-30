"""Regenerate the tracked project report from reviewed mission records."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
records = sorted((root / "missions").glob("*.md"), reverse=True)
sections = ("Développé", "Testé", "Déployé", "Opérationnel", "Problèmes connus", "Prochaines étapes")
parts = ["# Avancement de DiabIA", "Journal des missions, de la plus récente à la plus ancienne."]
for record in records:
    body = record.read_text().strip()
    for section in sections:
        marker = "### " + section + "\n"
        if marker not in body or not body.split(marker, 1)[1].split("\n#", 1)[0].strip():
            sys.exit(f"{record.name} — rubrique manquante ou vide : {section}")
    parts.append(body)
output = "\n\n".join(parts) + "\n"
report = root / "PROJECT_STATUS.md"
if "--check" in sys.argv:
    if not report.exists() or report.read_text() != output:
        sys.exit("Régénérer PROJECT_STATUS.md avec python3 scripts/project-status.py")
else:
    report.write_text(output)
