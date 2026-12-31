/* AU21 Performance — app del jugador y del entrenador.
   Datos en Supabase (proyecto au-performance, tablas au21_*). */
'use strict';
{
const SB_URL = 'https://dnfqajdylfktouvxpqfz.supabase.co';
const SB_KEY = 'sb_publishable_VDGCiVj1wU6S3af9n4LYmw_GXRU8oLI';
const BUCKET = 'au21-videos';
const MAX_BYTES = 49 * 1024 * 1024;

let RECUP = /type=recovery/.test(location.hash);
const INV = (() => { try { const q = new URLSearchParams(location.search).get('inv'); if (q && /^[a-f0-9]{8,40}$/.test(q)) { localStorage.setItem('au21_inv', q); return q; } return localStorage.getItem('au21_inv') || ''; } catch (e) { return ''; } })();
const ERR_ENLACE = /error_code=/.test(location.hash) ? (/expired/.test(location.hash) ? 'El enlace ya venció o ya se usó. Pide uno nuevo.' : 'El enlace no es válido. Pide uno nuevo.') : '';
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APP = $('#app');

/* ---------- fechas ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => iso(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); };
const lunes = s => { const d = parseD(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const fCorta = s => { const d = parseD(s); return `${DIAS[(d.getDay() + 6) % 7]} ${d.getDate()}`; };
const hora = t => new Date(t).toLocaleString('es', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
const num = (v, d = 1) => v == null ? '–' : Number(v).toLocaleString('es', { maximumFractionDigits: d });

/* ---------- estado ---------- */
const S = { user: null, perfil: null, view: '', arg: '' };

/* ---------- utilidades visuales ---------- */
const col = v => v == null ? 'var(--dim)' : v >= 67 ? 'var(--ok)' : v >= 45 ? 'var(--mid)' : 'var(--bad)';
const acol = a => a == null ? 'var(--dim)' : a > 1.3 ? 'var(--bad)' : a < 0.8 ? 'var(--mid)' : 'var(--ok)';
const nucleo = c => c ? Math.round(((c.calidad_sueno + (6 - c.fatiga) + (6 - c.dolor) + (6 - c.estres) - 4) / 16) * 70 + Math.min(Number(c.horas_sueno), 9) / 9 * 30) : null;
const verdict = v => v == null ? 'Haz tu control de hoy' : v >= 67 ? 'Listo para cargar fuerte' : v >= 45 ? 'Sesión moderada hoy' : 'Hoy toca recuperar';
const play = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#0008" stroke="#eaf3ec"/><path d="M10 8l6 4-6 4z" fill="#eaf3ec"/></svg>';
function gauge(v) {
  const r = 88, c = 2 * Math.PI * r, p = c * (v || 0) / 100;
  return `<svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="104" fill="none" stroke="#24493a"/><line x1="6" y1="110" x2="214" y2="110" stroke="#24493a"/><circle cx="110" cy="110" r="${r}" fill="none" stroke="#143426" stroke-width="14"/><circle cx="110" cy="110" r="${r}" fill="none" stroke="${col(v)}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${p} ${c}" transform="rotate(-90 110 110)"/><circle cx="110" cy="110" r="3" fill="#eaf3ec"/></svg>`;
}
function toast(t, ok = true) {
  const m = $('#modal'); m.innerHTML = `<div class="modal" role="dialog"><div class="box"><p class="${ok ? 'okmsg' : 'err'}" style="margin:0">${esc(t)}</p><button class="cta alt" data-x>Cerrar</button></div></div>`;
  m.querySelector('[data-x]').onclick = () => { m.innerHTML = ''; };
}
function modal(html) {
  const m = $('#modal'); m.innerHTML = `<div class="modal" role="dialog"><div class="box">${html}<button class="cta alt" data-x>Cerrar</button></div></div>`;
  m.querySelector('[data-x]').onclick = () => { const v = m.querySelector('video'); if (v) v.pause(); m.innerHTML = ''; };
  return m.firstElementChild;
}
async function firmar(path) {
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw error; return data.signedUrl;
}
async function verVideo(path, seg) {
  try {
    const u = await firmar(path);
    const box = modal(`<video class="player" src="${esc(u)}" controls playsinline></video>`);
    const v = box.querySelector('video');
    if (seg) v.addEventListener('loadedmetadata', () => { v.currentTime = Number(seg); }, { once: true });
    v.play().catch(() => {});
  } catch (e) { toast('No se pudo abrir el video', false); }
}
function copiar(t, btn) {
  (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => { btn.textContent = 'Copiado'; }).catch(() => { btn.textContent = 'Mantén presionado el texto para copiarlo'; });
}

/* ---------- tests ---------- */
const TESTS = {
  cmj: { n: 'Salto CMJ', h: 'Teléfono de lado, en el suelo, a 3 m', cones: [], ck: ['Cuerpo entero dentro del marco', 'Pies visibles al aterrizar', 'Manos en la cintura, 3 intentos'], max: 45, br: 2500000, vals: [['cmj', 'Mejor altura (cm), si usaste una app']] },
  spr: { n: 'Sprint 10 y 30 m', h: 'Teléfono en la línea de 10 m, de frente al carril', cones: [[.2, .78], [.5, .78], [.8, .78]], ck: ['Conos de salida, 10 m y 30 m a la vista', 'Cámara fija, sin seguir al jugador', 'Graba 2 intentos seguidos'], max: 60, br: 2500000, vals: [['spr10', 'Mejor tiempo en 10 m (s)'], ['spr30', 'Mejor tiempo en 30 m (s)']] },
  cod: { n: '5-0-5', h: 'Teléfono detrás de la línea de giro', cones: [[.25, .8], [.75, .8], [.5, .55]], ck: ['Se ve la línea de giro', 'Giros con las dos piernas', 'El pie cruza la línea completo'], max: 60, br: 2500000, vals: [['cod_d', 'Mejor tiempo girando con la derecha (s)'], ['cod_i', 'Mejor tiempo girando con la izquierda (s)']] },
  ift: { n: '30-15 IFT', h: 'Teléfono de lado, mirando las 3 líneas', cones: [[.15, .8], [.5, .8], [.85, .8]], ck: ['Audio del test sonando de fondo', 'Se ve la línea de 40 m', 'Graba hasta la última etapa'], max: 900, br: 380000, vals: [['ift', 'Velocidad de la última etapa completa (km/h)']] },
  tec: { n: 'Video de técnica', h: 'Que se vea el cuerpo entero', cones: [], ck: ['Cuerpo entero dentro del marco', 'Una o dos repeticiones bastan'], max: 40, br: 2500000, vals: [] }
};
const TNOM = { cmj: 'CMJ (cm)', spr10: 'Sprint 10 m (s)', spr30: 'Sprint 30 m (s)', cod_d: '5-0-5 derecha (s)', cod_i: '5-0-5 izquierda (s)', ift: '30-15 IFT (km/h)' };
const MENOR = { spr10: 1, spr30: 1, cod_d: 1, cod_i: 1 };
function overlay(t) {
  const d = TESTS[t];
  return `<svg class="ov" viewBox="0 0 90 130" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#eaf3ec" stroke-width=".4" opacity=".6"><line x1="30" y1="0" x2="30" y2="130"/><line x1="60" y1="0" x2="60" y2="130"/><line x1="0" y1="43" x2="90" y2="43"/><line x1="0" y1="87" x2="90" y2="87"/></g><path d="M8 8h10M8 8v10M82 8h-10M82 8v10M8 122h10M8 122v-10M82 122h-10M82 122v-10" stroke="#ff6a1f" stroke-width="1.2" fill="none"/><g fill="none" stroke="#ff6a1f" stroke-width=".9" stroke-dasharray="2 1.5"><ellipse cx="45" cy="38" rx="6" ry="7"/><path d="M45 45v30M33 55h24M45 75l-9 30M45 75l9 30"/></g><line x1="6" y1="108" x2="84" y2="108" stroke="#4fd18b" stroke-width=".8"/>${d.cones.map(([x, y]) => `<path d="M${x * 90 - 3} ${y * 130 + 4}l3-7 3 7z" fill="#ff6a1f"/>`).join('')}</svg>`;
}

/* ---------- reloj ---------- */
const pad = n => String(n).padStart(2, '0');
function fmt(sec, cs) { sec = Math.max(0, sec); const m = Math.floor(sec / 60), s = Math.floor(sec % 60); let o = m + ':' + pad(s); if (cs) o += ',' + pad(Math.floor((sec * 100) % 100)); return o; }
function ring(f, c) { const r = 96, L = 2 * Math.PI * r; return `<svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="${r}" fill="none" stroke="#143426" stroke-width="12"/><circle id="rg" cx="110" cy="110" r="${r}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${L * f} ${L}" transform="rotate(-90 110 110)"/></svg>`; }
function setRing(f, c) { const g = document.getElementById('rg'); if (!g) return; const L = 2 * Math.PI * 96; g.setAttribute('stroke-dasharray', `${L * Math.max(0, Math.min(1, f))} ${L}`); if (c) g.setAttribute('stroke', c); }
let AC = null;
function beep(f, d) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(.3, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.start(); o.stop(AC.currentTime + d); } catch (e) {} }
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const R = { rm: 'int', iv: { w: 15, r: 15, n: 10 }, tm: 180 };
try { Object.assign(R, JSON.parse(localStorage.getItem('au21_reloj') || '{}')); } catch (e) {}
const saveR = () => { try { localStorage.setItem('au21_reloj', JSON.stringify(R)); } catch (e) {} };
const IPRE = [{ n_: '15-15 × 10', w: 15, r: 15, n: 10 }, { n_: '30-15 × 8', w: 30, r: 15, n: 8 }, { n_: 'Juego 4 min × 4', w: 240, r: 120, n: 4 }, { n_: 'Sprint 6 s · 30 s × 6', w: 6, r: 30, n: 6 }];
const C = { run: false, t0: 0, acc: 0, laps: [] };
const croNow = () => C.acc + (C.run ? (Date.now() - C.t0) / 1000 : 0);
function lapsHtml() { if (!C.laps.length) return ''; const sp = C.laps.map((t, i) => t - (C.laps[i - 1] || 0)), best = Math.min(...sp); return sp.map((d, i) => ({ d, i })).reverse().map(({ d, i }) => `<div class="lap ${d === best && sp.length > 1 ? 'best' : ''}"><b>${i + 1}</b><span>${fmt(d, 1)}</span><span class="muted">${fmt(C.laps[i], 1)}</span></div>`).join(''); }
const I = { run: false, ph: 'idle', end: 0, left: 0, round: 0, last: -1 };
const T = { run: false, end: 0, left: null, last: -1 };
const PH = { pre: ['Prepárate', 'var(--mid)'], w: ['Trabajo', 'var(--cone)'], r: ['Descanso', 'var(--ok)'], fin: ['Terminado', 'var(--chalk)'], idle: ['Listo', 'var(--cone)'] };
const phDur = ph => ph === 'pre' ? 3 : ph === 'w' ? R.iv.w : R.iv.r;
let wake = null;
async function despierto(on) { try { if (on && 'wakeLock' in navigator && !wake) wake = await navigator.wakeLock.request('screen'); if (!on && wake) { await wake.release(); wake = null; } } catch (e) {} }
function nextPh() {
  if (I.ph === 'pre' || I.ph === 'r') { I.ph = 'w'; I.round++; }
  else if (I.ph === 'w') { if (I.round >= R.iv.n) { I.ph = 'fin'; I.run = false; despierto(false); beep(660, .25); setTimeout(() => beep(660, .25), 300); setTimeout(() => beep(990, .6), 600); buzz([300, 100, 300, 100, 600]); return; } I.ph = 'r'; }
  I.left = phDur(I.ph); I.end = Date.now() + I.left * 1000; beep(I.ph === 'w' ? 990 : 520, .45); buzz(I.ph === 'w' ? [400] : [150, 80, 150]);
}
function tick() {
  const now = Date.now();
  if (C.run) { const e = document.getElementById('tD'); if (e) e.textContent = fmt(croNow(), 1); }
  if (I.run) { I.left = (I.end - now) / 1000; const s = Math.ceil(I.left); if (s <= 3 && s > 0 && s !== I.last) { I.last = s; beep(760, .12); } if (I.left <= 0) { I.last = -1; nextPh(); } }
  if (T.run) { T.left = (T.end - now) / 1000; const s = Math.ceil(T.left); if (s <= 3 && s > 0 && s !== T.last) { T.last = s; beep(760, .12); } if (T.left <= 0) { T.left = 0; T.run = false; despierto(false); beep(990, .8); buzz([500, 150, 500]); const b = document.getElementById('tGo'); if (b) b.textContent = 'Iniciar'; } }
  paint();
}
function paint() {
  const [pn, pc] = PH[I.ph], g = id => document.getElementById(id);
  if (g('iT')) { g('iT').textContent = fmt(I.ph === 'idle' ? R.iv.w : I.ph === 'fin' ? 0 : Math.ceil(I.left)); g('iP').textContent = pn; g('iP').style.color = pc; g('iR').textContent = `Ronda ${I.round} de ${R.iv.n}`; setRing(I.ph === 'idle' ? 0 : I.ph === 'fin' ? 1 : I.left / phDur(I.ph), pc); g('iGo').textContent = I.run ? 'Pausa' : 'Iniciar'; }
  if (g('tT')) { const l = T.left ?? R.tm; g('tT').textContent = fmt(Math.ceil(l)); setRing(l / R.tm, 'var(--ok)'); }
  const cz = g('cancha');
  if (!cz.hidden) {
    if (R.rm === 'cro') { g('cP').textContent = 'Cronómetro'; g('cP').style.color = ''; g('cT').textContent = fmt(croNow()); g('cR').textContent = C.laps.length ? `Vuelta ${C.laps.length}` : ''; cz.style.background = 'var(--bg)'; }
    else if (R.rm === 'int') { g('cP').textContent = pn; g('cP').style.color = pc; g('cT').textContent = fmt(I.ph === 'idle' ? R.iv.w : I.ph === 'fin' ? 0 : Math.ceil(I.left)); g('cR').textContent = `Ronda ${I.round} de ${R.iv.n}`; cz.style.background = I.ph === 'w' ? '#3a1606' : I.ph === 'r' ? '#06301c' : 'var(--bg)'; }
    else { g('cP').textContent = 'Cuenta atrás'; g('cP').style.color = ''; g('cT').textContent = fmt(Math.ceil(T.left ?? R.tm)); g('cR').textContent = ''; cz.style.background = 'var(--bg)'; }
  }
}
setInterval(tick, 50);
$('#cancha').addEventListener('click', e => { e.currentTarget.hidden = true; });
function vReloj() {
  const m = R.rm;
  let h = `<div class="hi"><h2>Reloj</h2><button class="ibtn" id="toCancha" aria-label="Modo cancha, números grandes"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#eaf3ec" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
  <div class="rm">${[['cro', 'Cronómetro'], ['int', 'Intervalos'], ['tem', 'Temporizador']].map(([k, n]) => `<button data-rm="${k}" aria-pressed="${m === k}">${n}</button>`).join('')}</div>`;
  if (m === 'cro') h += `<div class="big0" id="tD">${fmt(croNow(), 1)}</div><p class="muted" style="text-align:center;margin:0">Para sprints, el 5-0-5 o cualquier serie</p><div class="ctr"><button id="cLap">Vuelta</button><button class="go" id="cGo">${C.run ? 'Parar' : 'Iniciar'}</button><button id="cRst">Reiniciar</button></div><div class="laps" id="laps">${lapsHtml()}</div>`;
  if (m === 'int') { const v = R.iv; h += `<div class="clk">${ring(0, 'var(--cone)')}<div class="n"><span id="iP">Listo</span><strong id="iT">${fmt(v.w)}</strong><span id="iR">Ronda 0 de ${v.n}</span></div></div>
   <div class="pre">${IPRE.map((p, i) => `<button data-ip="${i}" aria-pressed="${v.w === p.w && v.r === p.r && v.n === p.n}">${p.n_}</button>`).join('')}</div>
   <div class="stp">${[['w', 'Trabajo', 5], ['r', 'Descanso', 5], ['n', 'Rondas', 1]].map(([k, l, d]) => `<div><small>${l}</small><b>${k === 'n' ? v[k] : fmt(v[k])}</b><span><button data-iv="${k}" data-d="-${d}" aria-label="Menos ${l}">-</button><button data-iv="${k}" data-d="${d}" aria-label="Más ${l}">+</button></span></div>`).join('')}</div>
   <div class="ctr"><button id="iSkip">Saltar</button><button class="go" id="iGo">${I.run ? 'Pausa' : 'Iniciar'}</button><button id="iRst">Reiniciar</button></div>`; }
  if (m === 'tem') h += `<div class="clk">${ring(1, 'var(--ok)')}<div class="n"><span>Cuenta atrás</span><strong id="tT">${fmt(T.left ?? R.tm)}</strong></div></div>
   <div class="pre">${[60, 120, 180, 300, 600, 900].map(s => `<button data-tm="${s}" aria-pressed="${R.tm === s}">${s / 60} min</button>`).join('')}</div>
   <div class="ctr"><button data-tadd="-30">-30 s</button><button class="go" id="tGo">${T.run ? 'Pausa' : 'Iniciar'}</button><button data-tadd="30">+30 s</button></div><button class="ghost" id="tRst" style="width:100%;margin-top:8px">Reiniciar</button>`;
  return h + `<p class="muted" style="text-align:center;margin:12px 0 0">Pita los últimos 3 segundos y al cambiar de fase, y vibra en Android. Sube el volumen del teléfono.</p>`;
}
function relojClick(e) {
  const q = x => e.target.closest(x);
  const rm = q('[data-rm]'); if (rm) { R.rm = rm.dataset.rm; saveR(); render(); return true; }
  if (q('#toCancha')) { $('#cancha').hidden = false; paint(); return true; }
  if (q('#cGo')) { if (C.run) { C.acc = croNow(); C.run = false; despierto(false); } else { C.t0 = Date.now(); C.run = true; despierto(true); } beep(880, .08); q('#cGo').textContent = C.run ? 'Parar' : 'Iniciar'; return true; }
  if (q('#cLap')) { if (C.run) { C.laps.push(croNow()); beep(1200, .05); $('#laps').innerHTML = lapsHtml(); } return true; }
  if (q('#cRst')) { C.run = false; C.acc = 0; C.laps = []; render(); return true; }
  const ip = q('[data-ip]'); if (ip && !I.run) { const p = IPRE[+ip.dataset.ip]; R.iv = { w: p.w, r: p.r, n: p.n }; saveR(); I.ph = 'idle'; I.round = 0; render(); return true; }
  const iv = q('[data-iv]'); if (iv && !I.run) { const k = iv.dataset.iv, min = k === 'n' ? 1 : 5; R.iv[k] = Math.max(min, Math.min(k === 'n' ? 50 : 900, R.iv[k] + (+iv.dataset.d))); saveR(); I.ph = 'idle'; I.round = 0; render(); return true; }
  if (q('#iGo')) { if (I.run) { I.run = false; I.left = (I.end - Date.now()) / 1000; despierto(false); } else { if (I.ph === 'idle' || I.ph === 'fin') { I.round = 0; I.ph = 'pre'; I.left = 3; } I.end = Date.now() + I.left * 1000; I.run = true; despierto(true); beep(880, .08); } paint(); return true; }
  if (q('#iSkip')) { if (I.ph !== 'idle' && I.ph !== 'fin') { I.last = -1; nextPh(); paint(); } return true; }
  if (q('#iRst')) { I.run = false; I.ph = 'idle'; I.round = 0; despierto(false); paint(); return true; }
  const tm = q('[data-tm]'); if (tm && !T.run) { R.tm = +tm.dataset.tm; saveR(); T.left = null; render(); return true; }
  const ta = q('[data-tadd]'); if (ta) { const d = +ta.dataset.tadd; if (T.run) T.end += d * 1000; else T.left = Math.max(0, (T.left ?? R.tm) + d); paint(); return true; }
  if (q('#tGo')) { if (T.run) { T.run = false; T.left = (T.end - Date.now()) / 1000; despierto(false); } else { const l = T.left ?? R.tm; T.end = Date.now() + (l > 0 ? l : R.tm) * 1000; T.run = true; T.last = -1; despierto(true); beep(880, .08); } q('#tGo').textContent = T.run ? 'Pausa' : 'Iniciar'; return true; }
  if (q('#tRst')) { T.run = false; T.left = null; despierto(false); paint(); return true; }
  return false;
}

/* ---------- navegación ---------- */
const ICON = {
  hoy: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M10 2h4M18 6l1.5-1.5"/>',
  control: '<path d="M5 19V9M10 19V5M15 19v-7M20 19v-4"/>',
  tests: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
  vest: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M15 19c0-2 1.5-3.5 4-3.5"/>',
  videos: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  mas: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const NAVJ = [['hoy', 'Hoy'], ['plan', 'Plan'], ['reloj', 'Reloj'], ['control', 'Control'], ['tests', 'Tests']];
const NAVE = [['vest', 'Vestuario'], ['plansem', 'Plan', 'plan'], ['videos', 'Videos'], ['chats', 'Chat', 'chat'], ['mas', 'Más']];
function shell(body) {
  const ent = S.perfil.rol === 'entrenador', nav = ent ? NAVE : NAVJ;
  const cur = S.view;
  const grp = { prog: 'hoy', chat: 'hoy', perfil: 'hoy', grabar: 'tests', jug: 'vest', revisar: 'videos', chatj: 'chats', biblio: 'mas', nuevo: 'mas', tarjeta: 'mas', reloj: ent ? 'mas' : 'reloj' };
  const act = grp[cur] || cur;
  return `<header class="top"><span class="brand"><svg width="24" height="24" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="none" stroke="#eaf3ec" stroke-width="2"/><path d="M13 2v22" stroke="#eaf3ec" stroke-width="2"/><circle cx="13" cy="13" r="4" fill="#ff6a1f"/></svg>AU21 Performance</span>
  <a class="ibtn" href="#perfil" aria-label="Mi cuenta"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#eaf3ec" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></a></header>
  <main id="main">${body}</main>
  <nav class="bot" aria-label="Secciones">${nav.map(([k, n, ic]) => `<a href="#${k}" ${act === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24">${ICON[ic || k]}</svg>${n}</a>`).join('')}<a href="#perfil" class="desk" ${cur === 'perfil' ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>Mi cuenta</a></nav>`;
}
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
window.addEventListener('hashchange', route);
let renderFn = null;
function render() { if (renderFn) renderFn(); }
async function route() {
  if (!S.perfil) return;
  const [v, a] = (location.hash.slice(1) || '').split('/');
  const ent = S.perfil.rol === 'entrenador';
  const VJ = { hoy: pHoy, plan: pPlan, reloj: pReloj, control: pControl, tests: pTests, grabar: pGrabar, prog: pProg, chat: pChat, perfil: pPerfil };
  const VE = { vest: eVest, jug: eJug, plansem: ePlan, videos: eVideos, revisar: eRevisar, chats: eChats, chatj: eChatJ, mas: eMas, biblio: eBiblio, nuevo: eNuevo, tarjeta: eTarjeta, reloj: pReloj, perfil: pPerfil };
  const map = ent ? VE : VJ;
  if (!ent && !S.perfil.ficha_completa) { S.view = 'ficha'; return pFicha(); }
  S.view = map[v] ? v : (ent ? 'vest' : 'hoy'); S.arg = a || '';
  try { await map[S.view](S.arg); } catch (e) { console.error(e); APP.innerHTML = shell(`<div class="empty">Algo falló al cargar. Revisa tu conexión y vuelve a intentar.<br><button class="ghost" onclick="location.reload()" style="margin-top:12px">Recargar</button></div>`); }
  window.scrollTo(0, 0);
}
function draw(body) { APP.innerHTML = shell(body); }

/* ---------- inicio de sesión ---------- */
let VER_LOGIN = false;
function vPortada() {
  renderFn = null;
  APP.innerHTML = `<section class="portada">
  <svg class="pp" viewBox="0 0 400 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#eaf3ec" stroke-width="1.2"><rect x="20" y="20" width="360" height="600" rx="4"/><line x1="20" y1="320" x2="380" y2="320"/><circle cx="200" cy="320" r="62"/><rect x="110" y="20" width="180" height="90"/><rect x="155" y="20" width="90" height="34"/><rect x="110" y="530" width="180" height="90"/><rect x="155" y="586" width="90" height="34"/><path d="M160 110a46 46 0 0 0 80 0M160 530a46 46 0 0 1 80 0"/></g></svg>
  <div class="pin">
    <div class="pring" aria-hidden="true"><svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="88" fill="none" stroke="#143426" stroke-width="14"/><circle class="parc" cx="110" cy="110" r="88" fill="none" stroke="#ff6a1f" stroke-width="14" stroke-linecap="round" stroke-dasharray="400 553" transform="rotate(-90 110 110)"/><line x1="10" y1="110" x2="210" y2="110" stroke="#24493a"/><circle cx="110" cy="110" r="5" fill="#eaf3ec"/></svg></div>
    <h1>AU21 Performance</h1>
    <p class="plead">Evaluación y entrenamiento a distancia para futbolistas. Tu entrenador sigue tu cuerpo, tu carga y tus tests día a día, estés donde estés.</p>
    <div class="pcols">
      <div><b>Evalúate</b><span>Graba tus tests con la guía en la cámara: salto, sprint, cambio de dirección y resistencia.</span></div>
      <div><b>Entrena con tu plan</b><span>Cada día sabes qué toca, según tus datos y el día de partido.</span></div>
      <div><b>Mira tu progreso</b><span>Tu Núcleo diario, tus marcas y el chat con tu entrenador en un solo lugar.</span></div>
    </div>
    ${INV ? `<button class="cta" id="pCrear">Crear mi cuenta<span>→</span></button><button class="ghost" id="pEntrar" style="width:100%;margin-top:10px">Ya tengo cuenta, entrar</button>`
      : `<button class="cta" id="pEntrar">Entrar<span>→</span></button><p class="muted" style="text-align:center">¿Quieres sumarte al programa? Pídele a tu entrenador tu enlace de invitación.</p>`}
  </div></section>`;
  $('#pEntrar').onclick = () => { VER_LOGIN = true; vLogin(); };
  const pc = $('#pCrear'); if (pc) pc.onclick = () => vRegistro();
}
function vLogin(msg) {
  renderFn = null;
  const standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
  if (!VER_LOGIN && !msg && !standalone) return vPortada();
  APP.innerHTML = `<div class="login">${standalone ? '' : '<button class="ghost sm" id="lBack" style="display:flex;width:max-content;margin-bottom:22px">← Volver</button>'}<svg width="56" height="56" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="none" stroke="#eaf3ec" stroke-width="1.6"/><path d="M13 2v22" stroke="#eaf3ec" stroke-width="1.6"/><circle cx="13" cy="13" r="4" fill="#ff6a1f"/></svg>
  <h1 style="margin-top:14px">AU21 Performance</h1><p class="muted">Entra con tu correo y tu clave.</p>
  <form id="fLogin"><label class="f"><span>Correo</span><input class="t" id="lEmail" type="email" autocomplete="username" required></label>
  <label class="f"><span>Clave</span><input class="t" id="lPass" type="password" autocomplete="current-password" required></label>
  <button class="cta" id="lBtn">Entrar<span>→</span></button><p class="err" id="lErr">${esc(msg || '')}</p></form>
  <p class="muted"><a href="#" id="lOlv" style="color:var(--cone,#ff6a1f)">¿Olvidaste tu clave?</a> Te mandamos un enlace a tu correo para poner una nueva. </p>${INV ? '<p class="muted">¿Aún no tienes cuenta? <a href="#" id="lReg" style="color:var(--cone)">Créala aquí</a>.</p>' : '<p class="muted">¿Aún no tienes cuenta? Pídele a tu entrenador tu enlace de invitación.</p>'}</div>`;
  const lr = $('#lReg'); if (lr) lr.onclick = e => { e.preventDefault(); vRegistro(); };
  $('#lOlv').onclick = e => { e.preventDefault(); vOlvido($('#lEmail').value.trim()); };
  const lb = $('#lBack'); if (lb) lb.onclick = () => { VER_LOGIN = false; vPortada(); };
  $('#fLogin').onsubmit = async e => {
    e.preventDefault(); const b = $('#lBtn'); b.disabled = true; $('#lErr').textContent = '';
    const { error } = await sb.auth.signInWithPassword({ email: $('#lEmail').value.trim(), password: $('#lPass').value });
    b.disabled = false;
    if (error) $('#lErr').textContent = /invalid/i.test(error.message) ? 'Correo o clave incorrectos.' : 'No se pudo entrar. Revisa tu conexión.';
  };
}
const LOGO_SVG = '<svg width="56" height="56" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="none" stroke="#eaf3ec" stroke-width="1.6"/><path d="M13 2v22" stroke="#eaf3ec" stroke-width="1.6"/><circle cx="13" cy="13" r="4" fill="#ff6a1f"/></svg>';
function vRegistro() {
  renderFn = null;
  APP.innerHTML = `<div class="login"><button class="ghost sm" id="rBack" style="display:flex;width:max-content;margin-bottom:22px">← Volver</button>${LOGO_SVG}
  <h1 style="margin-top:14px">Crea tu cuenta</h1><p class="muted">Usa tu propio correo. Te llega un mensaje para confirmarlo y después llenas tu ficha.</p>
  <form id="fReg"><label class="f"><span>Nombre y apellido</span><input class="t" id="rNom" autocomplete="name" required maxlength="80"></label>
  <label class="f"><span>Correo</span><input class="t" id="rEmail" type="email" autocomplete="email" required></label>
  <label class="f"><span>Clave (mínimo 8 caracteres)</span><input class="t" id="r1" type="password" autocomplete="new-password" minlength="8" required></label>
  <label class="f"><span>Repite la clave</span><input class="t" id="r2" type="password" autocomplete="new-password" minlength="8" required></label>
  <button class="cta" id="rBtn">Crear cuenta<span>→</span></button><p class="err" id="rErr"></p></form></div>`;
  $('#rBack').onclick = () => vPortada();
  $('#fReg').onsubmit = async e => {
    e.preventDefault(); const nom = $('#rNom').value.trim(), mail = $('#rEmail').value.trim(), c1 = $('#r1').value, c2 = $('#r2').value;
    if (c1.length < 8) return $('#rErr').textContent = 'La clave necesita al menos 8 caracteres.';
    if (c1 !== c2) return $('#rErr').textContent = 'Las dos claves no coinciden.';
    const b = $('#rBtn'); b.disabled = true; $('#rErr').textContent = '';
    const { data, error } = await sb.auth.signUp({ email: mail, password: c1, options: { emailRedirectTo: location.origin + location.pathname, data: { nombre: nom, au21_inv: INV } } });
    b.disabled = false;
    if (error) {
      const m = error.message || '';
      $('#rErr').textContent = /already|registered|exists/i.test(m) ? 'Ese correo ya tiene cuenta. Entra con tu clave o pide una nueva.'
        : /rate|seconds|too many/i.test(m) ? 'Hubo muchos intentos seguidos. Espera unos minutos y vuelve a intentar.'
        : /weak|short|password/i.test(m) ? 'Esa clave es muy débil. Prueba con otra más larga.'
        : /email/i.test(m) ? 'No se pudo enviar el correo de confirmación. Revisa el correo o avísale a tu entrenador.'
        : 'No se pudo crear la cuenta. Revisa tu conexión y vuelve a intentar.';
      return;
    }
    if (data && data.session) return; // sin confirmación: entra directo
    APP.innerHTML = `<div class="login">${LOGO_SVG}<h1 style="margin-top:14px">Revisa tu correo</h1>
    <p class="muted">Te mandamos un enlace a <b>${esc(mail)}</b> para confirmar tu cuenta. Ábrelo y entras directo a llenar tu ficha. Si no lo ves, revisa la carpeta de spam.</p>
    <button class="ghost" id="rOk" style="width:100%;margin-top:10px">Ya lo confirmé, entrar</button></div>`;
    $('#rOk').onclick = () => { VER_LOGIN = true; vLogin(); };
  };
}
async function unirseSiHayInvitacion() {
  const md = (S.user && S.user.user_metadata) || {};
  const inv = md.au21_inv || INV, nom = md.nombre || '';
  if (!inv) return 'sin';
  const { error } = await sb.rpc('au21_unirse', { p_codigo: inv, p_nombre: nom || (S.user.email || '').split('@')[0] });
  if (error) return /invitacion_invalida/.test(error.message || '') ? 'invalida' : 'error';
  try { localStorage.removeItem('au21_inv'); } catch (e) {}
  return 'ok';
}
function vOlvido(correo) {
  renderFn = null;
  APP.innerHTML = `<div class="login"><button class="ghost sm" id="oBack" style="display:flex;width:max-content;margin-bottom:22px">← Volver</button>${LOGO_SVG}
  <h1 style="margin-top:14px">Clave nueva</h1><p class="muted">Escribe tu correo y te mandamos un enlace para poner una clave nueva.</p>
  <form id="fOlv"><label class="f"><span>Correo</span><input class="t" id="oEmail" type="email" autocomplete="username" required value="${esc(correo || '')}"></label>
  <button class="cta" id="oBtn">Enviar enlace<span>→</span></button><p class="err" id="oErr"></p><p class="muted" id="oOk"></p></form></div>`;
  $('#oBack').onclick = () => { VER_LOGIN = true; vLogin(); };
  $('#fOlv').onsubmit = async e => {
    e.preventDefault(); const b = $('#oBtn'); b.disabled = true; $('#oErr').textContent = ''; $('#oOk').textContent = '';
    const { error } = await sb.auth.resetPasswordForEmail($('#oEmail').value.trim(), { redirectTo: location.origin + location.pathname });
    b.disabled = false;
    if (!error) { $('#oOk').textContent = 'Listo. Si ese correo tiene cuenta, te llega un enlace en unos minutos. Revisa también la carpeta de spam. Abre el enlace en este mismo equipo.'; return; }
    const m = error.message || '';
    $('#oErr').textContent = /rate|seconds|too many/i.test(m) ? 'Ya se pidió un enlace hace poco. Espera unos minutos y vuelve a intentar.'
      : /not authorized|authorized/i.test(m) ? 'Este correo no puede recibir el enlace. Si eres jugador, pídele una clave nueva a tu entrenador.'
      : 'No se pudo enviar el enlace. Revisa tu conexión y vuelve a intentar.';
  };
}
function vNuevaClave() {
  renderFn = null;
  APP.innerHTML = `<div class="login">${LOGO_SVG}
  <h1 style="margin-top:14px">Pon tu clave nueva</h1><p class="muted">Mínimo 8 caracteres. Con esta clave entras desde ahora.</p>
  <form id="fNc"><input type="email" autocomplete="username" value="${esc((S.user && S.user.email) || '')}" hidden>
  <label class="f"><span>Clave nueva</span><input class="t" id="nc1" type="password" autocomplete="new-password" minlength="8" required></label>
  <label class="f"><span>Repite la clave</span><input class="t" id="nc2" type="password" autocomplete="new-password" minlength="8" required></label>
  <button class="cta" id="ncBtn">Guardar clave<span>→</span></button><p class="err" id="ncErr"></p></form></div>`;
  $('#fNc').onsubmit = async e => {
    e.preventDefault(); const c1 = $('#nc1').value, c2 = $('#nc2').value;
    if (c1.length < 8) return $('#ncErr').textContent = 'La clave necesita al menos 8 caracteres.';
    if (c1 !== c2) return $('#ncErr').textContent = 'Las dos claves no coinciden.';
    const b = $('#ncBtn'); b.disabled = true; $('#ncErr').textContent = '';
    const { error } = await sb.auth.updateUser({ password: c1 });
    b.disabled = false;
    if (error) { $('#ncErr').textContent = /different|same/i.test(error.message || '') ? 'Esa es tu clave actual. Elige otra.' : /weak|short/i.test(error.message || '') ? 'Esa clave es muy débil. Prueba con otra más larga.' : 'No se pudo guardar. Pide un enlace nuevo y vuelve a intentar.'; return; }
    RECUP = false;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    try {
      S.perfil = await cargarPerfil();
      if (!S.perfil || !S.perfil.activo) return salirCon('Clave guardada, pero esta cuenta no está activa en AU21 Performance.');
      route();
    } catch (e) { vLogin('Clave guardada. Entra con tu correo y la clave nueva.'); }
  };
}
async function cargarPerfil() {
  const { data, error } = await sb.from('au21_perfiles').select('*').eq('id', S.user.id).maybeSingle();
  if (error) throw error;
  return data;
}
// No llamar a Supabase dentro del callback: supabase-js retiene un candado y se queda colgado (pasa al renovar la sesión).
sb.auth.onAuthStateChange((ev, session) => { setTimeout(() => alCambiarSesion(ev, session), 0); });
let MSG_SALIDA = '';
async function salirCon(msg) { MSG_SALIDA = msg; await sb.auth.signOut(); vLogin(msg); }
async function alCambiarSesion(ev, session) {
  if (!session) { S.user = null; S.perfil = null; const m = MSG_SALIDA; MSG_SALIDA = ''; VER_LOGIN = !!m; try { history.replaceState(null, '', location.pathname); } catch (e) {} return vLogin(m || undefined); }
  if (ev === 'PASSWORD_RECOVERY' || RECUP) { RECUP = true; S.user = session.user; S.perfil = null; return vNuevaClave(); }
  if (S.user && S.user.id === session.user.id && S.perfil) return;
  S.user = session.user;
  try {
    S.perfil = await cargarPerfil();
    if (!S.perfil) {
      const u = await unirseSiHayInvitacion();
      if (u === 'ok') S.perfil = await cargarPerfil();
      else if (u === 'invalida') return salirCon('Tu enlace de invitación ya no sirve. Pídele uno nuevo a tu entrenador.');
      else if (u === 'error') throw new Error('unirse');
    }
    if (!S.perfil || !S.perfil.activo) return salirCon('Esta cuenta no está activa en AU21 Performance. Pídele a tu entrenador tu enlace de invitación.');
    if (location.search) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
    route();
  } catch (e) { vLogin('No se pudo cargar tu perfil. Revisa tu conexión.'); }
}

/* ---------- ficha (primer ingreso del jugador) ---------- */
function pFicha() {
  const p = S.perfil, f = p.ficha || {};
  renderFn = null;
  const opt = (id, arr, v) => `<select class="t" id="${id}">${arr.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  APP.innerHTML = `<header class="top"><span class="brand">AU21 Performance</span><span class="id">${esc(p.codigo || '')}</span></header><main>
  <h2 style="font-size:26px">Bienvenido, ${esc(p.nombre)}</h2><p class="muted">Paso 1: tu ficha. Lo llenas una sola vez y tu entrenador lo usa para armar tu plan.</p>
  <form id="fF">
  <div class="row2"><label class="f"><span>Fecha de nacimiento</span><input class="t" id="fNac" type="date" required value="${esc(p.fecha_nac || '')}"></label>
  <label class="f"><span>Teléfono / WhatsApp</span><input class="t" id="fTel" type="tel" required value="${esc(p.telefono || '')}"></label></div>
  <label class="f"><span>Ciudad y estado</span><input class="t" id="fCiu" required value="${esc(p.ciudad || '')}"></label>
  <div class="row2"><label class="f"><span>Peso (kg)</span><input class="t" id="fPeso" inputmode="decimal" required value="${esc(p.peso_kg || '')}"></label>
  <label class="f"><span>Altura (cm)</span><input class="t" id="fAlt" inputmode="decimal" required value="${esc(p.altura_cm || '')}"></label></div>
  <div class="row2"><label class="f"><span>Posición</span>${opt('fPos', ['Portero', 'Central', 'Lateral', 'Mediocentro defensivo', 'Mediocentro', 'Mediapunta', 'Extremo', 'Delantero'], p.posicion)}</label>
  <label class="f"><span>Pierna dominante</span>${opt('fPie', ['Derecha', 'Izquierda', 'Ambas'], p.pie)}</label></div>
  <label class="f"><span>Club actual y categoría</span><input class="t" id="fClub" required value="${esc(p.club || '')}"></label>
  <label class="f"><span>Nivel competitivo</span>${opt('fNiv', ['Formativo', 'Amateur', 'Semiprofesional', 'Profesional'], f.nivel)}</label>
  <label class="f"><span>¿Dónde y con qué puedes entrenar?</span><textarea class="t" id="fRec" placeholder="Ej. cancha de grama, gym del barrio, conos y bandas">${esc(f.recursos || '')}</textarea></label>
  <label class="f"><span>Lesiones en los últimos 2 años</span><textarea class="t" id="fLes" placeholder="Qué, cuándo y cuánto tiempo estuviste fuera">${esc(f.lesiones || '')}</textarea></label>
  <label class="f"><span>Molestias actuales o zonas a cuidar</span><textarea class="t" id="fMol">${esc(f.molestias || '')}</textarea></label>
  <label class="f"><span>¿Qué quieres mejorar?</span><input class="t" id="fObj" value="${esc(f.objetivos || '')}" placeholder="Ej. velocidad y resistencia"></label>
  <label class="f"><span>Si eres menor de 18: nombre y teléfono de tu representante</span><input class="t" id="fRep" value="${esc(f.representante || '')}"></label>
  <label class="chk"><input type="checkbox" id="fCon" ${p.consent_datos ? 'checked' : ''} required><span>Autorizo que mis datos y videos se usen para mi entrenamiento en AU21 Performance.</span></label>
  <label class="f"><span>¿Autorizas usar tus resultados y videos para promocionar el programa?</span>${opt('fPro', ['No', 'Sí, con mi nombre', 'Sí, sin mi nombre'], { no: 'No', nombre: 'Sí, con mi nombre', anonimo: 'Sí, sin mi nombre' }[p.consent_promo])}</label>
  <button class="cta" id="fBtn">Guardar mi ficha<span>→</span></button><p class="err" id="fErr"></p></form></main>`;
  $('#fF').onsubmit = async e => {
    e.preventDefault(); const b = $('#fBtn'); b.disabled = true;
    const n = v => { const x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; };
    const promo = { 'No': 'no', 'Sí, con mi nombre': 'nombre', 'Sí, sin mi nombre': 'anonimo' }[$('#fPro').value];
    const upd = { fecha_nac: $('#fNac').value || null, telefono: $('#fTel').value.trim(), ciudad: $('#fCiu').value.trim(), peso_kg: n($('#fPeso').value), altura_cm: n($('#fAlt').value), posicion: $('#fPos').value, pie: $('#fPie').value, club: $('#fClub').value.trim(),
      ficha: { nivel: $('#fNiv').value, recursos: $('#fRec').value.trim(), lesiones: $('#fLes').value.trim(), molestias: $('#fMol').value.trim(), objetivos: $('#fObj').value.trim(), representante: $('#fRep').value.trim() },
      consent_datos: $('#fCon').checked, consent_promo: promo, ficha_completa: true };
    const { data, error } = await sb.from('au21_perfiles').update(upd).eq('id', S.user.id).select().single();
    b.disabled = false;
    if (error) { $('#fErr').textContent = 'No se pudo guardar. Revisa los datos y tu conexión.'; return; }
    S.perfil = data; go('hoy');
  };
}

/* ======================= JUGADOR ======================= */
async function ultimoControl(uid) {
  const { data } = await sb.from('au21_controles').select('*').eq('jugador', uid).order('fecha', { ascending: false }).order('created_at', { ascending: false }).limit(1);
  return data?.[0] || null;
}
async function pHoy() {
  renderFn = pHoy;
  const uid = S.user.id, d7 = addD(hoy(), -6);
  const [uc, c7, pl, ms] = await Promise.all([
    ultimoControl(uid),
    sb.from('au21_controles').select('fecha,carga').eq('jugador', uid).gte('fecha', d7),
    sb.from('au21_plan').select('*').eq('jugador', uid).eq('fecha', hoy()),
    sb.from('au21_mensajes').select('*').eq('jugador', uid).neq('autor', uid).order('created_at', { ascending: false }).limit(1)
  ]);
  const hoyC = uc && uc.fecha === hoy() ? uc : null, v = nucleo(hoyC);
  const carga7 = (c7.data || []).reduce((s, x) => s + (x.carga || 0), 0);
  const dias = new Set((c7.data || []).map(x => x.fecha)).size;
  const ses = pl.data?.[0], msg = ms.data?.[0];
  const sinLeer = msg && !msg.leido;
  draw(`<div class="hi"><h2>Hola, ${esc(S.perfil.nombre.split(' ')[0])}</h2><span style="display:flex;gap:8px;align-items:center"><span class="id">${esc(S.perfil.codigo || '')}</span><a class="ibtn" href="#chat" aria-label="Mensajes del entrenador"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#eaf3ec" stroke-width="1.8"><path d="M4 5h16v11H9l-5 4z"/></svg>${sinLeer ? '<i></i>' : ''}</a></span></div>
  <div class="core">${gauge(v)}<div class="n"><strong>${v ?? '–'}</strong><span>Núcleo de hoy</span></div></div>
  <p class="verdict" style="color:${col(v)}">${verdict(v)}</p>
  <div class="tiles"><div class="tile"><small>Sueño</small><b>${hoyC ? num(hoyC.horas_sueno) + ' h' : '–'}</b></div><div class="tile"><small>Carga 7 días</small><b>${carga7.toLocaleString('es')}</b></div><div class="tile"><small>Controles 7 días</small><b>${dias} de 7</b></div></div>
  ${msg ? `<a class="card" href="#chat" style="display:block;color:inherit;text-decoration:none"><h3>Mensaje del entrenador</h3><p>${esc(msg.texto.slice(0, 160))}</p></a>` : ''}
  ${ses ? `<a class="cta" href="#plan">Tu sesión de hoy: ${esc(ses.titulo)}<span>${(ses.hechos || []).length} de ${(ses.items || []).length}</span></a>` : `<a class="cta alt" href="#plan">Ver mi semana<span>Plan</span></a>`}
  ${hoyC ? '' : '<a class="cta" href="#control">Hacer el control de hoy<span>30 s</span></a>'}
  <a class="cta alt" href="#tests">Grabar un test<span>Tests</span></a>
  <a class="cta alt" href="#prog">Mi progreso<span>→</span></a>`);
}

let PSEL = null;
async function pPlan() {
  renderFn = pPlan;
  const uid = S.user.id, l = lunes(hoy()), dom = addD(l, 6);
  if (!PSEL) PSEL = hoy();
  const [{ data: pl }, { data: ej }] = await Promise.all([
    sb.from('au21_plan').select('*').eq('jugador', uid).gte('fecha', l).lte('fecha', dom).order('created_at'),
    sb.from('au21_ejercicios').select('id,nombre,video_path')
  ]);
  const vid = {}; (ej || []).forEach(x => { if (x.video_path) { vid[x.id] = x.video_path; vid['n:' + x.nombre] = x.video_path; } });
  const kcol = { fue: 'var(--cone)', cam: 'var(--ok)', vel: 'var(--mid)', rec: 'var(--soft)', par: 'var(--chalk)', des: 'var(--dim)' };
  const week = [...Array(7)].map((_, i) => addD(l, i));
  const del = (pl || []).filter(x => x.fecha === PSEL);
  draw(`<div class="hi"><h2>Mi plan</h2><span class="id">Semana del ${parseD(l).getDate()}</span></div>
  <div class="week">${week.map((d, i) => { const s = (pl || []).find(x => x.fecha === d); return `<button data-dia="${d}" aria-pressed="${d === PSEL}">${DIAS[i]}<b>${parseD(d).getDate()}</b><i style="background:${s ? kcol[s.tipo] : 'transparent'}"></i></button>`; }).join('')}</div>
  ${del.length ? del.map(s => { const it = s.items || [], hc = s.hechos || []; return `<div class="card" style="margin-top:0"><h3>${esc(s.titulo)}</h3><p>${[s.md, s.rpe_obj != null ? 'RPE objetivo ' + s.rpe_obj + ' de 10' : ''].filter(Boolean).join(' · ')}</p>${s.nota ? `<p>${esc(s.nota)}</p>` : ''}<div class="prog"><i style="width:${it.length ? hc.length / it.length * 100 : 0}%"></i></div></div>
    ${it.map((e, i) => { const vp = vid[e.id] || vid['n:' + e.nombre]; return `<div class="ex"><button class="th" ${vp ? `data-vp="${esc(vp)}" aria-label="Ver demostración de ${esc(e.nombre)}"` : 'disabled aria-label="Sin video de demostración"'}>${play}</button><span><b>${esc(e.nombre)}</b><small>${esc(e.dosis || '')}</small><br><a class="tk" href="#grabar/tec:${encodeURIComponent(e.nombre)}" style="display:inline-block;text-decoration:none">Mandar video de técnica</a></span><button class="dn" data-ses="${s.id}" data-i="${i}" aria-pressed="${hc.includes(i)}" aria-label="Hecho: ${esc(e.nombre)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${hc.includes(i) ? '#06140e' : '#6f8a7c'}" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg></button></div>`; }).join('')}`; }).join('') + (PSEL === hoy() ? '<a class="cta" href="#control">Terminar y hacer el control<span>→</span></a>' : '')
  : `<div class="empty">No hay sesión asignada para este día.</div>`}`);
  $('#main').onclick = async e => {
    const dd = e.target.closest('[data-dia]'); if (dd) { PSEL = dd.dataset.dia; return pPlan(); }
    const vp = e.target.closest('[data-vp]'); if (vp) return verVideo(vp.dataset.vp);
    const dn = e.target.closest('[data-ses]'); if (dn) {
      const s = pl.find(x => x.id === dn.dataset.ses), i = +dn.dataset.i;
      const hc = new Set(s.hechos || []); hc.has(i) ? hc.delete(i) : hc.add(i);
      const arr = [...hc].sort((a, b) => a - b);
      const { error } = await sb.from('au21_plan').update({ hechos: arr }).eq('id', s.id);
      if (error) return toast('No se pudo guardar', false);
      return pPlan();
    }
  };
}

function pReloj() { renderFn = pReloj; draw(vReloj()); $('#main').onclick = relojClick; if (R.rm !== 'cro') setTimeout(paint); }

const CF = { act: 'Entreno club', min: 75, rpe: 6, sh: 7.5, w: { s: 3, f: 3, d: 3, e: 3 }, mol: false };
function pControl() {
  renderFn = null;
  const w = CF.w, ch = (k, lab, lo, hi) => `<div class="lbl"><span>${lab}</span><em>${lo} · ${hi}</em></div><div class="chips" data-k="${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-pressed="${w[k] === n}">${n}</button>`).join('')}</div>`;
  const nuc = () => nucleo({ calidad_sueno: w.s, fatiga: w.f, dolor: w.d, estres: w.e, horas_sueno: CF.sh });
  draw(`<div class="hi"><h2>Control de hoy</h2><span class="id" id="mini">Núcleo ${nuc()}</span></div>
  <form id="fC"><label class="f" style="margin-top:0"><span>Fecha</span><input class="t" type="date" id="cFecha" value="${hoy()}" max="${hoy()}"></label>
  <div class="lbl"><span>Actividad</span></div>
  <div class="chips c3" data-k="act">${['Entreno club', 'Partido', 'Mi plan', 'Gym', 'Descanso', 'Otro'].map(a => `<button type="button" data-v="${a}" aria-pressed="${CF.act === a}">${a}</button>`).join('')}</div>
  <div class="lbl"><label for="cMin">Duración</label><em id="oMin">${CF.min} min</em></div><input id="cMin" type="range" min="0" max="180" step="5" value="${CF.min}">
  <div id="wJug" ${CF.act === 'Partido' ? '' : 'hidden'}><label class="f"><span>Minutos jugados</span><input class="t" id="cJug" inputmode="numeric"></label></div>
  <div class="lbl"><label for="cRpe">Qué tan duro fue (RPE)</label><em id="oRpe">${CF.rpe} de 10</em></div><input id="cRpe" type="range" min="0" max="10" value="${CF.rpe}">
  <div class="lbl"><label for="cSh">Horas de sueño</label><em id="oSh">${CF.sh} h</em></div><input id="cSh" type="range" min="3" max="12" step="0.5" value="${CF.sh}">
  ${ch('s', 'Calidad del sueño', '1 mala', '5 excelente')}${ch('f', 'Fatiga', '1 nada', '5 mucha')}${ch('d', 'Dolor muscular', '1 nada', '5 mucho')}${ch('e', 'Estrés', '1 nada', '5 mucho')}
  <label class="chk"><input type="checkbox" id="cMol" ${CF.mol ? 'checked' : ''}><span>Tengo alguna molestia o dolor</span></label>
  <div id="wMol" ${CF.mol ? '' : 'hidden'}><div class="row2"><label class="f"><span>Zona</span><input class="t" id="cZona" placeholder="Ej. isquio derecho"></label><label class="f"><span>Intensidad 0-10</span><input class="t" id="cInt" inputmode="numeric"></label></div></div>
  <label class="f"><span>Comentario (opcional)</span><textarea class="t" id="cCom"></textarea></label>
  <div class="card" id="carga"><h3>Carga de la sesión: ${CF.rpe * CF.min}</h3><p>RPE por minutos. Tu entrenador la ve al instante.</p></div>
  <button class="cta" id="cBtn">Enviar control<span>→</span></button><p class="err" id="cErr"></p></form>`);
  const upC = () => { $('#carga h3').textContent = 'Carga de la sesión: ' + CF.rpe * CF.min; $('#mini').textContent = 'Núcleo ' + nuc(); };
  $('#main').onclick = e => {
    const b = e.target.closest('.chips button'); if (!b) return;
    const k = b.parentElement.dataset.k;
    if (k === 'act') { CF.act = b.dataset.v; $('#wJug').hidden = CF.act !== 'Partido'; if (CF.act === 'Descanso') { CF.min = 0; CF.rpe = 0; $('#cMin').value = 0; $('#cRpe').value = 0; $('#oMin').textContent = '0 min'; $('#oRpe').textContent = '0 de 10'; } }
    else w[k] = +b.dataset.v;
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); upC();
  };
  $('#main').oninput = e => {
    const id = e.target.id;
    if (id === 'cMin') { CF.min = +e.target.value; $('#oMin').textContent = CF.min + ' min'; }
    if (id === 'cRpe') { CF.rpe = +e.target.value; $('#oRpe').textContent = CF.rpe + ' de 10'; }
    if (id === 'cSh') { CF.sh = +e.target.value; $('#oSh').textContent = CF.sh + ' h'; }
    if (id === 'cMol') { CF.mol = e.target.checked; $('#wMol').hidden = !CF.mol; }
    upC();
  };
  $('#fC').onsubmit = async e => {
    e.preventDefault(); const b = $('#cBtn'); b.disabled = true;
    const ii = v => { const x = parseInt(v, 10); return isNaN(x) ? null : x; };
    const row = { fecha: $('#cFecha').value || hoy(), actividad: CF.act, duracion_min: CF.min, minutos_jugados: CF.act === 'Partido' ? ii($('#cJug').value) : null, rpe: CF.rpe, horas_sueno: CF.sh, calidad_sueno: w.s, fatiga: w.f, dolor: w.d, estres: w.e, molestia: CF.mol, zona: CF.mol ? $('#cZona').value.trim() || null : null, intensidad_molestia: CF.mol ? ii($('#cInt').value) : null, comentario: $('#cCom').value.trim() || null };
    const { error } = await sb.from('au21_controles').insert(row);
    b.disabled = false;
    if (error) { $('#cErr').textContent = 'No se pudo enviar. Revisa tu conexión.'; return; }
    CF.mol = false; go('hoy');
  };
}

let TSEL = 'cmj';
async function pTests() {
  renderFn = pTests;
  const { data: vs } = await sb.from('au21_videos').select('id,tipo,test,ejercicio,created_at,revisado,path').eq('jugador', S.user.id).order('created_at', { ascending: false }).limit(20);
  const d = TESTS[TSEL];
  draw(`<div class="hi"><h2>Tests</h2><span class="id">Grabar</span></div>
  <div class="pills">${['cmj', 'spr', 'cod', 'ift'].map(k => `<button data-t="${k}" aria-pressed="${TSEL === k}">${TESTS[k].n}</button>`).join('')}</div>
  <div class="card"><h3>${d.n}</h3><p>${esc(d.h)}</p><ul class="checks">${d.ck.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
  <a class="cta" href="#grabar/${TSEL}">Abrir cámara con guía<span>→</span></a>
  <label class="cta alt" style="position:relative">Elegir un video ya grabado<span>Galería</span><input type="file" accept="video/*" id="tFile" style="position:absolute;inset:0;opacity:0"></label>
  <div id="tUp"></div>
  <h3 style="margin-top:22px;font-size:18px">Mis videos</h3>
  <div class="rows">${(vs || []).map(v => `<button class="rowc" data-vp="${esc(v.path)}"><span><b>${esc(v.tipo === 'test' ? TESTS[v.test]?.n || 'Test' : 'Técnica: ' + (v.ejercicio || ''))}</b><small>${hora(v.created_at)}</small></span><span class="pill" style="background:${v.revisado ? '#4fd18b22' : '#f2c94c22'};color:${v.revisado ? 'var(--ok)' : 'var(--mid)'}">${v.revisado ? 'Revisado' : 'Por revisar'}</span></button>`).join('') || '<p class="muted">Todavía no has subido videos.</p>'}</div>`);
  $('#main').onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { TSEL = t.dataset.t; return pTests(); }
    const vp = e.target.closest('[data-vp]'); if (vp) verVideo(vp.dataset.vp);
  };
  $('#tFile').onchange = e => { const f = e.target.files[0]; if (f) subirFlujo(f, { tipo: 'test', test: TSEL }, $('#tUp')); };
}

/* cámara con guía */
let STREAM = null;
function pararCam() { if (STREAM) { STREAM.getTracks().forEach(t => t.stop()); STREAM = null; } }
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#grabar')) pararCam(); });
async function pGrabar(arg) {
  renderFn = null;
  let tipo = 'test', test = arg, ejer = null;
  if (arg.startsWith('tec:')) { tipo = 'tecnica'; test = 'tec'; ejer = decodeURIComponent(arg.slice(4)); }
  if (!TESTS[test]) test = 'cmj';
  const d = TESTS[test];
  draw(`<div class="hi"><h2>${esc(tipo === 'tecnica' ? 'Técnica: ' + ejer : d.n)}</h2><a class="ghost sm" href="#${tipo === 'tecnica' ? 'plan' : 'tests'}">Volver</a></div>
  <div class="visor" id="visor"><video id="cam" playsinline muted autoplay></video>${overlay(test)}<span class="tag">${esc(d.h)}</span><span class="rec" id="recT" hidden><i></i><span id="recS">0:00</span></span><div class="msg" id="camMsg">Abriendo la cámara…</div></div>
  <button class="recbtn" id="recB" aria-label="Grabar" disabled></button>
  <p class="muted" style="text-align:center">Máximo ${fmt(d.max)}. El video se guarda en calidad liviana para que suba rápido.</p>
  <div id="gUp"></div>`);
  const v = $('#cam');
  try {
    const hi = test !== 'ift';
    STREAM = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: hi ? 1280 : 640 }, height: { ideal: hi ? 720 : 360 } }, audio: test === 'ift' });
    v.srcObject = STREAM; await v.play().catch(() => {});
    $('#camMsg').hidden = true; $('#recB').disabled = false;
  } catch (e) {
    $('#camMsg').innerHTML = 'No se pudo abrir la cámara. Dale permiso en el navegador, o vuelve y elige un video de la galería.';
    return;
  }
  let rec = null, chunks = [], t0 = 0, iv = null;
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  const stop = () => { if (rec && rec.state !== 'inactive') rec.stop(); clearInterval(iv); $('#recB').classList.remove('on'); $('#recT').hidden = true; };
  $('#recB').onclick = () => {
    if (rec && rec.state === 'recording') return stop();
    chunks = [];
    try { rec = new MediaRecorder(STREAM, { mimeType: mime || undefined, videoBitsPerSecond: d.br }); } catch (e) { return toast('Este teléfono no permite grabar desde la app. Graba con la cámara y elige el video de la galería.', false); }
    rec.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
    rec.onstop = () => {
      const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
      const blob = new Blob(chunks, { type });
      pararCam(); v.srcObject = null; v.src = URL.createObjectURL(blob); v.muted = true; v.loop = true; v.play().catch(() => {});
      $('#recB').hidden = true;
      subirFlujo(blob, { tipo, test: tipo === 'test' ? test : null, ejercicio: ejer }, $('#gUp'));
    };
    rec.start(1000); t0 = Date.now(); $('#recB').classList.add('on'); $('#recT').hidden = false; beep(880, .1);
    iv = setInterval(() => { const s = (Date.now() - t0) / 1000; $('#recS').textContent = fmt(s); if (s >= d.max) stop(); }, 250);
  };
}

/* reduce un video grande volviéndolo a grabar a menor calidad */
function comprimir(file, onProg) {
  return new Promise((res, rej) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(file);
    v.onloadedmetadata = () => {
      const sc = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(v.videoWidth * sc / 2) * 2; cv.height = Math.round(v.videoHeight * sc / 2) * 2;
      const cx = cv.getContext('2d'); const st = cv.captureStream(30);
      const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
      if (!mime) return rej(new Error('sin MediaRecorder'));
      const br = Math.min(2000000, Math.floor((40 * 8 * 1024 * 1024) / Math.max(v.duration, 1)));
      const mr = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: br }); const ch = [];
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = () => res(new Blob(ch, { type: mime.split(';')[0] }));
      const loop = () => { if (v.ended || v.paused) return; cx.drawImage(v, 0, 0, cv.width, cv.height); onProg(v.currentTime / v.duration); requestAnimationFrame(loop); };
      v.onended = () => mr.stop();
      mr.start(1000); v.play().then(loop).catch(rej);
    };
    v.onerror = () => rej(new Error('video ilegible'));
  });
}
async function subirFlujo(blob, meta, box) {
  const d = TESTS[meta.test || 'tec'] || TESTS.tec;
  box.innerHTML = `<div class="card"><h3 id="uT">Preparando video…</h3><p id="uS">${(blob.size / 1048576).toFixed(1)} MB</p><div class="prog ind" id="uP"><i></i></div></div>`;
  try {
    if (blob.size > MAX_BYTES) {
      $('#uT').textContent = 'Reduciendo el tamaño del video'; $('#uS').textContent = 'Deja la pantalla encendida. Tarda lo mismo que dura el video.';
      $('#uP').classList.remove('ind');
      blob = await comprimir(blob, p => { const i = $('#uP i'); if (i) i.style.width = Math.round(p * 100) + '%'; });
      if (blob.size > MAX_BYTES) throw new Error('grande');
    }
    $('#uP').classList.add('ind'); $('#uT').textContent = 'Subiendo…'; $('#uS').textContent = (blob.size / 1048576).toFixed(1) + ' MB';
    const ext = /mp4/.test(blob.type) ? 'mp4' : /quicktime/.test(blob.type) ? 'mov' : 'webm';
    const path = `${S.user.id}/${crypto.randomUUID()}.${ext}`;
    const { error: ue } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'video/mp4', upsert: false });
    if (ue) throw ue;
    const { data: vr, error: ve } = await sb.from('au21_videos').insert({ tipo: meta.tipo, test: meta.test, ejercicio: meta.ejercicio || null, path, tamano_bytes: blob.size }).select().single();
    if (ve) throw ve;
    box.innerHTML = `<div class="card"><h3 style="color:var(--ok)">Video subido</h3><p>Tu entrenador ya lo puede revisar.</p></div>
    ${d.vals.length ? `<form id="vF" class="card"><h3>Tus marcas (opcional)</h3><p>Si mediste el resultado, escríbelo. Tu entrenador lo confirma con el video.</p>${d.vals.map(([k, l]) => `<label class="f"><span>${l}</span><input class="t" inputmode="decimal" data-val="${k}"></label>`).join('')}<button class="cta">Guardar marcas<span>→</span></button></form>` : ''}`;
    const vf = $('#vF');
    if (vf) vf.onsubmit = async e => {
      e.preventDefault();
      const rows = [...vf.querySelectorAll('[data-val]')].map(i => ({ test: i.dataset.val, valor: parseFloat(i.value.replace(',', '.')) })).filter(r => !isNaN(r.valor)).map(r => ({ ...r, jugador: S.user.id, video_id: vr.id, fuente: 'jugador' }));
      if (!rows.length) return;
      const { error } = await sb.from('au21_tests').insert(rows);
      vf.innerHTML = error ? '<p class="err">No se pudieron guardar las marcas.</p>' : '<p class="okmsg">Marcas guardadas.</p>';
    };
  } catch (e) {
    console.error(e);
    box.innerHTML = `<div class="card"><h3 style="color:var(--bad)">No se pudo subir</h3><p>${e.message === 'grande' ? 'El video sigue pasando de 50 MB. Grábalo más corto.' : 'Revisa tu conexión e intenta otra vez.'}</p></div>`;
  }
}

function progresoTests(tests) {
  const by = {};
  (tests || []).forEach(t => { (by[t.test] = by[t.test] || []).push(t); });
  Object.values(by).forEach(a => a.sort((x, y) => x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : x.id - y.id));
  return by;
}
function radar(by) {
  const ax = [['Aceleración', ['spr10']], ['Velocidad', ['spr30']], ['Cambio de dirección', ['cod_d', 'cod_i']], ['Potencia', ['cmj']], ['Resistencia', ['ift']]];
  const val = ks => { const r = ks.map(k => by[k] && by[k].length ? (MENOR[k] ? by[k][0].valor / by[k].at(-1).valor : by[k].at(-1).valor / by[k][0].valor) : null).filter(x => x != null); return r.length ? r.reduce((a, b) => a + b) / r.length : null; };
  const b = ax.map(() => .6), a = ax.map(([, ks]) => { const r = val(ks); return r == null ? .6 : Math.max(.25, Math.min(1, .6 * (1 + (r - 1) * 4))); });
  const pt = (i, v) => { const g = -Math.PI / 2 + i * 2 * Math.PI / 5; return [150 + Math.cos(g) * 105 * v, 140 + Math.sin(g) * 105 * v]; };
  const poly = arr => arr.map((v, i) => pt(i, v).join(',')).join(' ');
  return `<svg viewBox="0 0 300 290" role="img" aria-label="Huella atlética: primera evaluación frente a la última">${[.33, .66, 1].map(r => `<polygon points="${poly([r, r, r, r, r])}" fill="none" stroke="#24493a"/>`).join('')}<polygon points="${poly(b)}" fill="#9fb8aa22" stroke="#9fb8aa" stroke-dasharray="4 3"/><polygon points="${poly(a)}" fill="#ff6a1f33" stroke="#ff6a1f" stroke-width="2"/>${ax.map(([t], i) => { const [x, y] = pt(i, 1.2); return `<text x="${x}" y="${y}" fill="#eaf3ec" font-size="12" text-anchor="middle" font-family="Barlow">${t}</text>`; }).join('')}</svg>`;
}
function filasTests(by) {
  return Object.keys(TNOM).filter(k => by[k]).map(k => { const a = by[k], f = a[0].valor, l = a.at(-1).valor, dlt = l - f, mejor = MENOR[k] ? dlt < 0 : dlt > 0;
    return `<div class="rowc"><span><b>${TNOM[k]}</b><small>${a.length > 1 ? `${num(f, 2)} a ${num(l, 2)}` : `${num(l, 2)}, primera marca`}</small></span><span class="${mejor ? 'good' : 'muted'}">${a.length > 1 ? (dlt > 0 ? '+' : '') + num(dlt, 2) : ''}</span></div>`; }).join('');
}
async function pProg() {
  renderFn = pProg;
  const { data: t } = await sb.from('au21_tests').select('*').eq('jugador', S.user.id);
  const by = progresoTests(t);
  draw(`<div class="hi"><h2>Mi progreso</h2><a class="ghost sm" href="#hoy">Volver</a></div>
  ${(t || []).length ? `<div class="radar">${radar(by)}</div><p class="muted" style="text-align:center;margin:0">Gris: tu primera evaluación. Naranja: la última.</p><div class="rows">${filasTests(by)}</div>` : '<div class="empty">Cuando tu entrenador registre tus tests, aquí verás cómo mejoras.</div>'}`);
}

async function pChat() {
  renderFn = pChat;
  const uid = S.user.id;
  const { data: ms } = await sb.from('au21_mensajes').select('*').eq('jugador', uid).order('created_at');
  const vids = await videosDe(ms);
  draw(`<div class="hi"><h2>Mi entrenador</h2><a class="ghost sm" href="#hoy">Volver</a></div>${hiloHtml(ms, uid, vids)}`);
  bindHilo(uid);
  const noLeidos = (ms || []).filter(m => m.autor !== uid && !m.leido).map(m => m.id);
  if (noLeidos.length) sb.from('au21_mensajes').update({ leido: true }).in('id', noLeidos).then(() => {});
}
async function videosDe(ms) {
  const ids = [...new Set((ms || []).map(m => m.video_id).filter(Boolean))];
  if (!ids.length) return {};
  const { data } = await sb.from('au21_videos').select('id,path,test,ejercicio,tipo').in('id', ids);
  const o = {}; (data || []).forEach(v => { o[v.id] = v; }); return o;
}
function hiloHtml(ms, jugador, vids) {
  return `<div class="chat" id="hilo">${(ms || []).map(m => { const v = m.video_id && vids[m.video_id]; return `<div class="msg ${m.autor === S.user.id ? 'yo' : 'otro'}"><small>${hora(m.created_at)}</small>${esc(m.texto)}${v ? `<button class="vn" data-vp="${esc(v.path)}" data-seg="${m.segundo || 0}">${play}${esc(v.tipo === 'test' ? TESTS[v.test]?.n || 'Test' : v.ejercicio || 'Técnica')} · ${fmt(m.segundo || 0)}</button>` : ''}</div>`; }).join('') || '<p class="muted">Todavía no hay mensajes.</p>'}</div>
  <form class="addn" id="fM"><input class="t" id="mIn" placeholder="Escribe un mensaje" aria-label="Mensaje" maxlength="4000"><button class="ghost">Enviar</button></form>`;
}
function bindHilo(jugador) {
  $('#main').onclick = e => { const vp = e.target.closest('[data-vp]'); if (vp) verVideo(vp.dataset.vp, vp.dataset.seg); };
  $('#fM').onsubmit = async e => {
    e.preventDefault(); const t = $('#mIn').value.trim(); if (!t) return;
    const { error } = await sb.from('au21_mensajes').insert({ jugador, texto: t });
    if (error) return toast('No se pudo enviar', false);
    render(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50);
  };
  setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 30);
}

function pPerfil() {
  renderFn = null;
  const p = S.perfil;
  draw(`<div class="hi"><h2>Mi cuenta</h2><span class="id">${esc(p.codigo || (p.rol === 'entrenador' ? 'Entrenador' : ''))}</span></div>
  <div class="card"><h3>${esc(p.nombre)}</h3><p>${esc(S.user.email)}</p></div>
  <form id="fP" class="card"><h3>Cambiar mi clave</h3><label class="f"><span>Nueva clave, mínimo 8 caracteres</span><input class="t" type="password" id="pNew" autocomplete="new-password" minlength="8" required></label><button class="cta">Guardar clave<span>→</span></button><p id="pMsg"></p></form>
  <div class="card"><h3>Instalar en el teléfono</h3><p>En iPhone: botón Compartir y luego Agregar a inicio. En Android: menú del navegador y luego Instalar app.</p></div>
  <button class="cta alt" id="out">Cerrar sesión<span>→</span></button>`);
  $('#fP').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('#pNew').value });
    $('#pMsg').className = error ? 'err' : 'okmsg'; $('#pMsg').textContent = error ? 'No se pudo cambiar. Prueba con otra clave.' : 'Clave cambiada.';
    if (!error) $('#pNew').value = '';
  };
  $('#out').onclick = () => sb.auth.signOut();
}


/* ======================= MOTOR DE PLANIFICACIÓN =======================
   Días MD según los partidos, semáforo diario por jugador y sesión sugerida
   por día y color. El entrenador aprueba antes de que llegue al jugador. */
const dias = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const bienestar = c => c.calidad_sueno + (6 - c.fatiga) + (6 - c.dolor) + (6 - c.estres);
function ratioCarga(cs, ref) {
  ref = ref || hoy();
  const en = (a, b) => cs.filter(c => c.fecha >= a && c.fecha <= b);
  const ag = en(addD(ref, -6), ref).reduce((s, c) => s + (c.carga || 0), 0);
  const cr = en(addD(ref, -27), ref).reduce((s, c) => s + (c.carga || 0), 0) / 4;
  return cr > 0 && cs.some(c => c.fecha <= addD(ref, -14)) ? ag / cr : null;
}
function semaforo(cs, ref) {
  ref = ref || hoy();
  let c = cs.find(x => x.fecha === ref) || null, deAyer = false;
  if (!c) { c = cs.find(x => x.fecha === addD(ref, -1)) || null; deAyer = !!c; }
  if (!c) return { c: 'gris', r: ['Sin control reciente'], mol: false };
  const r = deAyer ? ['Según su control del día anterior'] : []; let lvl = 0;
  const w = bienestar(c), base = cs.filter(x => x.fecha < c.fecha && x.fecha >= addD(c.fecha, -28)).map(bienestar);
  if (base.length >= 5) {
    const m = base.reduce((a, b) => a + b) / base.length, sd = Math.max(1, Math.sqrt(base.reduce((a, b) => a + (b - m) ** 2, 0) / base.length)), z = (w - m) / sd;
    if (z < -2) { lvl = 2; r.push(`Bienestar ${w} de 20, muy por debajo de su media (${num(m)})`); }
    else if (z < -1) { lvl = Math.max(lvl, 1); r.push(`Bienestar ${w} de 20, por debajo de su media (${num(m)})`); }
  } else {
    if (w <= 10) { lvl = 2; r.push(`Bienestar bajo: ${w} de 20`); } else if (w <= 14) { lvl = Math.max(lvl, 1); r.push(`Bienestar regular: ${w} de 20`); }
  }
  const mol = c.molestia && (c.intensidad_molestia == null || c.intensidad_molestia >= 4);
  if (c.molestia && (c.intensidad_molestia ?? 5) >= 6) { lvl = 2; r.push(`Molestia${c.zona ? ' en ' + c.zona : ''} ${c.intensidad_molestia ?? ''}${c.intensidad_molestia != null ? ' de 10' : ''}`.trim()); }
  else if (c.molestia) { lvl = Math.max(lvl, 1); r.push(`Molestia${c.zona ? ' en ' + c.zona : ''}${c.intensidad_molestia != null ? ' ' + c.intensidad_molestia + ' de 10' : ''}`); }
  if (c.dolor >= 5) { lvl = 2; r.push('Dolor muscular 5 de 5'); } else if (c.dolor >= 4) { lvl = Math.max(lvl, 1); r.push('Dolor muscular 4 de 5'); }
  if (Number(c.horas_sueno) < 6) { lvl = Math.max(lvl, 1); r.push(`Durmió ${num(c.horas_sueno)} h`); }
  const a = ratioCarga(cs, c.fecha);
  if (a != null && a > 1.5) { lvl = 2; r.push(`Carga aguda frente a crónica ${num(a, 2)}, muy alta`); }
  else if (a != null && a > 1.3) { lvl = Math.max(lvl, 1); r.push(`Carga aguda frente a crónica ${num(a, 2)}, alta`); }
  else if (a != null && a < 0.8) r.push(`Carga aguda frente a crónica ${num(a, 2)}: viene con poca carga, sube de a poco`);
  return { c: ['verde', 'amarillo', 'rojo'][lvl], r, mol: !!(mol || c.dolor >= 4), w };
}
const SCOL = { verde: 'var(--ok)', amarillo: 'var(--mid)', rojo: 'var(--bad)', gris: 'var(--dim)' };
function mdDe(d, M) {
  if (M.includes(d)) return 'MD';
  const prev = M.filter(m => m < d).at(-1), next = M.find(m => m > d);
  const dp = prev ? dias(prev, d) : 99, dn = next ? dias(d, next) : 99;
  if (prev && next && dias(prev, next) <= 4) return dp === 1 ? 'MD+1' : dn === 1 ? 'MD-1' : 'MD+2';
  if (dp === 1) return 'MD+1';
  if (dp === 2 && dn >= 3) return 'MD+2';
  if (dn <= 5) return 'MD-' + dn;
  return 'SP';
}
const it = (nombre, dosis, x) => ({ nombre, dosis, ...(x || {}) });
const PL = {
  'MD-5': { t: 'Fuerza general', tipo: 'fue', rpe: 6, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Hip thrust', '3 × 10'), it('Sentadilla búlgara', '3 × 8 por pierna, RIR 2'), it('Peso muerto rumano', '3 × 8, RIR 2'), it('Copenhague', '2 × 8 por lado'), it('Plancha lateral', '3 × 30 s por lado')] },
  'MD-4': { t: 'Fuerza y prevención + sprints repetidos', tipo: 'fue', rpe: 7, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Skipping y aceleraciones', '4 × 15 m'), it('Sentadilla búlgara', '3 × 6 por pierna, RIR 2'), it('Peso muerto rumano', '3 × 8, RIR 2'), it('Nordic', '3 × 5, bajada lenta'), it('Copenhague', '2 × 8 por lado'), it('Sprints repetidos (RST)', '', { k: 'rst', int: 1 })] },
  'MD-3': { t: 'Resistencia: pico de la semana', tipo: 'cam', rpe: 8, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Skipping y aceleraciones', '4 × 15 m'), it('HIIT largo', '', { k: 'hl', int: 1 }), it('Intermitente 15-15', '', { k: 'ic', int: 1 }), it('Saltos de tobillo', '3 × 20'), it('Plancha lateral', '3 × 30 s por lado')] },
  'MD-2': { t: 'Velocidad con poco volumen', tipo: 'vel', rpe: 5, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Skipping y aceleraciones', '3 × 15 m'), it('Sprint 10 m', '', { k: 'spr', int: 1 }), it('Saltos al cajón', '3 × 4'), it('Plancha lateral', '2 × 30 s por lado')] },
  'MD-1': { t: 'Activación', tipo: 'vel', rpe: 3, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Skipping y aceleraciones', '3 × 15 m'), it('Sprint 10 m', '3 × 10 m, recuperación completa'), it('Saltos de tobillo', '2 × 15')] },
  'MD+1j': { t: 'Recuperación MD+1', tipo: 'rec', rpe: 2, it: [it('Trote suave', '15 min'), it('Movilidad de cadera y tobillo', '10 min'), it('Plancha lateral', '2 × 30 s por lado')] },
  'MD+1c': { t: 'Compensación', tipo: 'fue', rpe: 7, it: [it('Movilidad de cadera y tobillo', '8 min'), it('Sentadilla búlgara', '3 × 6 por pierna'), it('Nordic', '3 × 5'), it('Intermitente 15-15', '', { k: 'ic2', int: 1 })] },
  'MD+2': { t: 'Descanso', tipo: 'des', rpe: 0, it: [] },
  'REC': { t: 'Recuperación activa', tipo: 'rec', rpe: 2, it: [it('Trote suave', '15 min'), it('Movilidad de cadera y tobillo', '10 min')] },
  'DES': { t: 'Descanso', tipo: 'des', rpe: 0, it: [] },
  'ROJO': { t: 'Recuperación y movilidad', tipo: 'rec', rpe: 2, it: [it('Trote suave', '10 a 15 min, solo si no hay dolor'), it('Movilidad de cadera y tobillo', '10 min'), it('Plancha lateral', '2 × 20 s por lado')] }
};
const SEMANA_SIN_PARTIDO = ['MD-4', 'REC', 'MD-3', 'MD-2', 'MD-4', 'MD-3', 'DES'];
function dosisPersonal(k, by) {
  const vift = by.ift?.at(-1)?.valor, s10 = by.spr10 ? Math.min(...by.spr10.slice(-3).map(t => Number(t.valor))) : null;
  const m = (v, pct, seg) => Math.round(v * pct / 3.6 * seg);
  if (k === 'hl') return vift ? `4 × 3 min a ${num(vift * .9)} km/h (90 % de su 30-15): ${m(vift, .9, 180)} m por repetición, pausa 3 min` : '4 × 3 min a RPE 8, pausa 3 min';
  if (k === 'ic') return vift ? `1 serie de 6 min de 15 s / 15 s al 100 % de su 30-15: ${m(vift, 1, 15)} m en cada 15 s` : '1 serie de 6 min de 15 s / 15 s a RPE 8';
  if (k === 'ic2') return vift ? `2 series de 6 min de 15 s / 15 s al 100 % de su 30-15: ${m(vift, 1, 15)} m en cada 15 s, pausa 3 min` : '2 series de 6 min de 15 s / 15 s, pausa 3 min';
  if (k === 'rst') return s10 ? `2 bloques de 6 × 10 m, pausa 25 s. Cada sprint en ${num(s10 * 1.03, 2)} s o menos; corta el bloque si pasa de ${num(s10 * 1.08, 2)} s` : '2 bloques de 6 × 5 s, pausa 25 s, a máxima velocidad';
  if (k === 'spr') return s10 ? `6 × 10 m, recuperación completa. Objetivo: ${num(s10 * 1.02, 2)} s o menos` : '6 × 10 m, recuperación completa';
  return '';
}
function sugerir({ fecha, M, cs, by, plan }) {
  const md = mdDe(fecha, M);
  if (md === 'MD') return null;
  let key = md;
  if (md === 'SP') key = SEMANA_SIN_PARTIDO[(parseD(fecha).getDay() + 6) % 7];
  const notas = [];
  if (md === 'MD+1') {
    const prev = M.filter(m => m < fecha).at(-1), cp = cs.find(c => c.fecha === prev && c.actividad === 'Partido');
    if (cp && cp.minutos_jugados != null) key = cp.minutos_jugados >= 45 ? 'MD+1j' : 'MD+1c';
    else { key = 'MD+1j'; notas.push('Si jugó menos de 45 minutos, cámbialo por compensación.'); }
  }
  if (md === 'MD+2') { const next = M.find(m => m > fecha); if (next && dias(fecha, next) <= 2) key = 'REC'; }
  if (!PL[key]) key = md.startsWith('MD-') && +md.slice(3) >= 5 ? 'MD-5' : 'REC';
  const sem = fecha <= addD(hoy(), 1) ? semaforo(cs, fecha) : { c: 'gris', r: [], mol: false };
  let base = PL[key], rpe = base.rpe;
  if (sem.c === 'rojo') { notas.unshift('En rojo: ' + sem.r.join('; ') + '. Pasa a recuperación.'); base = PL.ROJO; rpe = PL.ROJO.rpe; }
  let items = base.it.map(x => ({ ...x, dosis: x.k ? dosisPersonal(x.k, by) : x.dosis }));
  if (sem.c === 'amarillo' && base.tipo !== 'rec' && base.tipo !== 'des') {
    const i = items.findIndex(x => x.int); if (i >= 0) items.splice(i, 1);
    rpe = Math.max(0, rpe - 2);
    notas.unshift('En amarillo: ' + sem.r.join('; ') + '. Haz una serie menos en cada ejercicio.');
  }
  if (sem.mol && items.some(x => x.int)) { items = items.filter(x => !x.int); notas.push('Con molestia o dolor no hay trabajo interválico.'); }
  if (sem.c === 'verde' && sem.r.length > (sem.r[0]?.startsWith('Según') ? 1 : 0)) notas.push(sem.r.join('; ') + '.');
  const ayer = addD(fecha, -1), pa = (plan || []).find(p => p.fecha === ayer && p.rpe_obj != null), ca = cs.find(c => c.fecha === ayer);
  if (pa && ca && base.tipo !== 'des' && (!pa.created_at || !ca.created_at || pa.created_at < ca.created_at)) {
    const d = ca.rpe - pa.rpe_obj;
    if (d >= 2) { rpe = Math.max(0, rpe - 1); notas.push(`Ayer la sintió más dura de lo previsto (RPE ${ca.rpe} frente a ${pa.rpe_obj}): baja una serie del bloque principal.`); }
    if (d <= -2) { rpe = Math.min(10, rpe + 1); notas.push(`Ayer la sintió más fácil de lo previsto (RPE ${ca.rpe} frente a ${pa.rpe_obj}): si se siente bien, suma una repetición al bloque principal.`); }
  }
  if (sem.c === 'gris' && fecha > hoy() && base.tipo !== 'des') notas.push('Se revisa con su control de ese día.');
  return { fecha, md: md === 'SP' ? null : md, titulo: base.t, tipo: base.tipo, rpe_obj: rpe, items: items.map(({ nombre, dosis }) => ({ nombre, dosis })), nota: notas.join(' ') || null, color: sem.c };
}
async function contextoJugador(jid, desde, hasta) {
  const [{ data: pl }, { data: cs }, { data: ts }, { data: ej }] = await Promise.all([
    sb.from('au21_plan').select('*').eq('jugador', jid).gte('fecha', addD(desde, -10)).lte('fecha', addD(hasta, 10)),
    sb.from('au21_controles').select('*').eq('jugador', jid).gte('fecha', addD(hoy(), -35)).order('fecha', { ascending: false }),
    sb.from('au21_tests').select('*').eq('jugador', jid),
    sb.from('au21_ejercicios').select('id,nombre')
  ]);
  const M = [...new Set((pl || []).filter(p => p.tipo === 'par').map(p => p.fecha))].sort();
  const idDe = {}; (ej || []).forEach(e => { idDe[e.nombre] = e.id; });
  return { plan: pl || [], cs: cs || [], by: progresoTests(ts), M, idDe };
}
const conIds = (items, idDe) => items.map(x => idDe[x.nombre] ? { id: idDe[x.nombre], ...x } : x);

/* ======================= ENTRENADOR ======================= */
async function datosEquipo() {
  const d28 = addD(hoy(), -27);
  const [pf, ct, vd, ms, pq, tq] = await Promise.all([
    sb.from('au21_perfiles').select('*').eq('rol', 'jugador').order('codigo'),
    sb.from('au21_controles').select('*').gte('fecha', d28).order('fecha', { ascending: false }),
    sb.from('au21_videos').select('id,jugador,revisado').eq('revisado', false),
    sb.from('au21_mensajes').select('id,jugador,autor,leido').eq('leido', false),
    sb.from('au21_plan').select('*').gte('fecha', addD(hoy(), -10)).lte('fecha', addD(hoy(), 10)),
    sb.from('au21_tests').select('*')
  ]);

  const jug = (pf.data || []).filter(p => p.activo);
  const res = jug.map(p => {
    const cs = (ct.data || []).filter(c => c.jugador === p.id);
    const ult = cs[0] || null;
    const ag = cs.filter(c => c.fecha >= addD(hoy(), -6)).reduce((s, c) => s + (c.carga || 0), 0);
    const cr = cs.reduce((s, c) => s + (c.carga || 0), 0) / 4;
    const acwr = cr > 0 && cs.some(c => c.fecha < addD(hoy(), -13)) ? ag / cr : null;
    const nuc = ult && ult.fecha >= addD(hoy(), -1) ? nucleo(ult) : null;
    const al = [];
    if (!ult || ult.fecha < addD(hoy(), -2)) al.push(['mid', ult ? `Sin control diario desde el ${fCorta(ult.fecha)}` : 'Todavía no hizo su primer control']);
    if (ult && ult.molestia && ult.fecha >= addD(hoy(), -2)) al.push(['bad', `Molestia${ult.zona ? ' en ' + ult.zona : ''}${ult.intensidad_molestia != null ? ', ' + ult.intensidad_molestia + ' de 10' : ''}`]);
    if (ult && ult.dolor >= 4 && ult.fecha >= addD(hoy(), -1)) al.push(['bad', `Dolor muscular ${ult.dolor} de 5`]);
    if (acwr != null && acwr > 1.3) al.push(['bad', `Carga alta: ${num(acwr, 2)} aguda frente a crónica`]);
    if (nuc != null && nuc < 45) al.push(['mid', `Núcleo bajo: ${nuc}`]);
    const pl = (pq.data || []).filter(x => x.jugador === p.id), M = [...new Set(pl.filter(x => x.tipo === 'par').map(x => x.fecha))].sort();
    const sem = semaforo(cs), md = mdDe(hoy(), M), plHoy = pl.filter(x => x.fecha === hoy() && x.tipo !== 'par');
    const sug = md === 'MD' ? null : sugerir({ fecha: hoy(), M, cs, by: progresoTests((tq.data || []).filter(t => t.jugador === p.id)), plan: pl });
    let ajuste = null;
    if (sug && !plHoy.length) ajuste = { tipo: 'nuevo', sug };
    else if (sug && plHoy.length && (sem.c === 'amarillo' || sem.c === 'rojo') && !/^En (rojo|amarillo)/.test(plHoy[0].nota || '')) ajuste = { tipo: 'cambio', sug, id: plHoy[0].id, antes: plHoy[0].titulo };
    return { p, ult, ag, acwr, nuc, al, cs, sem, md, ajuste, vids: (vd.data || []).filter(v => v.jugador === p.id).length, sinLeer: (ms.data || []).filter(m => m.jugador === p.id && m.autor === p.id).length };
  });
  return { res, vids: (vd.data || []).length, todos: pf.data || [] };
}
async function eVest() {
  renderFn = eVest;
  const { res, vids } = await datosEquipo();
  setTimeout(() => { const mn = $('#main'); if (mn) mn.onclick = async e => {
    const b = e.target.closest('[data-aj]'); if (!b) return;
    const r = res.find(x => x.p.id === b.dataset.aj), a = r.ajuste, { data: ej } = await sb.from('au21_ejercicios').select('id,nombre');
    const idDe = {}; (ej || []).forEach(x => { idDe[x.nombre] = x.id; });
    const row = { titulo: a.sug.titulo, tipo: a.sug.tipo, md: a.sug.md, rpe_obj: a.sug.rpe_obj, items: conIds(a.sug.items, idDe), nota: a.sug.nota, origen: 'sugerido' };
    const { error } = a.tipo === 'cambio' ? await sb.from('au21_plan').update({ ...row, hechos: [] }).eq('id', a.id) : await sb.from('au21_plan').insert({ ...row, jugador: r.p.id, fecha: hoy() });
    if (error) return toast('No se pudo guardar la sesión', false);
    eVest();
  }; });
  const hoyN = res.filter(r => r.ult && r.ult.fecha === hoy()).length, alN = res.reduce((s, r) => s + r.al.length, 0);
  draw(`<div class="hi"><h2>Vestuario</h2><a class="ghost sm" href="#nuevo">+ Jugador</a></div>
  <div class="kpis"><div class="kpi"><small>Jugadores</small><b>${res.length}</b></div><div class="kpi"><small>Controles hoy</small><b>${hoyN} de ${res.length}</b></div><div class="kpi"><small>Videos por revisar</small><b style="color:var(--cone)">${vids}</b></div><div class="kpi"><small>Alertas</small><b style="color:${alN ? 'var(--bad)' : 'var(--ok)'}">${alN}</b></div></div>
  <div class="ent-grid">${res.length ? res.map(r => `<a class="pl" href="#jug/${r.p.id}"><span class="av" style="border-color:${SCOL[r.sem.c]};color:${SCOL[r.sem.c]}">${esc((r.p.nombre || '?')[0])}</span><span><b>${esc(r.p.nombre)}</b><small>${esc(r.p.codigo || '')}${r.p.posicion ? ' · ' + esc(r.p.posicion) : ''}${r.p.ficha_completa ? '' : ' · ficha pendiente'}</small><small style="color:${SCOL[r.sem.c]}">Hoy ${r.md === 'SP' ? 'sin partido cerca' : esc(r.md)} · ${r.sem.c === 'gris' ? 'sin control' : r.sem.c}</small></span>
    <span class="hide"><small>Núcleo ${r.nuc ?? '–'} · carga ${r.acwr != null ? num(r.acwr, 2) : '–'}</small><span class="meter"><i style="width:${r.nuc || 0}%;background:${col(r.nuc)}"></i></span></span>
    <span class="pill" style="background:${r.al.length ? '#ff5a5f22' : '#4fd18b22'};color:${r.al.length ? 'var(--bad)' : 'var(--ok)'}">${r.al.length ? 'Revisar' : 'Bien'}</span></a>`).join('')
  : '<div class="empty">Aún no tienes jugadores. Toca + Jugador para dar de alta al primero.</div>'}</div>
  ${res.some(r => r.ajuste) ? `<div class="card"><h3>Sesiones sugeridas para hoy</h3><p>Según el día de partido y el semáforo de cada uno. Nada le llega al jugador hasta que lo apruebes.</p>${res.filter(r => r.ajuste).map(r => `<div class="alert"><span class="dot" style="background:${SCOL[r.sem.c]}"></span><span style="flex:1"><b>${esc(r.p.nombre)}</b> · ${esc(r.md === 'SP' ? 'sin partido cerca' : r.md)}<br>${r.ajuste.tipo === 'cambio' ? `Cambiar "${esc(r.ajuste.antes)}" por ` : ''}${esc(r.ajuste.sug.titulo)}, RPE objetivo ${r.ajuste.sug.rpe_obj}${r.ajuste.sug.nota ? `<br><small class="muted">${esc(r.ajuste.sug.nota)}</small>` : ''}</span><button class="ghost sm" data-aj="${r.p.id}">Aprobar</button></div>`).join('')}</div>` : ''}
  ${alN ? `<div class="card"><h3>Lo que pide tu atención</h3>${res.flatMap(r => r.al.map(([c, t]) => `<div class="alert"><span class="dot" style="background:var(--${c})"></span><span><b>${esc(r.p.nombre)}</b><br>${esc(t)}</span></div>`)).join('')}</div>` : ''}`);
}

function chartSemanas(cs) {
  const l = lunes(hoy()), sem = [...Array(8)].map((_, i) => addD(l, -7 * (7 - i)));
  const loads = sem.map(s => cs.filter(c => c.fecha >= s && c.fecha <= addD(s, 6)).reduce((a, c) => a + (c.carga || 0), 0));
  return { sem, loads };
}
function drawBars(svg, labels, vals) {
  const W = svg.clientWidth || 600, H = 200, l = 40, b = 24, t = 10, mx = Math.max(...vals, 1);
  const bw = (W - l - 10) / vals.length;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = [0, .5, 1].map(f => `<line x1="${l}" x2="${W - 10}" y1="${t + (H - t - b) * (1 - f)}" y2="${t + (H - t - b) * (1 - f)}" stroke="#24493a"/><text x="${l - 6}" y="${t + (H - t - b) * (1 - f) + 4}" fill="#9fb8aa" font-size="12" text-anchor="end">${Math.round(mx * f).toLocaleString('es')}</text>`).join('') +
    vals.map((v, i) => { const h = (H - t - b) * v / mx; return `<rect x="${l + i * bw + bw * .18}" y="${H - b - h}" width="${bw * .64}" height="${h}" rx="4" fill="${i === vals.length - 1 ? '#ff6a1f' : '#4fd18b88'}"/><text x="${l + i * bw + bw / 2}" y="${H - 6}" fill="#9fb8aa" font-size="12" text-anchor="middle">${labels[i]}</text>`; }).join('');
}
async function eJug(id) {
  renderFn = () => eJug(id);
  const [{ data: p }, { data: cs }, { data: ts }, { data: vs }, { data: np }] = await Promise.all([
    sb.from('au21_perfiles').select('*').eq('id', id).single(),
    sb.from('au21_controles').select('*').eq('jugador', id).gte('fecha', addD(lunes(hoy()), -49)).order('fecha', { ascending: false }),
    sb.from('au21_tests').select('*').eq('jugador', id),
    sb.from('au21_videos').select('*').eq('jugador', id).order('created_at', { ascending: false }).limit(10),
    sb.from('au21_notas').select('*').eq('jugador', id).order('created_at', { ascending: false })
  ]);
  const f = p.ficha || {}, by = progresoTests(ts), { sem, loads } = chartSemanas(cs || []);
  const edad = p.fecha_nac ? Math.floor((Date.now() - parseD(p.fecha_nac)) / 31557600000) : null;
  draw(`<div class="hi"><div><h2>${esc(p.nombre)}</h2><span class="muted">${esc(p.codigo || '')}${p.posicion ? ' · ' + esc(p.posicion) : ''}${edad ? ' · ' + edad + ' años' : ''}</span></div><a class="ghost sm" href="#vest">Volver</a></div>
  <div class="wrapb" style="margin-top:0"><a class="ghost sm" href="#chatj/${id}">Chat</a><a class="ghost sm" href="#plansem/${id}">Plan</a><a class="ghost sm" href="#tarjeta/${id}">Tarjeta</a><button class="ghost sm" id="nClave">Nueva clave</button></div>
  <div class="card"><h3>Notas privadas</h3><p>Solo tú las ves. El jugador no tiene acceso a ellas.</p>
  <form class="addn" id="fNP"><input class="t" id="npIn" placeholder="Ej. le cuesta el excéntrico, revisar en 2 semanas" aria-label="Nueva nota privada" maxlength="4000"><button class="ghost">Guardar</button></form>
  <div class="notes">${(np || []).map(n => `<div class="note" style="display:flex;gap:8px;justify-content:space-between"><span><b>${new Date(n.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</b>${esc(n.texto)}</span><button class="ghost sm danger" data-bn="${n.id}" aria-label="Borrar nota">×</button></div>`).join('') || '<p class="muted">Sin notas todavía.</p>'}</div></div>
  <div class="card"><h3>Carga por semana</h3><p>Suma de RPE por minutos. La barra naranja es esta semana.</p><svg class="chart" id="bars"></svg></div>
  <div class="card"><h3>Últimos controles</h3><div class="tbl"><table><thead><tr><th>Fecha</th><th>Actividad</th><th>Carga</th><th>Núcleo</th><th>Sueño</th><th>Molestia</th></tr></thead><tbody>${(cs || []).slice(0, 10).map(c => `<tr><td>${fCorta(c.fecha)}</td><td>${esc(c.actividad)}</td><td>${c.carga}</td><td style="color:${col(nucleo(c))}">${nucleo(c)}</td><td>${num(c.horas_sueno)} h</td><td>${c.molestia ? esc((c.zona || 'Sí') + (c.intensidad_molestia != null ? ' ' + c.intensidad_molestia + '/10' : '')) : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Sin controles todavía</td></tr>'}</tbody></table></div></div>
  <div class="card"><h3>Tests</h3>${(ts || []).length ? `<div class="radar">${radar(by)}</div><div class="rows">${filasTests(by)}</div>` : '<p>Sin tests todavía.</p>'}</div>
  <div class="card"><h3>Videos</h3><div class="rows">${(vs || []).map(v => `<a class="rowc" href="#revisar/${v.id}"><span><b>${esc(v.tipo === 'test' ? TESTS[v.test]?.n || 'Test' : 'Técnica: ' + (v.ejercicio || ''))}</b><small>${hora(v.created_at)}</small></span><span class="pill" style="color:${v.revisado ? 'var(--ok)' : 'var(--mid)'}">${v.revisado ? 'Revisado' : 'Por revisar'}</span></a>`).join('') || '<p>Sin videos todavía.</p>'}</div></div>
  <div class="card"><h3>Ficha</h3><p>${[['Teléfono', p.telefono], ['Ciudad', p.ciudad], ['Club', p.club], ['Peso', p.peso_kg && p.peso_kg + ' kg'], ['Altura', p.altura_cm && p.altura_cm + ' cm'], ['Pierna', p.pie], ['Nivel', f.nivel], ['Recursos', f.recursos], ['Lesiones', f.lesiones], ['Molestias', f.molestias], ['Objetivos', f.objetivos], ['Representante', f.representante], ['Uso promocional', { no: 'No autoriza', nombre: 'Sí, con nombre', anonimo: 'Sí, sin nombre' }[p.consent_promo]]].filter(x => x[1]).map(([k, v]) => `<b style="color:var(--chalk)">${k}:</b> ${esc(v)}`).join('<br>') || 'Ficha pendiente.'}</p></div>`);
  const svg = $('#bars'); const dr = () => drawBars(svg, sem.map(s => parseD(s).getDate() + '/' + (parseD(s).getMonth() + 1)), loads); dr(); new ResizeObserver(dr).observe(svg);
  $('#fNP').onsubmit = async e => {
    e.preventDefault(); const t = $('#npIn').value.trim(); if (!t) return;
    const { error } = await sb.from('au21_notas').insert({ jugador: id, texto: t });
    if (error) return toast('No se pudo guardar la nota', false);
    eJug(id);
  };
  $('#main').onclick = async e => { const b = e.target.closest('[data-bn]'); if (!b) return; await sb.from('au21_notas').delete().eq('id', +b.dataset.bn); eJug(id); };
  $('#nClave').onclick = async () => {
    const { data, error } = await sb.functions.invoke('au21-jugadores', { body: { accion: 'clave', jugador: id } });
    if (error || data?.error) return toast(data?.error || 'No se pudo cambiar la clave', false);
    const t = `Tu nueva clave de AU21 Performance es: ${data.clave}`;
    const bx = modal(`<h3>Nueva clave para ${esc(p.nombre)}</h3><p class="muted">Pásasela por WhatsApp. La anterior ya no sirve.</p><div class="copybox">${esc(t)}</div><button class="cta" id="cpy">Copiar mensaje</button>`);
    bx.querySelector('#cpy').onclick = e => copiar(t, e.currentTarget);
  };
}

let EPW = null, EPD = null;
async function ePlan(id) {
  renderFn = () => ePlan(S.arg);
  const { data: js } = await sb.from('au21_perfiles').select('id,nombre').eq('rol', 'jugador').eq('activo', true).order('codigo');
  if (!js || !js.length) return draw('<div class="hi"><h2>Plan semanal</h2></div><div class="empty">Primero da de alta a un jugador.</div>');
  const jid = id && js.find(j => j.id === id) ? id : js[0].id;
  if (!EPW) EPW = lunes(hoy());
  if (!EPD) EPD = hoy();
  if (EPD < EPW || EPD > addD(EPW, 6)) EPD = EPW;
  const [{ data: pl }, { data: tp }, ctx] = await Promise.all([
    sb.from('au21_plan').select('*').eq('jugador', jid).gte('fecha', EPW).lte('fecha', addD(EPW, 6)).order('created_at'),
    sb.from('au21_plantillas').select('*').order('created_at'),
    contextoJugador(jid, EPW, addD(EPW, 6))
  ]);
  const TC = { fue: '#ff6a1f', cam: '#4fd18b', vel: '#f2c94c', rec: '#9fb8aa', par: '#eaf3ec', des: '#6f8a7c' };
  const week = [...Array(7)].map((_, i) => addD(EPW, i));
  const hech = (pl || []).filter(s => s.fecha < hoy() || s.fecha === hoy()), hechN = hech.filter(s => (s.items || []).length && (s.hechos || []).length >= (s.items || []).length).length;
  draw(`<div class="hi"><h2>Plan semanal</h2><span class="id">${fCorta(EPW)} al ${fCorta(addD(EPW, 6))}</span></div>
  <label class="f" style="margin-top:0"><span>Jugador</span><select class="t" id="pJ">${js.map(j => `<option value="${j.id}" ${j.id === jid ? 'selected' : ''}>${esc(j.nombre)}</option>`).join('')}</select></label>
  <div class="wrapb"><button class="ghost sm" data-w="-7">← Semana anterior</button><button class="ghost sm" data-w="0">Esta semana</button><button class="ghost sm" data-w="7">Siguiente →</button></div>
  <div class="pgrid">${week.map(d => `<div class="day" role="button" tabindex="0" data-day="${d}" aria-pressed="${d === EPD}"><b>${fCorta(d)}${mdDe(d, ctx.M) !== 'SP' ? ` <span style="color:var(--cone)">${mdDe(d, ctx.M)}</span>` : ''}</b>${d <= hoy() && d >= addD(hoy(), -1) ? (() => { const sm = semaforo(ctx.cs, d); return `<small style="color:${SCOL[sm.c]}">${sm.c === 'gris' ? 'sin control' : sm.c}</small>`; })() : ''}${(pl || []).filter(s => s.fecha === d).map(s => `<span class="ses" style="background:${TC[s.tipo]}22;border-left:3px solid ${TC[s.tipo]}"><span>${esc(s.titulo)}<br><small class="muted">${(s.hechos || []).length}/${(s.items || []).length}</small></span><button data-del="${s.id}" aria-label="Quitar ${esc(s.titulo)}">×</button></span>`).join('')}</div>`).join('')}</div>
  <p class="muted">Marca los partidos y toca Sugerir semana: la app arma cada día según su día de partido, su semáforo y sus tests. También puedes tocar un día y asignar una plantilla. Día elegido: <b style="color:var(--chalk)">${fCorta(EPD)}</b>. Sesiones completas hasta hoy: ${hechN} de ${hech.length}.</p>
  <div class="wrapb"><button class="ghost sm on" data-sug="1">Sugerir semana con sus datos</button><button class="ghost sm" data-par="1">Marcar partido este día</button></div>
  <div class="wrapb">${(tp || []).map(t => `<button class="ghost sm" data-tpl="${t.id}">+ ${esc(t.titulo)}</button>`).join('')}<button class="ghost sm" data-tpl="copiar">Copiar a la semana siguiente</button></div>
  <details class="card"><summary style="cursor:pointer;font-family:var(--d)">Crear una plantilla nueva</summary><form id="fTp"><label class="f"><span>Nombre</span><input class="t" id="tpN" required></label><label class="f"><span>Tipo</span><select class="t" id="tpT"><option value="fue">Fuerza</option><option value="vel">Velocidad</option><option value="cam">Campo</option><option value="rec">Recuperación</option><option value="par">Partido</option><option value="des">Descanso</option></select></label><p class="muted">Elige los ejercicios de tu biblioteca en orden:</p><div id="tpE" class="wrapb"></div><button class="cta">Guardar plantilla<span>→</span></button></form></details>`);
  const { data: ej } = await sb.from('au21_ejercicios').select('id,nombre,dosis,categoria').order('categoria').order('nombre');
  const sel = [];
  $('#tpE').innerHTML = (ej || []).map(x => `<button type="button" class="ghost sm" data-ej="${x.id}">${esc(x.nombre)}</button>`).join('');
  $('#pJ').onchange = e => go('plansem/' + e.target.value);
  $('#main').onclick = async e => {
    const w = e.target.closest('[data-w]'); if (w) { EPW = +w.dataset.w === 0 ? lunes(hoy()) : addD(EPW, +w.dataset.w); EPD = EPW; return ePlan(jid); }
    const dl = e.target.closest('[data-del]'); if (dl) { await sb.from('au21_plan').delete().eq('id', dl.dataset.del); return ePlan(jid); }
    const dy = e.target.closest('[data-day]'); if (dy && !e.target.closest('[data-del]')) { EPD = dy.dataset.day; return ePlan(jid); }
    if (e.target.closest('[data-par]')) {
      const { error } = await sb.from('au21_plan').insert({ jugador: jid, fecha: EPD, titulo: 'Partido', tipo: 'par', md: 'MD', items: [] });
      if (error) return toast('No se pudo marcar el partido', false);
      return ePlan(jid);
    }
    if (e.target.closest('[data-sug]')) {
      const desde = EPW > hoy() ? EPW : hoy(), ocup = new Set((pl || []).map(s => s.fecha));
      const sg = [...Array(7)].map((_, i) => addD(EPW, i)).filter(d => d >= desde && !ocup.has(d)).map(d => sugerir({ fecha: d, M: ctx.M, cs: ctx.cs, by: ctx.by, plan: ctx.plan })).filter(Boolean);
      if (!sg.length) return toast('No hay días libres por sugerir en esta semana. Quita una sesión o pasa a la semana siguiente.', false);
      const sinPartido = !ctx.M.some(m => m >= EPW && m <= addD(EPW, 9));
      const bx = modal(`<h3>Semana sugerida</h3><p class="muted">${sinPartido ? 'No hay partido marcado cerca, así que uso la semana sin partido. Si tiene partido, márcalo primero en su día. ' : ''}Desmarca lo que no quieras y aprueba el resto.</p>
        ${sg.map((x, i) => `<label class="chk" style="align-items:flex-start;border-top:1px solid var(--line);padding-top:10px"><input type="checkbox" data-si="${i}" checked><span><b style="font-family:var(--d)">${fCorta(x.fecha)}${x.md ? ' · ' + x.md : ''}</b> <span style="color:${SCOL[x.color]}">${x.color === 'gris' ? '' : x.color}</span><br>${esc(x.titulo)}, RPE objetivo ${x.rpe_obj}<br><small class="muted">${x.items.map(y => esc(y.nombre + (y.dosis ? ': ' + y.dosis : ''))).join(' · ') || 'Sin ejercicios'}</small>${x.nota ? `<br><small style="color:var(--mid)">${esc(x.nota)}</small>` : ''}</span></label>`).join('')}
        <button class="cta" id="apr">Aprobar y enviar al jugador<span>→</span></button>`);
      bx.querySelector('#apr').onclick = async () => {
        const rows = sg.filter((x, i) => bx.querySelector(`[data-si="${i}"]`).checked).map(x => ({ jugador: jid, fecha: x.fecha, md: x.md, titulo: x.titulo, tipo: x.tipo, rpe_obj: x.rpe_obj, items: conIds(x.items, ctx.idDe), nota: x.nota, origen: 'sugerido' }));
        if (!rows.length) { $('#modal').innerHTML = ''; return; }
        const { error } = await sb.from('au21_plan').insert(rows);
        if (error) return toast('No se pudo guardar la semana', false);
        $('#modal').innerHTML = ''; ePlan(jid);
      };
      return;
    }
    const ex = e.target.closest('[data-ej]'); if (ex) { const i = sel.indexOf(ex.dataset.ej); i < 0 ? sel.push(ex.dataset.ej) : sel.splice(i, 1); ex.classList.toggle('on', i < 0); ex.textContent = (i < 0 ? sel.length + '. ' : '') + ej.find(x => x.id === ex.dataset.ej).nombre; return; }
    const tb = e.target.closest('[data-tpl]'); if (!tb) return;
    if (tb.dataset.tpl === 'copiar') {
      if (!(pl || []).length) return toast('Esta semana no tiene sesiones para copiar', false);
      const rows = pl.map(s => ({ jugador: jid, fecha: addD(s.fecha, 7), titulo: s.titulo, tipo: s.tipo, items: s.items, nota: s.nota }));
      const { error } = await sb.from('au21_plan').insert(rows);
      if (error) return toast('No se pudo copiar', false);
      EPW = addD(EPW, 7); EPD = EPW; return ePlan(jid);
    }
    const t = tp.find(x => x.id === tb.dataset.tpl);
    const { error } = await sb.from('au21_plan').insert({ jugador: jid, fecha: EPD, titulo: t.titulo, tipo: t.tipo, items: t.items, md: mdDe(EPD, ctx.M) === 'SP' ? null : mdDe(EPD, ctx.M) });
    if (error) return toast('No se pudo asignar', false);
    ePlan(jid);
  };
  $('#fTp').onsubmit = async e => {
    e.preventDefault();
    const items = sel.map(i => { const x = ej.find(y => y.id === i); return { id: x.id, nombre: x.nombre, dosis: x.dosis }; });
    const { error } = await sb.from('au21_plantillas').insert({ titulo: $('#tpN').value.trim(), tipo: $('#tpT').value, items });
    if (error) return toast('No se pudo guardar la plantilla', false);
    ePlan(jid);
  };
}

async function eVideos() {
  renderFn = eVideos;
  const [{ data: vs }, { data: ps }] = await Promise.all([
    sb.from('au21_videos').select('*').order('revisado').order('created_at', { ascending: false }).limit(60),
    sb.from('au21_perfiles').select('id,nombre')
  ]);
  const nom = {}; (ps || []).forEach(p => { nom[p.id] = p.nombre; });
  const pend = (vs || []).filter(v => !v.revisado), rev = (vs || []).filter(v => v.revisado);
  const fila = v => `<a class="rowc" href="#revisar/${v.id}"><span><b>${esc(nom[v.jugador] || '')}</b><small>${esc(v.tipo === 'test' ? TESTS[v.test]?.n || 'Test' : 'Técnica: ' + (v.ejercicio || ''))} · ${hora(v.created_at)}</small></span><span class="pill" style="color:${v.revisado ? 'var(--ok)' : 'var(--mid)'}">${v.revisado ? 'Revisado' : 'Revisar'}</span></a>`;
  draw(`<div class="hi"><h2>Videos</h2><span class="id">${pend.length} por revisar</span></div>
  <div class="rows">${pend.map(fila).join('') || '<p class="muted">No hay videos pendientes.</p>'}</div>
  ${rev.length ? `<h3 style="margin-top:22px;font-size:18px">Revisados</h3><div class="rows">${rev.slice(0, 20).map(fila).join('')}</div>` : ''}
  <p class="muted" style="margin-top:16px">El plan gratis guarda hasta 1 GB de videos. Borra los viejos que ya no necesites desde la revisión de cada uno.</p>`);
}
async function eRevisar(id) {
  renderFn = null;
  const { data: v } = await sb.from('au21_videos').select('*').eq('id', id).single();
  const [{ data: p }, { data: ns }, { data: tv }] = await Promise.all([
    sb.from('au21_perfiles').select('id,nombre').eq('id', v.jugador).single(),
    sb.from('au21_mensajes').select('*').eq('video_id', id).order('segundo'),
    sb.from('au21_tests').select('*').eq('video_id', id)
  ]);
  let url = ''; try { url = await firmar(v.path); } catch (e) {}
  const d = TESTS[v.test || 'tec'] || TESTS.tec;
  draw(`<div class="hi"><div><h2>${esc(p.nombre)}</h2><span class="muted">${esc(v.tipo === 'test' ? d.n : 'Técnica: ' + (v.ejercicio || ''))} · ${hora(v.created_at)}</span></div><a class="ghost sm" href="#videos">Volver</a></div>
  <div class="review"><div><video class="player" id="vp" src="${esc(url)}" controls playsinline></video>
  <div class="wrapb"><button class="ghost sm" data-r="-0.1">-0,1 s</button><button class="ghost sm" data-r="0.1">+0,1 s</button><button class="ghost sm" data-sp="0.25">Lento 0,25×</button><button class="ghost sm" data-sp="1">Normal</button></div>
  <div class="wrapb"><button class="ghost sm ${v.revisado ? 'on' : ''}" id="rev">${v.revisado ? 'Revisado' : 'Marcar revisado'}</button><button class="ghost sm danger" id="borra">Borrar video</button></div></div>
  <div><div class="card" style="margin-top:0"><h3>Notas para el jugador</h3><p>Cada nota queda en el segundo exacto del video y le llega a su chat.</p>
  <div class="notes">${(ns || []).map(n => `<button class="note" data-seg="${n.segundo || 0}"><b>${fmt(n.segundo || 0, 1)}</b>${esc(n.texto)}</button>`).join('') || '<p class="muted">Sin notas todavía.</p>'}</div>
  <form class="addn" id="fN"><input class="t" id="nIn" placeholder="Nota en este segundo" aria-label="Nueva nota"><button class="ghost">Añadir</button></form></div>
  ${d.vals.length ? `<form class="card" id="fV"><h3>Marcas medidas</h3>${(tv || []).length ? `<p>Registradas: ${tv.map(t => `${TNOM[t.test]} ${num(t.valor, 2)} (${t.fuente === 'entrenador' ? 'tú' : 'jugador'})`).join(', ')}</p>` : ''}${d.vals.map(([k, l]) => `<label class="f"><span>${TNOM[k]}</span><input class="t" inputmode="decimal" data-val="${k}"></label>`).join('')}<button class="cta">Guardar como medidas por ti<span>→</span></button></form>` : ''}</div></div>`);
  const vp = $('#vp');
  $('#main').onclick = async e => {
    const r = e.target.closest('[data-r]'); if (r) { vp.pause(); vp.currentTime = Math.max(0, vp.currentTime + Number(r.dataset.r)); return; }
    const sp = e.target.closest('[data-sp]'); if (sp) { vp.playbackRate = Number(sp.dataset.sp); return; }
    const sg = e.target.closest('[data-seg]'); if (sg) { vp.currentTime = Number(sg.dataset.seg); vp.pause(); return; }
    if (e.target.closest('#rev')) { await sb.from('au21_videos').update({ revisado: !v.revisado }).eq('id', id); return eRevisar(id); }
    if (e.target.closest('#borra')) {
      const bx = modal(`<h3>¿Borrar este video?</h3><p class="muted">Se borra para siempre y libera espacio. Las notas y marcas quedan guardadas.</p><button class="cta" id="si" style="background:var(--bad)">Sí, borrar</button>`);
      bx.querySelector('#si').onclick = async () => { await sb.storage.from(BUCKET).remove([v.path]); await sb.from('au21_videos').delete().eq('id', id); $('#modal').innerHTML = ''; go('videos'); };
    }
  };
  $('#fN').onsubmit = async e => {
    e.preventDefault(); const t = $('#nIn').value.trim(); if (!t) return;
    const { error } = await sb.from('au21_mensajes').insert({ jugador: v.jugador, texto: t, video_id: id, segundo: Math.round(vp.currentTime * 100) / 100 });
    if (error) return toast('No se pudo guardar la nota', false);
    eRevisar(id);
  };
  const fv = $('#fV');
  if (fv) fv.onsubmit = async e => {
    e.preventDefault();
    const rows = [...fv.querySelectorAll('[data-val]')].map(i => ({ test: i.dataset.val, valor: parseFloat(i.value.replace(',', '.')) })).filter(r => !isNaN(r.valor)).map(r => ({ ...r, jugador: v.jugador, video_id: id, fuente: 'entrenador', fecha: iso(new Date(v.created_at)) }));
    if (!rows.length) return;
    const { error } = await sb.from('au21_tests').insert(rows);
    if (error) return toast('No se pudieron guardar las marcas', false);
    await sb.from('au21_videos').update({ revisado: true }).eq('id', id);
    eRevisar(id);
  };
}

async function eChats() {
  renderFn = eChats;
  const [{ data: js }, { data: ms }] = await Promise.all([
    sb.from('au21_perfiles').select('id,nombre,codigo').eq('rol', 'jugador').eq('activo', true).order('codigo'),
    sb.from('au21_mensajes').select('jugador,autor,texto,created_at,leido').order('created_at', { ascending: false }).limit(300)
  ]);
  draw(`<div class="hi"><h2>Chat</h2></div>${(js || []).map(j => { const m = (ms || []).find(x => x.jugador === j.id), nl = (ms || []).filter(x => x.jugador === j.id && x.autor === j.id && !x.leido).length;
    return `<a class="pl" href="#chatj/${j.id}" style="grid-template-columns:44px minmax(0,1fr) auto"><span class="av">${esc(j.nombre[0] || '?')}</span><span><b>${esc(j.nombre)}</b><small>${m ? esc(m.texto.slice(0, 70)) : 'Sin mensajes'}</small></span>${nl ? `<span class="pill" style="background:var(--cone);color:#1b0d04">${nl}</span>` : '<span></span>'}</a>`; }).join('') || '<div class="empty">Aún no tienes jugadores.</div>'}`);
}
async function eChatJ(id) {
  renderFn = () => eChatJ(id);
  const [{ data: p }, { data: ms }] = await Promise.all([
    sb.from('au21_perfiles').select('id,nombre').eq('id', id).single(),
    sb.from('au21_mensajes').select('*').eq('jugador', id).order('created_at')
  ]);
  const vids = await videosDe(ms);
  draw(`<div class="hi"><h2>${esc(p.nombre)}</h2><a class="ghost sm" href="#chats">Volver</a></div>${hiloHtml(ms, id, vids)}`);
  bindHilo(id);
  const nl = (ms || []).filter(m => m.autor === id && !m.leido).map(m => m.id);
  if (nl.length) sb.from('au21_mensajes').update({ leido: true }).in('id', nl).then(() => {});
}

async function eMas() {
  renderFn = null;
  const { data: invs } = await sb.from('au21_invitaciones').select('*').eq('activa', true).order('created_at', { ascending: false }).limit(1);
  const inv = invs && invs[0];
  const link = inv ? location.origin + location.pathname + '?inv=' + inv.codigo : '';
  const msj = inv ? `Hola, te invito a AU21 Performance, mi programa de preparación física a distancia.\nCrea tu cuenta aquí con tu correo: ${link}\nTe llega un correo para confirmarla y luego llenas tu ficha.` : '';
  draw(`<div class="hi"><h2>Más</h2></div>
  <div class="card"><h3>Invitar jugadores</h3>${inv ? `<p class="muted">Manda este mensaje por WhatsApp. Cada jugador crea su cuenta con su correo y su clave. ${inv.usos ? `Ya se unieron ${inv.usos} con este enlace.` : 'Nadie se ha unido todavía con este enlace.'}</p><div class="copybox">${esc(msj)}</div>
  <button class="cta" id="iCopy">Copiar mensaje<span>→</span></button><button class="ghost sm" id="iNuevo" style="margin-top:10px">Cambiar enlace (el anterior deja de servir)</button>`
  : `<p class="muted">Crea tu enlace de invitación. Cada jugador lo abre y crea su cuenta con su correo.</p><button class="cta" id="iNuevo">Crear enlace<span>→</span></button>`}</div>
  <a class="cta alt" href="#biblio">Biblioteca de ejercicios<span>→</span></a>
  <a class="cta alt" href="#nuevo">Crearle yo la cuenta a un jugador<span>→</span></a>
  <a class="cta alt" href="#reloj">Reloj de entrenamiento<span>→</span></a>
  <a class="cta alt" href="#tarjeta">Tarjeta de progreso<span>→</span></a>
  <a class="cta alt" href="#perfil">Mi cuenta<span>→</span></a>`);
  const ic = $('#iCopy'); if (ic) ic.onclick = e => copiar(msj, e.currentTarget);
  $('#iNuevo').onclick = async e => {
    e.currentTarget.disabled = true;
    if (inv) await sb.from('au21_invitaciones').update({ activa: false }).eq('activa', true);
    const { error } = await sb.from('au21_invitaciones').insert({});
    if (error) { toast('No se pudo crear el enlace', false); e.currentTarget.disabled = false; return; }
    toast(inv ? 'Enlace nuevo listo' : 'Enlace listo'); eMas();
  };
}

let BCAT = 'Todo';
async function eBiblio() {
  renderFn = eBiblio;
  const { data: ej } = await sb.from('au21_ejercicios').select('*').order('categoria').order('nombre');
  const cats = ['Todo', 'Fuerza', 'Prevención', 'Velocidad', 'Campo', 'Movilidad'];
  draw(`<div class="hi"><h2>Biblioteca</h2><span class="id">${(ej || []).length} ejercicios</span></div>
  <div class="pills">${cats.map(c => `<button data-c="${c}" aria-pressed="${BCAT === c}">${c}</button>`).join('')}</div>
  <div class="lib">${(ej || []).filter(x => BCAT === 'Todo' || x.categoria === BCAT).map(x => `<div class="lc"><button class="v" ${x.video_path ? `data-vp="${esc(x.video_path)}" aria-label="Ver ${esc(x.nombre)}"` : `data-up="${x.id}" aria-label="Subir video de ${esc(x.nombre)}"`}>${x.video_path ? play : '<span class="muted" style="font-size:14px">+ Subir video</span>'}</button><div class="t"><b>${esc(x.nombre)}</b><small>${esc(x.categoria)}${x.dosis ? ' · ' + esc(x.dosis) : ''}</small><button class="ghost sm danger" data-borra="${x.id}" style="margin-top:6px">Quitar</button></div></div>`).join('')}</div>
  <form class="card" id="fE"><h3>Nuevo ejercicio</h3><label class="f"><span>Nombre</span><input class="t" id="eN" required></label><div class="row2"><label class="f"><span>Categoría</span><select class="t" id="eC">${cats.slice(1).map(c => `<option>${c}</option>`).join('')}</select></label><label class="f"><span>Dosis</span><input class="t" id="eD" placeholder="3 × 8"></label></div><button class="cta">Agregar<span>→</span></button></form>
  <input type="file" accept="video/*" id="eFile" hidden>`);
  let upId = null;
  $('#main').onclick = async e => {
    const c = e.target.closest('[data-c]'); if (c) { BCAT = c.dataset.c; return eBiblio(); }
    const vp = e.target.closest('[data-vp]'); if (vp) return verVideo(vp.dataset.vp);
    const up = e.target.closest('[data-up]'); if (up) { upId = up.dataset.up; $('#eFile').click(); return; }
    const bo = e.target.closest('[data-borra]'); if (bo) { const x = ej.find(y => y.id === bo.dataset.borra); if (x.video_path) await sb.storage.from(BUCKET).remove([x.video_path]); await sb.from('au21_ejercicios').delete().eq('id', x.id); return eBiblio(); }
  };
  $('#eFile').onchange = async e => {
    let f = e.target.files[0]; if (!f || !upId) return;
    const bx = modal('<h3>Subiendo video…</h3><div class="prog ind"><i></i></div>');
    try {
      if (f.size > MAX_BYTES) f = await comprimir(f, () => {});
      const ext = /mp4/.test(f.type) ? 'mp4' : /quicktime/.test(f.type) ? 'mov' : 'webm';
      const path = `biblioteca/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'video/mp4' });
      if (error) throw error;
      await sb.from('au21_ejercicios').update({ video_path: path }).eq('id', upId);
      $('#modal').innerHTML = ''; eBiblio();
    } catch (er) { bx.querySelector('h3').textContent = 'No se pudo subir el video'; }
  };
  $('#fE').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('au21_ejercicios').insert({ nombre: $('#eN').value.trim(), categoria: $('#eC').value, dosis: $('#eD').value.trim() || null });
    if (error) return toast('No se pudo agregar', false);
    eBiblio();
  };
}

function eNuevo() {
  renderFn = null;
  draw(`<div class="hi"><h2>Nuevo jugador</h2><a class="ghost sm" href="#vest">Volver</a></div>
  <p class="muted">Creo su cuenta con el correo que te dé y una clave. Tú se la pasas por WhatsApp. Al entrar por primera vez, llena su ficha.</p>
  <form id="fNJ"><label class="f"><span>Nombre y apellido</span><input class="t" id="nNom" required></label>
  <label class="f"><span>Correo del jugador</span><input class="t" id="nMail" type="email" required></label>
  <label class="f"><span>Posición (opcional)</span><input class="t" id="nPos"></label>
  <button class="cta" id="nBtn">Crear cuenta<span>→</span></button><p class="err" id="nErr"></p></form>`);
  $('#fNJ').onsubmit = async e => {
    e.preventDefault(); const b = $('#nBtn'); b.disabled = true; $('#nErr').textContent = '';
    const { data, error } = await sb.functions.invoke('au21-jugadores', { body: { accion: 'crear', nombre: $('#nNom').value, email: $('#nMail').value, posicion: $('#nPos').value } });
    b.disabled = false;
    let msg = data?.error; if (error && !msg) { try { msg = (await error.context.json()).error; } catch (x) { msg = 'No se pudo crear la cuenta'; } }
    if (msg) { $('#nErr').textContent = msg; return; }
    const link = location.origin + location.pathname;
    const t = `Hola ${$('#nNom').value.trim().split(' ')[0]}, ya tienes tu cuenta de AU21 Performance.\nEntra aquí: ${link}\nCorreo: ${data.email}\nClave: ${data.clave}\nTu código: ${data.codigo}\nAl entrar llenas tu ficha. Luego puedes cambiar la clave en Mi cuenta.`;
    const bx = modal(`<h3>Cuenta creada: ${esc(data.codigo)}</h3><p class="muted">Copia este mensaje y mándaselo por WhatsApp. La clave solo se muestra ahora.</p><div class="copybox">${esc(t)}</div><button class="cta" id="cpy">Copiar mensaje</button>`);
    bx.querySelector('#cpy').onclick = ev => copiar(t, ev.currentTarget);
    $('#fNJ').reset();
  };
}

async function eTarjeta(id) {
  renderFn = () => eTarjeta(S.arg);
  const { data: js } = await sb.from('au21_perfiles').select('*').eq('rol', 'jugador').order('codigo');
  const ok = (js || []).filter(j => j.consent_promo !== 'no');
  if (!ok.length) return draw(`<div class="hi"><h2>Tarjeta de progreso</h2></div><div class="empty">Ningún jugador ha autorizado todavía el uso promocional de sus resultados. Lo marcan en su ficha.</div>`);
  const j = ok.find(x => x.id === id) || ok[0];
  const [{ data: ts }, { count }] = await Promise.all([
    sb.from('au21_tests').select('*').eq('jugador', j.id),
    sb.from('au21_controles').select('id', { count: 'exact', head: true }).eq('jugador', j.id)
  ]);
  const by = progresoTests(ts);
  const nombre = j.consent_promo === 'nombre' ? j.nombre : 'Jugador ' + (j.codigo || 'AU21');
  const ks = Object.keys(TNOM).filter(k => by[k] && by[k].length > 1).slice(0, 4);
  const sem = (ts || []).length ? Math.max(1, Math.round((Date.now() - parseD(ts.map(t => t.fecha).sort()[0])) / 604800000)) : 0;
  draw(`<div class="hi"><h2>Tarjeta de progreso</h2><a class="ghost sm" href="#mas">Volver</a></div>
  <label class="f" style="margin-top:0"><span>Jugador que autorizó</span><select class="t" id="tJ">${ok.map(x => `<option value="${x.id}" ${x.id === j.id ? 'selected' : ''}>${esc(x.nombre)} (${x.consent_promo === 'nombre' ? 'con nombre' : 'sin nombre'})</option>`).join('')}</select></label>
  ${ks.length ? `<div class="sc" id="sc"><svg class="pitch" viewBox="0 0 90 160" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#eaf3ec" stroke-width=".6"><rect x="6" y="6" width="78" height="148"/><line x1="6" y1="80" x2="84" y2="80"/><circle cx="45" cy="80" r="14"/><rect x="25" y="6" width="40" height="22"/><rect x="25" y="132" width="40" height="22"/></g></svg>
  <span class="k">AU21 Performance · ${sem} semanas</span><h4>${esc(nombre)}</h4>
  ${ks.map(k => { const a = by[k], dl = a.at(-1).valor - a[0].valor; return `<div class="m"><span>${TNOM[k].replace(/ \(.*\)/, '')}</span><b>${num(a.at(-1).valor, 2)}<em>${dl > 0 ? '+' : ''}${num(dl, 2)}</em></b></div>`; }).join('')}
  <div class="m"><span>Controles diarios</span><b>${count || 0}</b></div>
  <div class="foot"><span>${esc(j.posicion || '')}</span><span style="color:var(--cone)">AU21</span></div></div>
  <p class="muted" style="text-align:center">Haz una captura de pantalla de la tarjeta para tu historia.</p>` : '<div class="empty">Este jugador necesita al menos dos marcas del mismo test para armar la tarjeta.</div>'}`);
  $('#tJ').onchange = e => go('tarjeta/' + e.target.value);
}

/* ---------- arranque ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
setTimeout(() => { if (/Cargando/.test(APP.textContent) && !S.perfil) { APP.innerHTML = '<div class="login"><h1>AU21 Performance</h1><p class="muted">Está tardando más de lo normal. Revisa tu conexión.</p><button class="cta" onclick="location.reload()">Recargar<span>→</span></button></div>'; } }, 12000);
sb.auth.getSession().then(({ data }) => { if (!data.session) { if (ERR_ENLACE) { VER_LOGIN = true; try { history.replaceState(null, '', location.pathname); } catch (e) {} } vLogin(ERR_ENLACE || undefined); } });
}
