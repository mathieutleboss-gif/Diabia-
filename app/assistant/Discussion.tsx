"use client";

import { useState } from "react";
import { GlassPanel, fieldClassName, primaryButtonClassName } from "../components/PageShell";
import { initial, repondre, statistiques } from "../../lib/ia/conversation";

type Tour = { question: string; resultat: ReturnType<typeof repondre> };
type Discussion = { id: number; tours: Tour[] };

export default function DiscussionLocale() {
  const [discussions, changer] = useState<Discussion[]>([{ id: 1, tours: [] }]);
  const [id, selectionner] = useState(1);
  const [question, saisir] = useState("");
  const [detail, expliquer] = useState(false);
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
    if (!q.trim()) return;
    const resultat = repondre(q, dernier?.contexte ?? initial, detail);
    changer(discussions.map(d => d.id === id ? { ...d, tours: [...d.tours, { question: q.trim(), resultat }] } : d));
    saisir("");
  }
  function exporter() {
    const texte = active.tours.filter(t => t.resultat.analyse).map(t => t.resultat.texte).join("\n\n");
    const url = URL.createObjectURL(new Blob(["DiabIA — synthèse fictive\n\n", texte], {type:"text/plain;charset=utf-8"}));
    const lien = document.createElement("a"); lien.href = url; lien.download = "diabia-synthese-fictive.txt"; lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <GlassPanel>
    <h2 className="text-xl font-semibold">Discussion sur le calendrier fictif</h2>
    <p className="my-3 text-sm">Tes questions restent en mémoire sur cet appareil jusqu’à la fermeture de la page. Utilise uniquement des exemples fictifs.</p>
    <label>Conversations<select className={fieldClassName} value={id} onChange={e => ouvrir(Number(e.target.value))}>
      {discussions.map(d => <option key={d.id} value={d.id}>{d.id} · {d.tours[0]?.question.slice(0, 45) || "Nouvelle discussion"}</option>)}
    </select></label>
    <div className="my-3 flex flex-wrap gap-4"><button onClick={nouveau}>Nouvelle conversation</button><button onClick={supprimer}>Supprimer cette conversation</button></div>
    <div role="log" className="space-y-3">{active.tours.map((tour, index) => <article key={index} className="rounded-xl bg-blue-50 p-4">
      <h3 className="font-semibold break-words">{tour.question}</h3><p className="mt-2 whitespace-pre-line">{tour.resultat.texte}</p>
    </article>)}</div>
    {dernier?.analyse && <details className="my-3"><summary>Graphique des mesures fictives (mg/dL)</summary>
      <ol>{statistiques(dernier.contexte.periode).serie.map((m,i) => <li key={i} className="flex flex-wrap items-center gap-2">
        <span>{m.date}</span><meter min={0} max={200} value={m.glycemie} aria-label={`Glycémie fictive du ${m.date}`}/><span>{m.glycemie} mg/dL</span>
      </li>)}</ol></details>}
    <form className="my-4 space-y-3" onSubmit={e => { e.preventDefault(); envoyer(question); }}>
      <label>Ta question<textarea className={fieldClassName} maxLength={600} value={question} onChange={e => saisir(e.target.value)}/></label>
      <label className="block"><input type="checkbox" checked={detail} onChange={e => expliquer(e.target.checked)}/> Expliquer le calcul</label>
      <button className={primaryButtonClassName} disabled={!question.trim()}>Envoyer</button>
    </form>
    <div className="flex flex-wrap gap-2">{(dernier?.analyse ? ["Et le mois ?", "Compare avec la période précédente", "Et avec une activité ?"] : ["Quelle tendance cette semaine ?", "Et les repas ?", "Compare les deux mois"]).map(q =>
      <button key={q} className="rounded-lg border p-2 text-sm" onClick={() => envoyer(q)}>{q}</button>)}</div>
    {active.tours.some(t => t.resultat.analyse) && <button className="mt-4 underline" onClick={exporter}>Exporter la synthèse fictive</button>}
  </GlassPanel>;
}
