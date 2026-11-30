"use client";

import { useEffect, useState } from "react";
import { GlassPanel, PageHero, PageShell, fieldClassName, primaryButtonClassName } from "../components/PageShell";
import DiscussionLocale from "./Discussion";
import exemples from "../../lib/ia/reponses-demo.json";
import { ROUTES } from "../../lib/routes";

export default function Assistant() {
  const [questionId, setQuestionId] = useState<keyof typeof exemples>("moyenne");
  const [disponible,setDisponible] = useState(false);
  const [verification,setVerification] = useState(true);
  useEffect(()=>{const c=new AbortController();fetch('/api/assistant',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([c.signal,AbortSignal.timeout(10000)])}).then(async r=>{if(r.ok){const d=await r.json();if(!c.signal.aborted)setDisponible(d.disponible===true);}}).catch(()=>{}).finally(()=>{if(!c.signal.aborted)setVerification(false);});return()=>c.abort();},[]);
  const [chargement, setChargement] = useState(false);
  const [reponse, setReponse] = useState("");
  const [erreur, setErreur] = useState("");
  async function envoyer(event: React.FormEvent) {
    event.preventDefault(); setChargement(true); setErreur(""); setReponse("");
    const exempleLocal = "Exemple local · " + exemples[questionId][1];
    if (!disponible) { setReponse(exempleLocal); setChargement(false); return; }
    try {
      const response = await fetch(ROUTES.apiAssistant, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(35000), body: JSON.stringify({ questionId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Réponse indisponible.");
      setReponse(exemples[questionId].includes(data.reponse) ? data.reponse : exempleLocal);
    } catch (error) { setReponse(exempleLocal); setErreur(error instanceof Error ? error.message : "Assistant indisponible."); }
    finally { setChargement(false); }
  }
  return <PageShell width="max-w-3xl">
    <PageHero eyebrow="Démonstration pédagogique" title="Assistant Diabia" description="Explore les tendances d’un calendrier fictif et pose tes questions en français." />
    <DiscussionLocale />
    <GlassPanel>
      <p role="status" className="mb-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{verification ? "Vérification de la configuration…" : disponible ? "Démonstration configurée. Une connexion par compte est nécessaire." : "Groq indisponible. Les trois exemples restent accessibles sur cet appareil."}</p>
      <p className="mb-5 text-sm leading-6 text-slate-600">Groq reçoit uniquement la question fictive sélectionnée. L’analyse de données de santé réelles attend la validation du cadre juridique et de l’hébergement.</p>
      <form onSubmit={envoyer}>
        <label htmlFor="question" className="font-semibold">Exemple à explorer</label>
        <select id="question" value={questionId} disabled={chargement} onChange={e => {setQuestionId(e.target.value as keyof typeof exemples);setReponse("");setErreur("");}} className={`${fieldClassName} mt-2`}>
          <option value="moyenne">Calculer une moyenne sur trois nombres fictifs</option>
          <option value="dispersion">Comprendre leur dispersion</option>
          <option value="limites">Comprendre les limites d’un petit échantillon</option>
        </select>
        <p className="my-4 text-sm text-slate-500">Maximum : 10 demandes sur 24 heures et 2 par minute par compte. Un plafond global peut suspendre les demandes plus tôt.</p>
        <button disabled={verification || chargement} className={primaryButtonClassName}>{chargement ? "Réponse en cours…" : disponible ? "Tester l’exemple" : "Lire l’exemple local"}</button>
      </form>
      {erreur && <p role="alert" className="mt-5 text-rose-800">{erreur}</p>}
      {reponse && <div aria-live="polite" className="mt-5 whitespace-pre-wrap rounded-2xl bg-blue-50 p-5 text-sm leading-7">{reponse}</div>}
    </GlassPanel>
  </PageShell>;
}
