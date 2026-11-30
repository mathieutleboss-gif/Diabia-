import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import {CoffreLocal} from "../lib/coffreLocal";

const phrase="phrase fictive de recette";
const source='{"mesures":"[]","champ-fictif":"conservé"}';

test("le coffre persiste, authentifie la phrase et sépare les comptes",async()=>{
 const vault=new CoffreLocal("A");
 await vault.migrer(phrase,()=>source,source);
 await assert.rejects(()=>vault.deverrouiller("phrase fausse de recette"));
 await assert.rejects(()=>new CoffreLocal("B").deverrouiller(phrase));
 assert.equal(await new CoffreLocal("A").deverrouiller(phrase),source);
 await assert.rejects(()=>vault.enregistrer(source),/verrouillé/);
});

test("une interruption ou une source modifiée laisse le coffre inactif",async()=>{
 const vault=new CoffreLocal("interruption");
 const pending=vault.migrer(phrase,()=>source,source);
 vault.verrouiller();
 await assert.rejects(pending,/annulée/);
 await assert.rejects(()=>vault.deverrouiller(phrase),/indisponible/);
 let reads=0;
 await assert.rejects(()=>vault.migrer(phrase,()=>++reads===1?source:"modifié",source),/annulée/);
 await assert.rejects(()=>vault.migrer(phrase,()=>source,"copie divergente"),/correspond/);
 await assert.rejects(()=>vault.deverrouiller(phrase),/indisponible/);
});

test("deux onglets ne peuvent ni activer deux copies ni écraser une révision récente",async()=>{
 const first=new CoffreLocal("onglets");
 const second=new CoffreLocal("onglets");
 const migrations=await Promise.allSettled([first.migrer(phrase,()=>source,source),second.migrer(phrase,()=>source,source)]);
 assert.equal(migrations.filter(r=>r.status==="fulfilled").length,1);
 await Promise.all([first.deverrouiller(phrase),second.deverrouiller(phrase)]);
 await first.enregistrer("nouvelle révision");
 await assert.rejects(()=>second.enregistrer("révision obsolète"),/autre onglet/);
 assert.equal(await second.deverrouiller(phrase),"nouvelle révision");
 const unlocking=second.deverrouiller(phrase);
 second.verrouiller();
 await assert.rejects(unlocking,/verrouillé/);
});

test("une écriture IndexedDB interrompue ne publie pas de copie canonique",async(t)=>{
 const vault=new CoffreLocal("quota");
 const original=IDBObjectStore.prototype.put;
 t.mock.method(IDBObjectStore.prototype,"put",function(this: IDBObjectStore,value:unknown,key?:IDBValidKey){
  const request=original.call(this,value,key);
  if(key==="quota") request.addEventListener("success",()=>this.transaction.abort());
  return request;
 });
 await assert.rejects(()=>vault.migrer(phrase,()=>source,source),/interrompue/);
 await assert.rejects(()=>vault.deverrouiller(phrase),/indisponible/);
});
