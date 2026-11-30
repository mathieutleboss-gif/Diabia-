export const FORMAT_CHIFFRE = "diabia-aes-gcm-v1";
export const LIMITE_EXPORT = 10 * 1024 * 1024;
const LIMIT = Math.floor((LIMITE_EXPORT - 512) * 3 / 4);
const context = new TextEncoder().encode(FORMAT_CHIFFRE);

function base64(bytes: Uint8Array) {
  const parts: string[] = [];
  for (let start = 0; start < bytes.length; start += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(start, start + 8192)));
  }
  return btoa(parts.join(""));
}

function decode(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > Math.ceil(max / 3) * 4) {
    throw new Error("Sauvegarde chiffrée invalide");
  }
  const bytes = Uint8Array.from(atob(value), char => char.charCodeAt(0));
  if (bytes.length > max) throw new Error("Sauvegarde chiffrée invalide");
  return bytes;
}

async function cle(phrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (phrase.length < 12 || phrase.length > 256) throw new Error("Phrase secrète invalide");
  const materiau = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(phrase), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {name:"PBKDF2", hash:"SHA-256", salt, iterations:600_000},
    materiau, {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"],
  );
}

export async function chiffrerSauvegarde(data: unknown, phrase: string) {
  const texte = new TextEncoder().encode(JSON.stringify(data));
  if (texte.length > LIMIT) throw new Error("Sauvegarde trop volumineuse");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    {name:"AES-GCM", iv, additionalData:context}, await cle(phrase,salt), texte,
  );
  return {format:FORMAT_CHIFFRE,salt:base64(salt),iv:base64(iv),data:base64(new Uint8Array(ciphertext))};
}

export function sauvegardeEstChiffree(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && "format" in value && value.format === FORMAT_CHIFFRE;
}

export async function dechiffrerSauvegarde(value: Record<string,unknown>, phrase: string): Promise<unknown> {
  if (!sauvegardeEstChiffree(value)) throw new Error("Format inconnu");
  const salt = decode(value.salt,16);
  const iv = decode(value.iv,12);
  const data = decode(value.data,LIMIT+16);
  if (salt.length !== 16 || iv.length !== 12 || data.length < 16) throw new Error("Enveloppe invalide");
  const texte = await crypto.subtle.decrypt(
    {name:"AES-GCM", iv, additionalData:context}, await cle(phrase,salt), data,
  );
  return JSON.parse(new TextDecoder().decode(texte));
}
