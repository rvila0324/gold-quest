// Backup codes: the whole save as one line of text, to paste into Notes, WhatsApp-to-self or email.
// "GQ1-" = gzip + base64url. "GQ0-" = plain base64url, for browsers without CompressionStream.
const b64 = bytes => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64 = str => {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function encode(state) {
  const json = new TextEncoder().encode(JSON.stringify(state));
  if (typeof CompressionStream === "function") return "GQ1-" + b64(await pipe(json, new CompressionStream("gzip")));
  return "GQ0-" + b64(json);
}

/** Accepts a backup code, or the text of an old .json save. Returns the parsed object. */
export async function decode(text) {
  const t = String(text || "").trim().replace(/\s+/g, "");
  if (!t) throw new Error("Paste your backup code first.");
  if (t.startsWith("{")) return JSON.parse(String(text).trim());
  const m = /^GQ([01])-([A-Za-z0-9_-]+)$/.exec(t);
  if (!m) throw new Error("That doesn't look like a Gold Quest backup code. It should start with GQ1-.");
  try {
    let bytes = unb64(m[2]);
    if (m[1] === "1") {
      if (typeof DecompressionStream !== "function") throw new Error("This browser is too old to read that code. Try another browser.");
      bytes = await pipe(bytes, new DecompressionStream("gzip"));
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    throw new Error(e.message.includes("too old") ? e.message : "That backup code is incomplete or damaged. Make sure you copied all of it.");
  }
}
