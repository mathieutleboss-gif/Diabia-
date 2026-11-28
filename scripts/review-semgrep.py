"""Compare les résultats Semgrep au registre des constats examinés."""
import hashlib
import json
from collections import Counter
from pathlib import Path
import sys
import re

def identity(result):
    extra = result["extra"]
    digest = result.get("digest")
    if digest is None:
        lines = Path(result["path"]).read_text().splitlines(keepends=True)
        start, end = result["start"], result["end"]
        offset = sum(map(len, lines[:start["line"]-1])) + start["col"]-1
        stop = sum(map(len, lines[:end["line"]-1])) + end["col"]-1
        digest = hashlib.sha256("".join(lines)[offset:stop].encode()).hexdigest()
    rule = re.sub(r"^.*?(?=(?:javascript|typescript|python|bash|yaml|generic|html|json)\.)", "", result["check_id"])
    return rule, result["path"], extra["message"], digest

scan = json.loads(Path(sys.argv[1]).read_text())
review = json.loads(Path(sys.argv[2]).read_text())
if scan["errors"]:
    raise SystemExit("Semgrep a rencontré des erreurs d’analyse")
known = Counter(identity(result) for result in review)
observed = Counter(identity(result) for result in scan["results"])
unexpected = observed - known
for (rule, path, message, digest), count in sorted(unexpected.items()):
    print(f"{count} × {rule} {path} {digest[:12]}: {message}")
print(f"{len(scan['paths']['scanned'])} fichiers, {sum(observed.values())} constats, {sum(unexpected.values())} nouveaux")
if unexpected:
    raise SystemExit(1)
