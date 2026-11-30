import { test } from "node:test";
import assert from "node:assert/strict";
import { chiffrerSauvegarde, dechiffrerSauvegarde } from "../lib/sauvegardeChiffree";

test("export chiffré portable, phrase erronée et fichier altéré", async () => {
  const data = {version:3, mesures:[], journal:[], profil:{prenom:"Fictif"}};
  const phrase = "phrase exclusivement fictive";
  const first = await chiffrerSauvegarde(data,phrase);
  const second = await chiffrerSauvegarde(data,phrase);
  assert.notEqual(first.salt,second.salt);
  assert.notEqual(first.iv,second.iv);
  assert.ok(!JSON.stringify(first).includes("Fictif"));
  assert.deepEqual(await dechiffrerSauvegarde(first,phrase),data);
  await assert.rejects(() => dechiffrerSauvegarde(first,"autre phrase fictive"));
  const altered = (first.data[0] === "A" ? "B" : "A") + first.data.slice(1);
  await assert.rejects(() => dechiffrerSauvegarde({...first,data:altered},phrase));
});
