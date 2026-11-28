"use client";

import {useEffect, useRef, useState} from "react";
import {CoffreLocal} from "../../lib/coffreLocal";
import {lireSourceCoffre} from "../../lib/storage";
import {chiffrerSauvegarde, dechiffrerSauvegarde, sauvegardeEstChiffree} from "../../lib/sauvegardeChiffree";
import {useSessionDiabia} from "./SessionProvider";

export default function CoffreRecette() {
  const {user,provider,syncAvailable}=useSessionDiabia();
  if (process.env.NEXT_PUBLIC_DIABIA_COFFRE_RECETTE !== "1" || !user || syncAvailable) return null;
  const account=provider==="diabia"?`diabia:${user.id}`:user.id;
  return <Coffre key={account} account={account}/>;
}

function Coffre({account}:{account:string}) {
  const [vault]=useState(()=>new CoffreLocal(account));
  const operation=useRef<AbortController>(null);
  const [phrase,setPhrase]=useState("");
  const [file,setFile]=useState<File>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [unlocked,setUnlocked]=useState(false);

  useEffect(()=>{
    function lock(){operation.current?.abort();vault.verrouiller();setUnlocked(false);setPhrase("");}
    function hidden(){if(document.hidden)lock();}
    document.addEventListener("visibilitychange",hidden);
    window.addEventListener("pagehide",lock);
    window.addEventListener("diabia:session-invalidated",lock);
    return ()=>{
      operation.current?.abort();
      vault.verrouiller();
      document.removeEventListener("visibilitychange",hidden);
      window.removeEventListener("pagehide",lock);
      window.removeEventListener("diabia:session-invalidated",lock);
    };
  },[vault]);

  async function run(action:"export"|"migrate"|"unlock"){
    if(operation.current) return;
    const task=new AbortController();
    operation.current=task;
    setBusy(true);
    setPhrase("");
    try {
      if(action==="unlock"){
        await vault.deverrouiller(phrase);
        setUnlocked(true);
        setMessage("Copie IndexedDB déchiffrée et authentifiée.");
      } else if(action==="export"){
        const backup=await chiffrerSauvegarde(lireSourceCoffre(account),phrase);
        task.signal.throwIfAborted();
        const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:"application/json"}));
        const link=document.createElement("a");
        link.href=url;
        link.download="diabia-coffre-reprise.json";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        setMessage("Sélectionne le fichier téléchargé pour vérifier la copie avant migration.");
      } else {
        if(!file || file.size>10*1024*1024) throw new Error();
        const backup:unknown=JSON.parse(await file.text());
        if(!sauvegardeEstChiffree(backup)) throw new Error();
        const source=await dechiffrerSauvegarde(backup,phrase);
        if(typeof source!=="string") throw new Error();
        await vault.migrer(phrase,()=>lireSourceCoffre(account),source,task.signal);
        setMessage("Copie chiffrée préparée. Le suivi continue dans le stockage historique.");
      }
    } catch {
      setMessage("Opération impossible. Vérifie la phrase, le fichier et l’état de la copie.");
    } finally {
      operation.current=null;
      setBusy(false);
    }
  }

  return <section className="mt-6 space-y-3">
    <h2>Coffre chiffré de recette</h2>
    <label>Phrase du coffre <input type="password" autoComplete="off" minLength={12} maxLength={256}
      value={phrase} onChange={event=>setPhrase(event.target.value)}/></label>
    <label>Copie de récupération <input type="file" accept=".json" onChange={event=>setFile(event.target.files?.[0])}/></label>
    <div className="flex flex-wrap gap-3">
      <button disabled={busy||phrase.length<12} onClick={()=>void run("export")}>Télécharger la copie chiffrée</button>
      <button disabled={busy||phrase.length<12||!file} onClick={()=>void run("migrate")}>Préparer la copie IndexedDB</button>
      <button disabled={busy||phrase.length<12} onClick={()=>void run("unlock")}>Déverrouiller le coffre</button>
      <button disabled={!unlocked&&!busy} onClick={()=>{operation.current?.abort();vault.verrouiller();setUnlocked(false);setPhrase("");}}>Verrouiller le coffre</button>
    </div>
    <p role="status">{message}</p>
  </section>;
}
