#!/usr/bin/env node
/** Encrypt PDF resources and their catalogue. Password is supplied at runtime only. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
const root = "/home/ubuntu/dse-math-hub";
const work = "/home/ubuntu/dse-past-papers";
const statePath = path.join(work, "vault-build-state.json");
const encryptedDir = path.join(work, "encrypted");
const host = "https://dsemathhub-dqf2ngr5.manus.space";
const password = process.env.PAST_PAPER_PASSWORD;
if (!password)
  throw new Error("Supply PAST_PAPER_PASSWORD at runtime; never commit it.");
const iterations = 600000;
fs.mkdirSync(encryptedDir, { recursive: true });
let state = fs.existsSync(statePath)
  ? JSON.parse(fs.readFileSync(statePath, "utf8"))
  : { salt: crypto.randomBytes(32).toString("base64"), files: {} };
const key = crypto.pbkdf2Sync(
  password,
  Buffer.from(state.salt, "base64"),
  iterations,
  32,
  "sha256"
);
function encrypt(raw) {
  const iv = crypto.randomBytes(12),
    cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(raw),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return { encrypted, iv: iv.toString("base64") };
}
if (state.keyCheck) {
  const raw = Buffer.from(state.keyCheck.body, "base64");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(state.keyCheck.iv, "base64")
  );
  decipher.setAuthTag(raw.subarray(-16));
  try {
    decipher.update(raw.subarray(0, -16));
    decipher.final();
  } catch {
    throw new Error(
      "Password differs from existing vault. Use a fresh state for key rotation."
    );
  }
} else {
  const check = encrypt(Buffer.from("DSE-vault-build-check"));
  state.keyCheck = { body: check.encrypted.toString("base64"), iv: check.iv };
}
const catalogue = JSON.parse(
  fs.readFileSync(path.join(work, "library-manifest.json"), "utf8")
);
const pending = [];
for (const doc of catalogue.documents) {
  if (doc.status !== "saved") continue;
  const sha =
    doc.sha256 ||
    crypto.createHash("sha256").update(fs.readFileSync(doc.path)).digest("hex");
  if (state.files[sha]?.url) continue;
  if (pending.includes(sha)) continue;
  if (state.files[sha]?.local && fs.existsSync(state.files[sha].local)) {
    pending.push(sha);
    continue;
  }
  const { encrypted, iv } = encrypt(fs.readFileSync(doc.path));
  const target = path.join(encryptedDir, `${sha.slice(0, 24)}.bin`);
  fs.writeFileSync(target, encrypted);
  state.files[sha] = { iv, local: target };
  pending.push(sha);
}
function upload(targets) {
  const output = execFileSync("manus-upload-file", ["--webdev", ...targets], {
    cwd: root,
    encoding: "utf8",
    timeout: 600000,
    maxBuffer: 8 * 1024 * 1024,
  });
  const paths = Array.from(
    output.matchAll(/Storage Path:\s*(\/manus-storage\/\S+)/g),
    m => m[1]
  );
  if (paths.length !== targets.length)
    throw new Error(
      `Upload returned ${paths.length} of ${targets.length} asset paths`
    );
  return paths.map(p => host + p);
}
for (let i = 0; i < pending.length; i += 8) {
  const hashes = pending.slice(i, i + 8);
  const urls = upload(hashes.map(sha => state.files[sha].local));
  hashes.forEach((sha, j) => (state.files[sha].url = urls[j]));
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
  console.log(
    `Encrypted and uploaded ${Math.min(i + 8, pending.length)} / ${pending.length} new PDFs`
  );
}
for (const doc of catalogue.documents) {
  if (doc.status === "saved") {
    const asset = state.files[doc.sha256];
    if (!asset?.url) throw new Error("Missing uploaded encrypted file");
    doc.encryptedUrl = asset.url;
    doc.iv = asset.iv;
  }
  delete doc.path;
  delete doc.metadata;
  delete doc.driveId;
  delete doc.section;
  delete doc.originalFileUrl;
  delete doc.evidencePath;
  delete doc.privateCopyPath;
}
// The portable allowlisted catalogue, not private acquisition rows, is served.
const portable = JSON.parse(
  fs.readFileSync(
    path.join(work, "deliverables/DSE-Maths-library-manifest.json"),
    "utf8"
  )
);
const encryptedAssets = new Map(catalogue.documents.map(doc => [doc.id, doc]));
if (portable.documents.length !== catalogue.documents.length)
  throw new Error("Regenerate portable manifest before building the vault.");
for (const doc of portable.documents) {
  const internal = encryptedAssets.get(doc.id);
  if (
    !internal ||
    internal.status !== doc.status ||
    internal.sha256 !== doc.sha256
  )
    throw new Error("Portable manifest is stale; regenerate it first.");
  if (doc.status === "saved") {
    doc.encryptedUrl = internal.encryptedUrl;
    doc.iv = internal.iv;
  }
}
const { encrypted, iv } = encrypt(Buffer.from(JSON.stringify(portable)));
const target = path.join(encryptedDir, `catalogue-${Date.now()}.bin`);
fs.writeFileSync(target, encrypted);
const [catalogUrl] = upload([target]);
fs.writeFileSync(
  path.join(root, "client/src/data/pastPaperVault.json"),
  JSON.stringify(
    { salt: state.salt, iterations, catalogUrl, catalogIv: iv },
    null,
    2
  ) + "\n"
);
fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
key.fill(0);
const activeFiles = new Set(
  catalogue.documents
    .filter(doc => doc.status === "saved")
    .map(doc => doc.sha256)
);
console.log(
  `Vault ready: ${catalogue.documents.length} catalogue entries; ${activeFiles.size} active encrypted PDFs. No password or key written.`
);
