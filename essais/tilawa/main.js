// Source de essai.js (voir LISEZMOI.md pour reconstruire). Rien ici n'est chargé par Masari.
import { createTilawa, prepareMicrophone } from '@tilawa/core/web';
const Q = window.QDATA;
const $ = id => document.getElementById(id), log = t => { $('log').textContent = t; };
const M = {}; const mes = o => { Object.assign(M, o); $('mes').textContent = Object.entries(M).map(([k, v]) => k + ' : ' + v).join('\n'); };
const mem = async () => { try { if (crossOriginIsolated && performance.measureUserAgentSpecificMemory) return Math.round((await performance.measureUserAgentSpecificMemory()).bytes / 1048576) + ' Mo'; } catch (e) { } return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' Mo de JS (hors moteur ; mesurer le reste avec adb dumpsys meminfo)' : 'non mesurable ici'; };
let T = null, live = null;
const busy = on => ['speed', 'mic', 'file'].forEach(i => { $(i).disabled = on || !T; });
const fail = (what, e) => { log(what + ' : ' + (e && (e.reason || e.message) || e)); };

$('load').onclick = async () => {
  $('load').disabled = true; const t0 = performance.now(); let cached = true;
  try {
    T = await createTilawa({ telemetry: false, onProgress: p => { if (!p.fromCache) cached = false; log(`Chargement (${p.stage}) ${Math.round(p.fraction * 100)} %`); } });
    mes({ 'Chargement': ((performance.now() - t0) / 1000).toFixed(1) + ' s' + (cached ? ' (déjà sur l’appareil)' : ' (avec téléchargement)'), 'Moteur': T.model.id + '@' + T.model.version + ', ' + T.model.backend, 'Appareil': navigator.userAgent, 'Mémoire': await mem() });
    log('Moteur prêt.'); busy(false);
  } catch (e) { $('load').disabled = false; fail('Le moteur ne s’est pas chargé', e); }
};

function passage() { return { surah: +$('s').value, fromAyah: +$('a').value, toAyah: +$('b').value }; }
function show(p) {
  const g = Q.ayas.findIndex(x => x[0] === p.surah && x[1] === p.fromAyah), end = Q.ayas.findIndex(x => x[0] === p.surah && x[1] === p.toAyah);
  if (g < 0 || end < g) throw new Error('passage introuvable');
  const box = $('words'); box.textContent = '';
  for (let i = g; i <= end; i++) { let ws = Q.ayas[i][2].split(' ').filter(Boolean); if (p.surah !== 1 && p.surah !== 9 && Q.ayas[i][1] === 1) ws = ws.slice(4);
    ws.forEach((w, k) => { const el = document.createElement('span'); el.textContent = w; el.dataset.k = p.surah + ':' + Q.ayas[i][1] + ':' + (k + 1); box.append(el, ' '); }); }
}
const span = w => w && document.querySelector(`#words span[data-k="${w.surah}:${w.ayah}:${w.word}"]`);
function start(p) {
  show(p); const s = T.startMemorization(p), errs = new Map();
  s.subscribe(e => {
    if (e.type === 'position' && e.state === 'locked' && e.observed[0]) { const el = span(e.observed[0].word); if (el) { el.classList.add('ok'); el.scrollIntoView({ block: 'nearest' }); } }
    if (e.type === 'checker') { errs.set(e.id, e); const at = e.location && (e.location.word && typeof e.location.word === 'object' ? e.location.word : e.location), el = span(at);
      if (el) { el.classList.toggle('bad', e.state === 'confirmed'); el.classList.toggle('chk', e.state === 'uncertain'); } }
    const n = st => [...errs.values()].filter(x => x.state === st).length;
    mes({ 'Mots suivis': document.querySelectorAll('#words .ok').length + ' sur ' + document.querySelectorAll('#words span').length, 'Erreurs confirmées': n('confirmed'), 'Incertains': n('uncertain') });
  });
  return s;
}
// Pousse le son par blocs de 300 ms, aussi vite que l'appareil le peut
async function feed(s, pcm, rate) {
  const step = Math.round(rate * 0.3), t0 = performance.now(); let worst = 0;
  for (let i = 0; i < pcm.length; i += step) { const t = performance.now(); await s.pushAudio(pcm.subarray(i, i + step), rate); worst = Math.max(worst, performance.now() - t); if (!(i / step % 20)) log(`Calcul : ${Math.round(100 * i / pcm.length)} %`); }
  await s.end(); const ms = performance.now() - t0, audio = pcm.length / rate * 1000;
  mes({ 'Vitesse': (ms / audio).toFixed(2) + ' × la durée du son (il faut nettement moins de 1)', 'Bloc de 300 ms le plus lent': Math.round(worst) + ' ms', 'Mémoire': await mem() });
}
$('speed').onclick = async () => {
  busy(true); try { const r = 16000, pcm = new Float32Array(r * 30); for (let i = 0; i < pcm.length; i++) pcm[i] = (Math.random() - 0.5) * 0.02 + 0.1 * Math.sin(i * 0.06) * Math.max(0, Math.sin(i / 2500));
    const s = T.startFreeRecitation(); await feed(s, pcm, r); s.dispose(); log('Mesure finie (son artificiel : vitesse seulement, pas la justesse).'); } catch (e) { fail('Mesure impossible', e); } busy(false);
};
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return; busy(true);
  try { const c = new AudioContext(), a = await c.decodeAudioData(await f.arrayBuffer()); c.close(); const s = start(passage()); await feed(s, a.getChannelData(0), a.sampleRate); log('Fichier analysé.'); } catch (e) { fail('Fichier non analysé', e); }
  $('file').value = ''; busy(false);
};
$('mic').onclick = async () => {
  if (live) { const l = live; live = null; clearInterval(l.timer); $('mic').disabled = true; log('Fin de l’analyse…'); try { await l.mic.stop(); log('Terminé.'); mes({ 'Mémoire': await mem() }); } catch (e) { fail('Arrêt', e); } $('mic').textContent = '3. Réciter'; busy(false); return; }
  let prepared; try { prepared = prepareMicrophone(); const s = start(passage()); busy(true); const mic = await T.listen(s, { prepared, onError: e => fail('Écoute interrompue', e) });
    let max = 0; const timer = setInterval(() => { if (!s.startedAt) return; const lag = Math.max(0, Date.now() - Date.parse(s.startedAt) - s.now()); max = Math.max(max, lag); mes({ 'Retard du calcul': Math.round(lag) + ' ms (max ' + Math.round(max) + ' ms)' }); }, 500);
    live = { mic, timer }; $('mic').disabled = false; $('mic').textContent = '⏹ Terminer'; log('Récite, le moteur écoute.');
  } catch (e) { try { prepared && prepared.release(); } catch (x) { } fail('Micro indisponible', e); busy(false); }
};
