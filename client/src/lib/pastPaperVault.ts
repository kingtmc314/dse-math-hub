import config from "@/data/pastPaperVault.json";

export type PaperKind =
  | "paper1"
  | "paper2"
  | "paper"
  | "marking"
  | "performance"
  | "topic"
  | "topicindex"
  | "exemplar"
  | "briefing"
  | "statistics";
export type PaperStatus =
  | "saved"
  | "external"
  | "restricted"
  | "article"
  | "unavailable";
export interface PaperDocument {
  id: string;
  subject: "compulsory" | "m2";
  language: "zh" | "en";
  sourceLanguage?: "zh" | "en" | "shared";
  year: string;
  kind: PaperKind;
  label: string;
  topic?: string;
  url: string;
  source: string;
  status: PaperStatus;
  note?: string;
  authorProduced?: boolean;
  provenance?: string;
  provenanceEn?: string;
  documentVariant?: string;
  generatedReport?: boolean;
  edition?: string;
  localSaved?: boolean;
  alternativeSavedId?: string;
  alternativeNote?: string;
  fallbackSavedId?: string;
  fallbackNote?: string;
  extractedM2?: boolean;
  originalDownload?: boolean;
  retentionNotice?: string;
  sourceName?: string;
  filename?: string;
  bytes?: number;
  encryptedUrl?: string;
  iv?: string;
  sha256?: string;
}
export interface PaperCatalog {
  collectedAt: string;
  documents: PaperDocument[];
}

function bytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
}
async function getCiphertext(url: string, signal?: AbortSignal) {
  // An absolute encrypted asset host also works when this app is built for GitHub Pages.
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("asset-unavailable");
  return response.arrayBuffer();
}
export async function unlockVault(
  password: string,
  signal?: AbortSignal
): Promise<{ key: CryptoKey; catalog: PaperCatalog }> {
  if (!globalThis.crypto?.subtle) throw new Error("secure-context-required");
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: bytes(config.salt),
      iterations: config.iterations,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const encrypted = await getCiphertext(config.catalogUrl, signal);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(config.catalogIv) },
      key,
      encrypted
    );
  } catch {
    throw new Error("wrong-password");
  }
  const catalog = JSON.parse(new TextDecoder().decode(plain)) as PaperCatalog;
  if (!Array.isArray(catalog.documents)) throw new Error("invalid-catalog");
  return { key, catalog };
}
export async function decryptDocument(
  doc: PaperDocument,
  key: CryptoKey,
  signal?: AbortSignal
): Promise<Blob> {
  if (!doc.encryptedUrl || !doc.iv) throw new Error("asset-unavailable");
  const encrypted = await getCiphertext(doc.encryptedUrl, signal);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes(doc.iv) },
    key,
    encrypted
  );
  // Only authenticated PDF bytes are opened. No raw HTML or source scripts execute.
  const header = new TextDecoder().decode(plain.slice(0, 4));
  if (header !== "%PDF") throw new Error("not-pdf");
  return new Blob([plain], { type: "application/pdf" });
}
