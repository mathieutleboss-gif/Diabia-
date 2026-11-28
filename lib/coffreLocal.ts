// Coffre expérimental. Le stockage historique reste la source du suivi.
const encode = new TextEncoder();
const decode = new TextDecoder("utf-8", {fatal:true});
const store = "coffres";
const iterations = 600_000;
type Coffre = {
  version: 1;
  revision: number;
  salt: Uint8Array<ArrayBuffer>;
  wrapIv: Uint8Array<ArrayBuffer>;
  wrapped: ArrayBuffer;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
};
const aad = (account: string, type: string, revision: number) =>
  encode.encode(JSON.stringify(["diabia-coffre", 1, account, type, revision]));

async function ouvrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("diabia-coffres", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function transaction(account: string, next?: Coffre, expected?: number, guard?: () => boolean): Promise<Coffre | undefined> {
  const db = await ouvrirBase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, next ? "readwrite" : "readonly", {durability:"strict"});
      const records = tx.objectStore(store);
      const read = records.get(account);
      let current: Coffre | undefined;
      let conflict = false;
      read.onsuccess = () => {
        current = read.result;
        if (!next) return;
        if ((current?.revision ?? 0) !== expected || guard && !guard()) {
          conflict = true;
          tx.abort();
          return;
        }
        records.put(next, account);
      };
      tx.oncomplete = () => resolve(current);
      tx.onabort = () => reject(conflict ? new Error("Le coffre a changé dans un autre onglet.") : tx.error ?? new Error("Transaction interrompue."));
    });
  } finally {
    db.close();
  }
}

async function supprimerPreparation(id: string) {
  const db = await ouvrirBase();
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx = db.transaction(store,"readwrite");
      tx.objectStore(store).delete(id);
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error ?? new Error("Nettoyage interrompu."));
    });
  } finally {
    db.close();
  }
}

async function deriver(phrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (phrase.length < 12 || phrase.length > 256) throw new Error("Phrase secrète invalide.");
  const key = await crypto.subtle.importKey("raw", encode.encode(phrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations,salt},key,
    {name:"AES-GCM",length:256},false,["wrapKey","unwrapKey"]);
}

export class CoffreLocal {
  #key?: CryptoKey;
  #record?: Coffre;
  #generation = 0;

  constructor(private readonly account: string) {
    if (!account || account.startsWith("[")) throw new Error("Compte requis.");
  }

  verrouiller() {
    this.#generation++;
    this.#key = undefined;
    this.#record = undefined;
  }

  async migrer(phrase: string, lireSource: () => string, copieVerifiee: string, signal?: AbortSignal) {
    this.verrouiller();
    const generation = this.#generation;
    const original = lireSource();
    if (original !== copieVerifiee) throw new Error("La copie de récupération ne correspond pas à la source.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const wrapIv = crypto.getRandomValues(new Uint8Array(12));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrapping = await deriver(phrase,salt);
    const temporary = await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
    const wrapped = await crypto.subtle.wrapKey("raw",temporary,wrapping,
      {name:"AES-GCM",iv:wrapIv,additionalData:aad(this.account,"clé",0)});
    const key = await this.#ouvrirCle(wrapping,wrapIv,wrapped);
    const data = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(this.account,"snapshot",1)},key,encode.encode(original));
    const record: Coffre = {version:1,revision:1,salt,wrapIv,wrapped,iv,data};
    if (await this.#lire(key,record) !== original || lireSource() !== original || generation !== this.#generation) {
      throw new Error("Migration annulée. La source a changé ou le coffre a été verrouillé.");
    }
    const staging = JSON.stringify(["préparation", this.account, crypto.randomUUID()]);
    await transaction(staging,record,0);
    try {
      const saved = await transaction(staging);
      if (!saved || await this.#lire(key,saved) !== original) throw new Error("Copie persistée invalide.");
      await transaction(this.account,saved,0,()=>{
        try {
          return !signal?.aborted && generation === this.#generation && lireSource() === original;
        } catch {
          return false;
        }
      });
    } finally {
      await supprimerPreparation(staging);
    }
  }

  async deverrouiller(phrase: string) {
    this.verrouiller();
    const generation = this.#generation;
    const record = await transaction(this.account);
    if (!record || record.version !== 1) throw new Error("Coffre indisponible.");
    const key = await this.#ouvrirCle(await deriver(phrase,record.salt),record.wrapIv,record.wrapped);
    const snapshot = await this.#lire(key,record);
    if (generation !== this.#generation) throw new Error("Coffre verrouillé.");
    this.#record = record;
    this.#key = key;
    return snapshot;
  }

  async enregistrer(snapshot: string) {
    const key = this.#key;
    const record = this.#record;
    const generation = this.#generation;
    if (!key || !record) throw new Error("Coffre verrouillé.");
    const revision = record.revision + 1;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(this.account,"snapshot",revision)},key,encode.encode(snapshot));
    if (generation !== this.#generation) throw new Error("Coffre verrouillé.");
    const next = {...record,revision,iv,data};
    await transaction(this.account,next,record.revision,()=>generation===this.#generation);
    if (generation === this.#generation) this.#record = next;
  }

  #ouvrirCle(key: CryptoKey, iv: Uint8Array<ArrayBuffer>, wrapped: ArrayBuffer) {
    return crypto.subtle.unwrapKey("raw",wrapped,key,
      {name:"AES-GCM",iv,additionalData:aad(this.account,"clé",0)}, {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }

  async #lire(key: CryptoKey, record: Coffre) {
    return decode.decode(await crypto.subtle.decrypt(
      {name:"AES-GCM",iv:record.iv,additionalData:aad(this.account,"snapshot",record.revision)},key,record.data));
  }
}
