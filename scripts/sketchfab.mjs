#!/usr/bin/env node
/**
 * Search and download Sketchfab models into public/models/ (run on your own machine).
 *
 *   node scripts/sketchfab.mjs search "honda cbr600rr"
 *   node scripts/sketchfab.mjs download <uid>
 *
 * The API token is read from $SKETCHFAB_API_TOKEN, or on macOS from the Keychain
 * item "sketchfab-api-key" (security add-generic-password -a "$USER" -s sketchfab-api-key -w).
 * It is never written to disk or printed. Downloads use the .glb archive only
 * (no zip unpacking). The model's licence and author are recorded in
 * public/models/SOURCE.md and models.json so the credit stays with the file.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODELS = join(ROOT, "public", "models");
const API = "https://api.sketchfab.com/v3";

function token() {
  if (process.env.SKETCHFAB_API_TOKEN) return process.env.SKETCHFAB_API_TOKEN.trim();
  if (process.platform === "darwin") {
    try {
      return execFileSync("security", ["find-generic-password", "-s", "sketchfab-api-key", "-w"], { encoding: "utf8" }).trim();
    } catch {}
  }
  console.error("No Sketchfab token: set SKETCHFAB_API_TOKEN or add the Keychain item 'sketchfab-api-key'.");
  process.exit(1);
}

async function api(path, auth = false) {
  const r = await fetch(`${API}${path}`, { headers: auth ? { Authorization: `Token ${token()}` } : {} });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} for ${path}`);
  return r.json();
}

async function search(q) {
  const res = await api(`/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`);
  for (const m of res.results) {
    console.log(
      [m.uid, m.name, `by ${m.user?.username}`, m.license?.label ?? "licence ?", `${(m.faceCount ?? 0).toLocaleString()} faces`, m.viewerUrl].join("  |  "),
    );
  }
  if (!res.results.length) console.log("No downloadable results.");
}

async function download(uid) {
  const meta = await api(`/models/${uid}`);
  const dl = await api(`/models/${uid}/download`, true);
  if (!dl.glb?.url) throw new Error("This model has no .glb archive; pick another or convert it yourself.");
  mkdirSync(MODELS, { recursive: true });
  const r = await fetch(dl.glb.url);
  if (!r.ok) throw new Error(`download failed: ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("downloaded file is not a binary glTF");
  writeFileSync(join(MODELS, "cbr600rr.glb"), buf);
  const credit = `"${meta.name}" by ${meta.user?.displayName ?? meta.user?.username} (${meta.viewerUrl}), licence: ${meta.license?.label ?? "unknown"}`;
  const manifestPath = join(MODELS, "models.json");
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  manifest.default = { url: "/models/cbr600rr.glb", fit: "/models/cbr600rr.fit.json", mapping: "/models/cbr600rr.mapping.json", credit };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  for (const [f, body] of [["cbr600rr.fit.json", "{}\n"], ["cbr600rr.mapping.json", "{}\n"]]) if (!existsSync(join(MODELS, f))) writeFileSync(join(MODELS, f), body);
  const src = join(MODELS, "SOURCE.md");
  const line = `- ${new Date().toISOString().slice(0, 10)} · cbr600rr.glb · ${credit} · uid ${uid} · ${(buf.length / 1e6).toFixed(1)} MB\n`;
  writeFileSync(src, (existsSync(src) ? readFileSync(src, "utf8") : "# Downloaded models\n\nKeep this credit with the file; most Sketchfab licences require attribution.\n\n") + line);
  console.log(`Saved public/models/cbr600rr.glb (${(buf.length / 1e6).toFixed(1)} MB)\n${credit}`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "search") await search(arg ?? "honda cbr600rr");
else if (cmd === "download" && arg) await download(arg);
else console.log('Usage: node scripts/sketchfab.mjs search "<query>" | download <uid>');
