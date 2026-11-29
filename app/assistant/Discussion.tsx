"use client";

import { useState } from "react";
import { GlassPanel, fieldClassName, primaryButtonClassName } from "../components/PageShell";
import { exporterMesures, initial, repondre, statistiques } from "../../lib/ia/conversation";

import { chiffrerSauvegarde, dechiffrerSauvegarde, sauvegardeEstChiffree, LIMITE_EXPORT } from "../../lib/sauvegardeChiffree";

type Tour = { question: string; detail?: boolean; resultat: ReturnType<typeof repondre> };
type Discussion = { id: number; tours: Tour[] };

export default function DiscussionLocale() {
  const [discussions, changer] = useState<Discussion[]>([{ id: 1, tours: [] }]);
  const [id, selectionner] = useState(1);
  const [question, saisir] = useState("");
  const [detail, expliquer] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [statut, setStatut] = useState("");
  const active = discussions.find(d => d.id === id)!;
  const dernier = active.tours.at(-1)?.resultat;
  function ouvrir(id: number) { selectionner(id); saisir(""); }
  function nouveau() {
    const id = Math.max(...discussions.map(d => d.id)) + 1;
    changer([...discussions, { id, tours: [] }]); ouvrir(id);
  }
  function supprimer() {
    const autres = discussions.filter(d => d.id !== id);
    changer(autres.length ? autres : [{ id: 1, tours: [] }]); ouvrir(autres[0]?.id ?? 1);
  }
  function envoyer(q: string) {
    if (!q.trim() || active.tours.length >= 2000) return;
    const premier = active.tours.find(t => t.resultat.analyse)?.resultat.contexte;
    const resultat = repondre(q, dernier?.contexte ?? initial, detail, premier);
    changer(discussions.map(d => d.id === id ? { ...d, tours: [...d.tours, { question: q.trim(), detail, resultat }] } : d));
    saisir("");
  }
  async function archive(fichier?: File) {
    setOccupe(true); setStatut("");
    try {
      if (fichier) {
        if (fichier.size > LIMITE_EXPORT) throw new Error();
        const enveloppe = JSON.parse(await fichier.text());
        if (!sauvegardeEstChiffree(enveloppe)) throw new Error();
        const donnees = await dechiffrerSauvegarde(enveloppe, phrase);
        if (!donnees || typeof donnees !== "object" || !("discussionV1" in donnees) ||
          !Array.isArray(donnees.discussionV1) || donnees.discussionV1.length > 2000) throw new Error();
        let contexte = initial;
        let premier: typeof initial | undefined;
        const tours = donnees.discussionV1.map((tour: unknown) => {
          if (!tour || typeof tour !== "object" || !("question" in tour) || typeof tour.question !== "string" ||
            tour.question.length > 600 || !("detail" in tour) || typeof tour.detail !== "boolean") throw new Error();
          const resultat = repondre(tour.question, contexte, tour.detail, premier);
          if (resultat.analyse) premier ??= resultat.contexte;
          contexte = resultat.contexte;
          return {question: tour.question, detail: tour.detail, resultat};
        });
        const prochain = Math.max(...discussions.map(d => d.id)) + 1;
        changer([...discussions, {id: prochain, tours}]); ouvrir(prochain);
        setStatut("Conversation restaurée.");
      } else {
        const discussionV1 = active.tours.map(t => ({question: t.question, detail: !!t.detail}));
        const enveloppe = await chiffrerSauvegarde({discussionV1}, phrase);
        telecharger(JSON.stringify(enveloppe), "conversation.diabia.json", "application/json");
        setStatut("Copie chiffrée prête.");
      }
      setPhrase("");
    } catch { setStatut("Échec de la copie ou de la restauration. Vérifie le fichier et la phrase secrète."); }
    finally { setOccupe(false); }
  }
  function telecharger(contenu: string, nom: string, type: string) {
    const url = URL.createObjectURL(new Blob([contenu], {type}));
    const lien = document.createElement("a"); lien.href = url; lien.download = nom; lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exporter() {
    const texte = active.tours.filter(t => t.resultat.analyse).map(t => t.resultat.texte).join("\n\n");
    telecharger("DiabIA — synthèse fictive\n\n" + texte, "diabia-synthese-fictive.txt", "text/plain;charset=utf-8");
  }
  return <GlassPanel>
    <h2 className="text-xl font-semibold">Discussion sur le calendrier fictif</h2>
    <p className="my-3 text-sm">Tes questions restent en mémoire sur cet appareil jusqu’à la fermeture de la page. Utilise uniquement des exemples fictifs.</p>
    <fieldset disabled={occupe}>
    <label htmlFor="conversations">Conversations</label><select id="conversations" className={fieldClassName} value={id} onChange={e => ouvrir(Number(e.target.value))}>
      {discussions.map(d => <option key={d.id} value={d.id}>{d.id} · {d.tours[0]?.question.slice(0, 45) || "Nouvelle discussion"}</option>)}
    </select>
    <div className="my-3 flex flex-wrap gap-4"><button onClick={nouveau}>Nouvelle conversation</button><button onClick={supprimer}>Supprimer cette conversation</button></div>
    <div role="log" className="space-y-3">{active.tours.map((tour, index) => <article key={index} className="rounded-xl bg-blue-50 p-4">
      <h3 className="font-semibold break-words">{tour.question}</h3><p className="mt-2 whitespace-pre-line">{tour.resultat.texte}</p>
    {tour.resultat.analyse && <details className="my-3"><summary>Graphique des mesures fictives (mg/dL)</summary>
      <ol>{statistiques(tour.resultat.contexte.periode).serie.map((m,i) => <li key={i} className="flex flex-wrap items-center gap-2">
        <span>{m.date}</span><meter min={0} max={200} value={m.glycemie} aria-label={`Glycémie fictive du ${m.date}`}/><span>{m.glycemie} mg/dL</span>
      </li>)}</ol><button type="button" className="underline" onClick={() => telecharger(exporterMesures(tour.resultat.contexte.periode), "diabia-mesures-fictives.csv", "text/csv;charset=utf-8")}>Exporter les mesures du graphique (CSV)</button></details>}
    </article>)}</div>

    <form className="my-4 space-y-3" onSubmit={e => { e.preventDefault(); envoyer(question); }}>
      <label>Ta question<textarea className={fieldClassName} maxLength={600} value={question} onChange={e => saisir(e.target.value)}/></label>
      <label className="block"><input type="checkbox" checked={detail} onChange={e => expliquer(e.target.checked)}/> Expliquer le calcul</label>
      <button className={primaryButtonClassName} disabled={!question.trim() || active.tours.length >= 2000}>Envoyer</button>
    </form>
    <div className="flex flex-wrap gap-2">{(dernier?.analyse ? ["Et le mois ?", "Compare avec la période précédente", "Et avec une activité ?"] : ["Quelle tendance cette semaine ?", "Et les repas ?", "Compare les deux mois"]).map(q =>
      <button key={q} className="rounded-lg border p-2 text-sm" onClick={() => envoyer(q)}>{q}</button>)}</div>
    {active.tours.some(t => t.resultat.analyse) && <button className="mt-4 underline" onClick={exporter}>Exporter la synthèse fictive</button>}
    {active.tours.length >= 2000 && <p>Conversation complète. Ouvre une nouvelle conversation pour continuer.</p>}
    <details className="my-4"><summary>Sauvegarder ou retrouver une conversation</summary>
      <p>Choisis une phrase de 12 caractères minimum. La copie chiffrée contient les questions de cette conversation.</p>
      <label>Phrase de la conversation<input type="password" autoComplete="off" className={fieldClassName} value={phrase} maxLength={256} onChange={e => setPhrase(e.target.value)}/></label>
      <button disabled={phrase.length < 12 || !active.tours.length} onClick={() => void archive()}>Télécharger la conversation chiffrée</button>
      <label className="block">Restaurer une conversation chiffrée<input type="file" accept=".json" disabled={phrase.length < 12} onChange={e => {
        const f = e.target.files?.[0]; e.target.value = ""; if (f) void archive(f);
      }}/></label>
      <p role="status">{occupe ? "Traitement local en cours…" : statut}</p>
    </details>
    </fieldset>
  </GlassPanel>;
}
