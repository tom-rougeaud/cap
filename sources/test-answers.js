/* Test de la lecture des réponses (shared/answer.js) — Auteur : Tom Rougeaud ; code écrit avec l’IA Claude Sonnet 5.5.
   Pour chaque question de l’appli 3e (exercices visuels, points de départ, automatismes, mécanique, générateurs),
   on fabrique des écritures JUSTES de la bonne réponse (qui doivent être acceptées)
   et des écritures FAUSSES (qui doivent être refusées), puis on compte les erreurs dans les deux sens.
   Usage : node test-answers.js [nombre de tirages par générateur, 150 par défaut] */
const N = +process.argv[2] || 150;
const { MCVT } = require('./shared/train.js'); require('./shared/mech.js');
const AU = require('./shared/auto3.js'), G = require('./shared/gens.js').MCVG, R = require('./shared/answer.js').MCVR;

const strip = s => String(s).replace(/<[^>]*>/g, '');
const FULL = { km: 'kilomètres', m: 'mètres', cm: 'centimètres', mm: 'millimètres', kg: 'kilos', g: 'grammes', l: 'litres', '€': 'euros', h: 'heures', min: 'minutes', s: 'secondes', m2: 'm2', cm2: 'cm2', m3: 'm3', cm3: 'cm3', ans: 'ans', '%': 'pourcent', '°': 'degrés' };
const WRONGU = { km: 'm', m: 'km', cm: 'm', mm: 'cm', kg: 'g', g: 'kg', l: 'ml', '€': 'cm', h: 'min', min: 'h', s: 'min', '%': '€', ans: 'mois' };
/* fraction p/q (q ≤ 20) égale à v, ou null */
const frac = v => { for (let q = 2; q <= 20; q++) { const p = Math.round(v * q); if (p !== 0 && Math.abs(p / q - v) < 1e-9 && Math.abs(p) !== Math.abs(v * q) / 1 * 0 + 0 && p % q !== 0) return [p, q]; } return null; };

let nGood = 0, nBad = 0, errGood = 0, errBad = 0; const shown = {};
const rep = (kind, where, typed, expected) => { const key = kind + where.split(':')[0]; shown[key] = (shown[key] || 0) + 1; if (shown[key] <= 2) console.log(kind, where, JSON.stringify(typed), '← attendu', JSON.stringify(expected)); };

/* it : { v, tol, a, u?, err? } — judge(s) renvoie true/false */
function numericCase(where, it, judge) {
  const v = it.v, a = strip(it.a != null ? it.a : String(v)), ua = R.unitFromText(a) || it.u || null;
  const base = a.replace(/\s*(km\/h|[a-zA-Z²³°€%]+)\s*$/, '').trim() || String(v);       // l’écriture sans unité
  const goods = new Set([a, a.replace(',', '.'), base, base.replace(',', '.'), `= ${base}`, `${base}.`, `La réponse est ${base}`, ` ${base} `]); if (!/[a-z]/i.test(base)) { }
  if (v < 0) { goods.add(base.replace('−', '-')); goods.add(base.replace('−', '–')); goods.add(base.replace('−', 'moins ')); goods.add(base.replace('−', '- ')); }
  if (/[−-]/.test(base) === false && /\d{4,}/.test(base.replace(/[,.]\d+$/, ''))) goods.add(base.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1 '));        // 12 345
  if (ua) { const bs = base.replace(',', '.'); goods.add(`${base} ${ua}`); goods.add(`${base}${ua}`); if (FULL[ua.replace(/[²³]/g, d => d === '²' ? '2' : '3')]) goods.add(`${base} ${FULL[ua]}`); goods.add(`La réponse est ${base} ${ua}`); goods.add(`${bs} ${ua}`); }
  const fr = Number.isInteger(v) || Math.abs(v) > 1e4 ? null : frac(Math.abs(v)); if (fr && (it.tol || 0) < 1e-3 + 1e-9 + 0.0 && (it.tol == null || it.tol <= 0.0055)) { const s = v < 0 ? '-' : ''; if (Math.abs(fr[0] / fr[1] - Math.abs(v)) < (it.tol || 1e-9)) { goods.add(`${s}${fr[0]}/${fr[1]}`); goods.add(`${s}${fr[0]}÷${fr[1]}`); } }
  const goodsA = [...goods];
  for (const t of goodsA) { nGood++; if (!judge(t)) { errGood++; rep('REFUSÉ  ', where, t, a); } }
  /* écritures fausses */
  const tol = it.tol == null ? 1e-6 : it.tol, bad = new Set(['', 'abc', 'je ne sais pas', '?', String(v + Math.max(1, Math.abs(v) * 0.2)), String(v - Math.max(1, Math.abs(v) * 0.2)), String(v * 10 + 3)]);
  ['□', `□/${base}`, `□${base}`, `${base}+□`].forEach(w => bad.add(w));   // cases □ laissées vides : toujours refusées
  if (Math.abs(v) > tol + 1e-9) bad.add(String(-v).replace('.', ','));
  const d = R.roundDigits(tol);
  if (d != null && d <= 3) { const w = (v + 0.3 * Math.pow(10, -d)).toFixed(d + 2); if (R.decimalsOf(w) > d && Math.abs(+w - v) <= tol && Math.abs(v - Math.round(v * Math.pow(10, d)) / Math.pow(10, d)) < 1e-9) bad.add(w.replace('.', ',')); }   // plus de décimales que l’arrondi demandé (non arrondi)
  if (ua && WRONGU[ua]) bad.add(`${base} ${WRONGU[ua]}`);
  for (const t of bad) { if (Math.abs((parseFloat(String(t).replace(',', '.')) || NaN) - v) <= tol && !/[a-z]/i.test(t) && d == null) continue; nBad++; if (judge(t)) { errBad++; rep('ACCEPTÉ ', where, t, a); } }
}

/* texte (algèbre, mots) : it = { t, a } ; judgeItem renvoie ok / ko / cmp */
function textCase(where, it) {
  const a = strip(it.a).trim(), j = s => R.judgeItem(it, s) === 'ok';
  const goods = new Set([a, a.toUpperCase(), a + '.', ` ${a} `]);
  if (/^(oui|non|vrai|faux)\b/i.test(a)) { const w = a.split(/\s+/)[0]; goods.add(w); goods.add(w.charAt(0).toUpperCase() + w.slice(1) + ', c’est ça'); goods.add(w.toUpperCase()); }
  if (/[x²×−]/.test(a) && !/⁻/.test(a)) { goods.add(a.replace(/×/g, '*').replace(/·/g, '*')); goods.add(a.replace(/²/g, '^2')); goods.add(a.replace(/−/g, '-')); goods.add(a.replace(/x/g, 'X')); goods.add(a.replace(/\s+/g, '')); goods.add(a.replace(/\s*[×·]\s*/g, '*').replace(/²/g, '**2').replace(/−/g, '–')); }
  for (const t of goods) { if (!t.trim()) continue; nGood++; if (!j(t)) { errGood++; rep('REFUSÉ  ', where, t, a); } }
  const bad = new Set(['', 'xyz', '???']);
  const m = /^(oui|non|vrai|faux)\b/i.exec(a); if (m) bad.add({ oui: 'non', non: 'oui', vrai: 'faux', faux: 'vrai' }[m[1].toLowerCase()]);
  if (/[+−-]/.test(a) && /x/.test(a)) { bad.add(a.replace(/\+/, '#').replace(/−|-/, '+').replace('#', '−')); bad.add(a.replace(/\d/, d => String((+d + 1) % 10))); }
  for (const t of bad) { if (!t) { if (j(t)) { errBad++; rep('ACCEPTÉ ', where, t, a); } nBad++; continue; } nBad++; if (j(t) && t.trim().toLowerCase() !== a.toLowerCase()) { errBad++; rep('ACCEPTÉ ', where, t, a); } }
}

/* 1. exercices visuels et points de départ */
for (const id of Object.keys(MCVT.TR)) for (let s = 1; s <= N; s++) { const e = MCVT.tr(id, s); e.items.forEach(it => { if (!it.qcm) numericCase(`${id}:${s}:${it.k}`, it, t => MCVT.verdict(it, t).ok); }); }
for (const id of Object.keys(MCVT.DEP)) for (let s = 1; s <= N; s++) { const d = MCVT.dep(id, s); d.qs.forEach((q, i) => { if (q.kind !== 'qcm' && q.kind !== 'tap' && q.v != null) numericCase(`${id}:${s}:${i}`, q, t => MCVT.verdict(q, t).ok); }); }
/* 2. automatismes (même appel que l’appli) */
for (const c of Object.keys(AU.A)) for (let s = 1; s <= N; s++) AU.gen(c, s, 10).forEach((q, i) => { if (!q.choices && q.v != null) numericCase(`auto-${c}:${s}:${i}`, q, t => R.judgeNum({ v: q.v, tol: q.tol, u: R.unitFromText(q.a) }, t).ok); });
/* 3. mécanique */
for (const key of Object.keys(MCVT.MECH)) { const [c, k] = key.split('.'); for (let s = 1; s <= Math.min(N, 80); s++) MCVT.mech(c, +k, s * 7919).items.forEach((it, i) => {
  const w = `mec-${key}:${s}:${i}`;
  if (it.vs) { const got = it.vs.map(v => String(v).replace('.', ',')); [got.join(' ; '), got.join(' et '), got.slice().reverse().join(', '), got.join(' ou ').replace(/-/g, '−')].forEach(t => { nGood++; if (R.judgeItem(it, t) !== 'ok') { errGood++; rep('REFUSÉ  ', w, t, it.a); } }); }
  else if (it.v != null) numericCase(w, { v: it.v, tol: it.tol, a: it.a }, t => R.judgeItem(it, t) === 'ok');
  else textCase(w, it); }); }
/* 4. générateurs « G » */
for (const id of Object.keys(G.G)) for (let s = 1; s <= N; s++) { const q = G.make(id, s); if (!q.choices && q.v != null) numericCase(`G-${id}:${s}`, q, t => G.check(q, t)); }

console.log(`écritures justes testées : ${nGood} · refusées à tort : ${errGood}\nécritures fausses testées : ${nBad} · acceptées à tort : ${errBad}`);
if (errGood || errBad) process.exitCode = 1;
