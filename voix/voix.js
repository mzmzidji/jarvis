// Voix naturelle de Jarvis : Supertonic 3 (Supertone, licence OpenRAIL-M), calculée dans le téléphone. Aucun texte n'est envoyé.
importScripts("ort.wasm.min.js");
ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = new URL("./", self.location.href).href;
const P = { dp: [1, 3700147], te: [2, 36416150], ve: [4, 78400833], vo: [2, 25991073] }, TOT = 145e6; let S = null, IDX, ST, stop = 0, got = 0;
async function part(n) {
  let c = null; try { c = await caches.open("jarvis-voix-1"); const h = await c.match(n); if (h) { const b = await h.arrayBuffer(); got += b.byteLength; postMessage({ k: "dl", p: got / TOT }); return b; } } catch (e) {}
  const r = await fetch(n); if (!r.ok) throw Error("fichier " + n); const b = await r.arrayBuffer(); got += b.byteLength; postMessage({ k: "dl", p: got / TOT }); try { await c?.put(n, new Response(b)); } catch (e) {} return b;
}
async function model(k) { const [n, len] = P[k], u = new Uint8Array(len); let o = 0; for (let i = 0; i < n; i++) { const b = await part(k + i + ".bin"); u.set(new Uint8Array(b), o); o += b.byteLength; } if (o !== len) throw Error("fichier incomplet"); return ort.InferenceSession.create(u, { executionProviders: ["wasm"], graphOptimizationLevel: "all" }); }
async function init() { IDX = new Int32Array(await part("idx.bin")); ST = new Float32Array(await part("styles.bin")); const s = {}; for (const k of ["dp", "te", "vo", "ve"]) s[k] = await model(k); S = s; }
const T = (d, s) => new ort.Tensor("float32", d, s);
function gauss(n) { const a = new Float32Array(n); for (let i = 0; i < n; i += 2) { const r = Math.sqrt(-2 * Math.log(1 - Math.random())), t = 6.283185307 * Math.random(); a[i] = r * Math.cos(t); if (i + 1 < n) a[i + 1] = r * Math.sin(t); } return a; }
async function say(txt, v, steps, speed) {
  let t = txt.normalize("NFKD").replace(/[–—‑]/g, "-").replace(/[“”«»"_\[\]|\/#→←*]/g, " ").replace(/[‘’´`]/g, "'").replace(/\s+([,.!?;:])/g, "$1").replace(/\s+/g, " ").trim(); if (!/[.!?;:,]$/.test(t)) t += "."; t = `<fr>${t}</fr>`;
  const ids = [...t].map(c => IDX[c.charCodeAt(0)]).filter(x => x >= 0), n = ids.length, I = new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, n]), M = T(new Float32Array(n).fill(1), [1, 1, n]), o = v * 12928, ttl = T(ST.slice(o, o + 12800), [1, 50, 256]), dps = T(ST.slice(o + 12800, o + 12928), [1, 8, 16]);
  const d = (await S.dp.run({ text_ids: I, style_dp: dps, text_mask: M })).duration.data[0] / speed, L = Math.max(1, Math.ceil(d * 44100 / 3072)), emb = (await S.te.run({ text_ids: I, style_ttl: ttl, text_mask: M })).text_emb;
  let x = T(gauss(144 * L), [1, 144, L]); const lm = T(new Float32Array(L).fill(1), [1, 1, L]), tot = T(Float32Array.of(steps), [1]);
  for (let i = 0; i < steps; i++) { if (stop) return null; x = (await S.ve.run({ noisy_latent: x, text_emb: emb, style_ttl: ttl, latent_mask: lm, text_mask: M, current_step: T(Float32Array.of(i), [1]), total_step: tot })).denoised_latent; }
  const w = (await S.vo.run({ latent: x })).wav_tts.data; return w.slice(0, Math.min(w.length, Math.round(d * 44100)));
}
let q = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.k === "init") init().then(() => postMessage({ k: "ok" }), e => postMessage({ k: "err", m: String(e?.message || e) }));
  if (m.k === "stop") stop = m.id;
  if (m.k === "say") q = q.then(async () => { if (m.id <= stop) return; const sv = stop; stop = 0; try { const t0 = performance.now(), w = await say(m.t, m.v, m.st || 5, m.sp || 1.05); stop = Math.max(stop, sv); if (w && m.id > stop) postMessage({ k: "son", id: m.id, i: m.i, w, r: (performance.now() - t0) / 1000 / (w.length / 44100) }, [w.buffer]); } catch (e) { postMessage({ k: "raté", id: m.id, i: m.i, m: String(e?.message || e) }); } });
};
