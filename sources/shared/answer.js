/* Maths · 3ème Prépa-Métiers — lecture et jugement des réponses saisies par les élèves.
   Auteur : Tom Rougeaud · code écrit avec l’IA Claude Sonnet 5.5 (Anthropic).
   But : accepter toute écriture juste d’une même réponse, sans jamais valider une réponse fausse.
   - le moins s’écrit - − – — ou « moins » ; la virgule ou le point décimal ; les espaces de milliers ;
   - fois : * × · x X ; division / fraction : / ÷ ; puissance : ^2 ² **2 ; racine : √ racine( sqrt( ; pi : π pi ;
   - une phrase (« la réponse est 12 km ») est lue : on garde le nombre qui répond ; l’unité est vérifiée si elle est connue ;
   - une expression avec x se compare par calcul numérique (2x+4 = 4+2x = 2(x+2)) ;
   - un mot-réponse (oui, non, vrai, faux, un nom) ignore la casse, les accents et les petits mots.
   Aucune évaluation par eval ou Function : un petit analyseur arithmétique maison lit les expressions. */
(function (root) {
  'use strict';
  const HOLE = /□/;   /* case vide laissée par la mini-barre (shared/mathbar.js) : une réponse qui en contient n’est jamais validée */

  /* ===== 1. Unités : écriture normalisée → écritures acceptées (sans accent, en minuscules) ===== */
  const UNITS = {
    km: ['km', 'kilometre', 'kilometres'], m: ['m', 'metre', 'metres'], dm: ['dm', 'decimetre', 'decimetres'],
    cm: ['cm', 'centimetre', 'centimetres'], mm: ['mm', 'millimetre', 'millimetres'],
    t: ['t', 'tonne', 'tonnes'], kg: ['kg', 'kilo', 'kilos', 'kilogramme', 'kilogrammes'], g: ['g', 'gramme', 'grammes'],
    l: ['l', 'litre', 'litres'], dl: ['dl', 'decilitre', 'decilitres'], cl: ['cl', 'centilitre', 'centilitres'], ml: ['ml', 'millilitre', 'millilitres'],
    '€': ['€', 'eur', 'euro', 'euros'], '%': ['%', 'pourcent', 'pourcents', 'pourcentage'],
    h: ['h', 'heure', 'heures'], min: ['min', 'mn', 'minute', 'minutes'], s: ['s', 'sec', 'seconde', 'secondes'],
    km2: ['km²', 'km2'], m2: ['m²', 'm2'], cm2: ['cm²', 'cm2'], mm2: ['mm²', 'mm2'],
    m3: ['m³', 'm3'], dm3: ['dm³', 'dm3'], cm3: ['cm³', 'cm3'],
    'km/h': ['km/h', 'kmh', 'km.h-1', 'kmh-1'], 'm/s': ['m/s', 'ms-1', 'm.s-1'],
    '°': ['°', 'degre', 'degres'], ans: ['an', 'ans'], mois: ['mois'], jours: ['jour', 'jours'], pers: ['personne', 'personnes']
  };
  const UNIT_OF = {}; Object.keys(UNITS).forEach(k => UNITS[k].forEach(w => { UNIT_OF[w] = k; }));

  /* ===== 2. Outils de texte ===== */
  /* minuscules, sans accent (les symboles ° € % ² ³ √ π × ÷ restent), apostrophes simplifiées */
  const fold = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`´]/g, "'");
  const stripTags = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ');
  /* unité d’un mot isolé (ou null) */
  const unitOf = w => { w = fold(w).replace(/[.,;:!?]+$/g, ''); return Object.prototype.hasOwnProperty.call(UNIT_OF, w) ? UNIT_OF[w] : null; };

  /* préparation d’une écriture mathématique : une seule forme pour chaque idée */
  function prep(s) {
    let t = fold(s);
    t = t.replace(/([a-z])[′'](?=\s*\(|\s*=|\s*$)/g, '$1w')                     // f′(x), C′(q) : la dérivée est lue comme une lettre de plus
    t = t.replace(/[−–—‒﹣－]/g, '-')                                  // tous les moins
      .replace(/\bmoins\s*(?=[\d(√])/g, '-').replace(/\bplus\s*(?=[\d(√])/g, '+')
      .replace(/[×·∙⋅✕✖]/g, '*').replace(/\*\*/g, '^').replace(/÷/g, '/')
      .replace(/⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m, d) => '^-' + d.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)))
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, d => '^' + d.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)))
      .replace(/racine\s*(carree)?\s*(de)?\s*/g, '√').replace(/sqrt\s*/g, '√')
      .replace(/(\d),(?=\d)/g, '$1.')                              // virgule décimale
      .replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1')                       // espace de milliers
      .replace(/ | /g, ' ');
    return t;
  }

  /* ===== 3. Analyseur arithmétique (sans eval) =====
     Gère + - * / ^ ( ) √ π, la multiplication implicite (2x, 2(x+1), 3√2) et des variables lettre par lettre. */
  function tokenize(str, vars) {
    const out = []; let i = 0; const s = str;
    const hasX = vars && Object.prototype.hasOwnProperty.call(vars, 'x');
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; const lit = s.slice(i, j); if ((lit.match(/\./g) || []).length > 1 || lit === '.') return null; out.push({ t: 'n', v: parseFloat(lit), lit: true }); i = j; continue; }
      if ('+-*/^()'.includes(c)) { out.push({ t: c }); i++; continue; }
      if (c === '√') { out.push({ t: 'sqrt' }); i++; continue; }
      if (c === 'π') { out.push({ t: 'n', v: Math.PI }); i++; continue; }
      if (s.startsWith('pi', i) && !/[a-z]/.test(s[i + 2] || '')) { out.push({ t: 'n', v: Math.PI }); i += 2; continue; }
      if (/[a-z]/.test(c)) {
        /* x : variable si l’expression en a une, sinon signe « fois » entre deux nombres */
        if (c === 'x' && !hasX) {
          const prev = out[out.length - 1], rest = s.slice(i + 1).trimStart();
          if (prev && (prev.t === 'n' || prev.t === ')') && /^[0-9.(√π]/.test(rest)) { out.push({ t: '*' }); i++; continue; }
          return null;
        }
        if (vars && Object.prototype.hasOwnProperty.call(vars, c)) { out.push({ t: 'n', v: vars[c], isVar: true }); i++; continue; }
        return null;
      }
      return null;
    }
    return out;
  }
  function evalExpr(str, vars) {
    const tk = tokenize(prep(str), vars || {}); if (!tk || !tk.length) return NaN;
    let p = 0; const peek = () => tk[p] && tk[p].t;
    const startsAtom = () => { const t = peek(); return t === 'n' || t === '(' || t === 'sqrt'; };
    let bad = false;
    function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const o = tk[p++].t; const r = term(); v = o === '+' ? v + r : v - r; } return v; }
    function term() { let v = unary(); for (;;) { const t = peek(); if (t === '*' || t === '/') { p++; const r = unary(); v = t === '*' ? v * r : v / r; } else if (startsAtom() && !(tk[p - 1].lit && tk[p].lit)) { v = v * unary(); } else break; } return v; }
    function unary() { const t = peek(); if (t === '-') { p++; return -unary(); } if (t === '+') { p++; return unary(); } return power(); }
    function power() { const b = atom(); if (peek() === '^') { p++; const e = unary(); return Math.pow(b, e); } return b; }
    function atom() {
      const t = tk[p]; if (!t) { bad = true; return NaN; }
      if (t.t === 'n') { p++; return t.v; }
      if (t.t === '(') { p++; const v = expr(); if (peek() !== ')') { bad = true; return NaN; } p++; return v; }
      if (t.t === 'sqrt') { p++; const a = atom(); return Math.sqrt(a); }
      bad = true; return NaN;
    }
    const v = expr(); if (bad || p !== tk.length || !Number.isFinite(v)) return NaN; return v;
  }

  /* ===== 4. Lecture d’un nombre dans une écriture libre =====
     Renvoie { v, unit } pour une écriture « propre » (12 ; −3,5 ; 3/4 ; 2×6 ; 12 km), sinon null. */
  function readPure(str) {
    let t = prep(str).trim();
    t = t.replace(/^[^\d(√π+\-.]*?(?==|\d|\(|√|π|\+|-|\.)/, '');            // « résultat : » avant le calcul
    if (t.includes('=')) t = t.split('=').filter(z => z.trim() !== '').pop() || '';   // 4×3 = 12 → 12
    t = t.replace(/[\s.;!]+$/g, '').trim();
    let unit = null;
    const m = /^(.*?[\d)π])\s*([a-z°€%]+(?:\/[a-z]+)?(?:\.[a-z]+-?\d)?)$/.exec(t);   // unité collée ou séparée
    if (m && unitOf(m[2]) && !/^x$/.test(m[2])) { unit = unitOf(m[2]); t = m[1]; }
    const v = evalExpr(t, {});
    return Number.isFinite(v) ? { v, unit } : null;
  }

  /* tous les nombres d’une phrase : [{ v, unit, i }] (i = rang du mot) */
  function candidates(str, hint) { if (HOLE.test(String(str))) return [];
    /* 1.200 = 1 200 seulement si l’attendu dépasse 1000 et que le point n’est pas une décimale (pas de « 1 477.811 ») */
    let s = prep(Number.isFinite(hint) && Math.abs(hint) >= 1000 ? String(str).replace(/(?<![\d\s.,])\d{1,3}(?:\.\d{3})+(?![\d.,])/g, z => z.replace(/\./g, '')) : str);
    const whole = readPure(s); if (whole) return [{ v: whole.v, unit: whole.unit, i: 0 }];
    s = s.replace(/(\d)(?=[a-z°€%])/g, '$1 ');                                // 12km → 12 km ; 12% → 12 %
    const raw = s.split(/\s+/).filter(Boolean), res = []; let cur = [], idx = 0;
    const isNum = w => /^[-+]?[(√π]*[\d.π][\d.]*\)*(\^-?\d+)?\)*$/.test(w);
    const mathy = w => /^[-+]?[\d.(√π][\d.+\-*\/^()√π=]*$/.test(w) || /^[-+*\/^x=]$/.test(w);
    const flush = k => {
      if (!cur.length) return; let span = cur.join(' ').replace(/^[^\d(√π-]+|[^\d)π]+$/g, '');
      const unitW = raw[k] ? unitOf(raw[k]) : null;
      if (/\d|π/.test(span)) { if (span.includes('=')) span = span.split('=').filter(z => z.trim()).pop() || ''; const v = evalExpr(span, {}); if (Number.isFinite(v)) res.push({ v, unit: unitW, i: idx++ }); }
      cur = [];
    };
    for (let k = 0; k < raw.length; k++) {
      const punct = /[;,:!?]+$/.test(raw[k]), w = raw[k].replace(/[;,:!?]+$/, '');
      if (mathy(w)) {
        const last = cur[cur.length - 1];
        if (last && isNum(last) && isNum(w) && !/^[-+]/.test(w.slice(0, 1)) ) flush(k);        // deux nombres de suite = deux réponses
        else if (last && isNum(last) && isNum(w)) flush(k);
        cur.push(w); if (punct) flush(k + 1);
      } else flush(k);
    }
    flush(raw.length);
    return res;
  }

  /* nombre de décimales d’une écriture (zéros inutiles ignorés) : « 8,50 » → 1 ; « 8,54 » → 2 */
  function decimalsOf(str) {
    const m = /(\d)[.,](\d+)(?!\d)/.exec(prep(str).replace(/\s/g, ''));
    return m ? m[2].replace(/0+$/, '').length : 0;
  }

  /* unité attendue d’après un texte (« 12,5 cm », « en km », « (€) ») ; null si inconnue */
  function unitFromText(txt) {
    const t = fold(stripTags(txt)).replace(/[()]/g, ' ');
    let m = /\ben\s+(?:\w+\s+)?(km\/h|m\/s|km²|m²|cm²|m³|cm³|km2|m2|cm2|m3|cm3|kilometres?|metres?|centimetres?|millimetres?|kilos?|kilogrammes?|grammes?|litres?|centilitres?|millilitres?|euros?|heures?|minutes?|secondes?|degres?|pourcent|km|cm|mm|kg|ml|cl|dl|min|h|m|g|l|s|€|%|°)(?![a-z])/.exec(t);
    if (m) return unitOf(m[1]);
    m = /[\d\s]([a-z°€%]+(?:\/[a-z]+)?)\s*[.?!:]*\s*$/.exec(t);
    return m ? unitOf(m[1]) : null;
  }

  /* ===== 5. Jugement d’une réponse numérique =====
     it = { v, tol, u? (unité attendue), err? : [{ v, m }] } ; renvoie { ok, empty?, unitBad?, round?, msg?, got? } */
  const roundDigits = tol => { if (!(tol > 1e-6)) return null; const d = -Math.log10(2 * (tol - 1e-9)); return Math.abs(d - Math.round(d)) < 1e-6 && d >= 0 && d <= 6 ? Math.round(d) : null; };
  /* réponse attendue « algébrique » : lettres isolées (x, f, n…) et aucun vrai mot */
  const isAlg = E => { const nu = prep(stripTags(E)).replace(/√/g, ''); return !/[a-z]{3,}/.test(nu) && /(^|[^a-z])[a-z]([^a-z]|$)/.test(nu); };
  function judgeNum(it, s, ctx) { if (HOLE.test(String(s))) return { ok: false, got: NaN, msg: 'Complète d’abord les cases □.' };
    const raw = String(s == null ? '' : s); if (raw.trim() === '') return { ok: false, empty: true };
    if (it.a != null && needsText(it.a) && isAlg(it.a) && exprMatch(it.a, raw)) return { ok: true };       // réponse écrite « 5x » acceptée
    if (/\dx(?![\d(])|[+\-*\/^]\s*x\b|\bx\s*[+\-^]/.test(prep(raw))) return { ok: false };   // une expression en x n’est pas un nombre
    const cands = candidates(raw, it.v); if (!cands.length) return { ok: false };
    const tol = it.tol == null ? 1e-6 : it.tol, wantU = (ctx && ctx.unit) || it.u || (it.a != null ? unitFromText(it.a) : null) || null;
    const near = c => Math.abs(c.v - it.v) <= tol;
    let c;
    if (cands.length === 1) c = cands[0];
    else c = cands.find(z => wantU && z.unit === wantU && near(z)) || cands[cands.length - 1];   // sinon : le dernier nombre de la phrase
    const got = c.v;
    if (!near(c)) {
      const e = (it.err || []).find(e => Math.abs(got - e.v) <= Math.max(tol, 1e-6));
      return { ok: false, got, msg: e ? e.m : null };
    }
    if (c.unit && wantU && c.unit !== wantU) return { ok: false, got, unitBad: true, msg: 'Le nombre est bon, mais vérifie l’unité de ta réponse.' };
    const d = roundDigits(tol);      // la valeur attendue est déjà arrondie : un nombre plus long (8,54 pour 8,5) n’est pas un arrondi
    if (d != null && d <= 4 && Math.abs(it.v - Math.round(it.v * Math.pow(10, d)) / Math.pow(10, d)) < 1e-9) { const typed = decimalsOf(raw); if (typed > d && Math.abs(got - it.v) > 1e-9) return { ok: false, got, round: true, msg: 'Arrondis ta réponse comme demandé dans la question.' }; }
    return { ok: true, got };
  }

  /* ===== 6. Expressions avec une lettre (2x+4 = 4+2x = 2(x+2)) ===== */
  const PTS = [2, 5, -3, 0.5, 7, 1.5, -1.25];
  const lettersIn = s => { const set = new Set(); const t = prep(s).replace(/racine|sqrt|pi/g, ''); (t.match(/[a-z]/g) || []).forEach(c => set.add(c)); return [...set]; };
  const sameFn = (A, B, vars) => PTS.every(p => { const env = {}; vars.forEach((v, i) => { env[v] = p + i * 0.37; }); const a = evalExpr(A, env), b = evalExpr(B, env); return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(a)); });
  function exprMatch(expected, typed) {
    const E = stripTags(expected).replace(/[\s.;!]+$/, ''), T = stripTags(typed).replace(/[\s.;!]+$/, '');
    if (T.trim() === '') return false;
    const vars = lettersIn(E);
    /* solution du type « x = 5 » : on accepte x = 5, 5 = x, ou seulement 5 */
    const sol = /^\s*([a-z])\s*=\s*(.+)$/i.exec(prep(E));
    if (sol) {
      const val = evalExpr(sol[2], {}); if (!Number.isFinite(val)) return false;
      const tt = prep(T).trim(); const m1 = new RegExp('^' + sol[1] + '\\s*=\\s*(.+)$').exec(tt), m2 = new RegExp('^(.+?)\\s*=\\s*' + sol[1] + '$').exec(tt);
      const got = m1 ? evalExpr(m1[1], {}) : m2 ? evalExpr(m2[1], {}) : tt.includes('=') ? NaN : evalExpr(tt, {});
      return Number.isFinite(got) && Math.abs(got - val) < 1e-9;
    }
    if (prep(E).includes('=') || prep(T).includes('=')) {                    // équation : mêmes solutions si (G − D) est proportionnel
      const sp = z => { const q = prep(z).split('='); return q.length === 2 ? q : null; }, a = sp(E), b = sp(T); if (!a || !b) return false;
      const f = (q, env) => evalExpr(q[0], env) - evalExpr(q[1], env);
      const rs = PTS.map(p => { const env = {}; vars.forEach((v, i) => { env[v] = p + i * 0.37; }); return [f(a, env), f(b, env)]; });
      if (rs.some(r => !Number.isFinite(r[0]) || !Number.isFinite(r[1]))) return false;
      const k = rs.find(r => Math.abs(r[0]) > 1e-9); if (!k || Math.abs(k[1]) < 1e-9) return false; const ratio = k[1] / k[0];
      return rs.every(r => Math.abs(r[1] - ratio * r[0]) < 1e-7 * Math.max(1, Math.abs(r[1])));
    }
    const tl = lettersIn(T); if (tl.some(c => !vars.includes(c))) return false;
    return sameFn(E, T, vars);
  }

  /* ===== 7. Réponses en mots ===== */
  const STOP = new Set(['la', 'le', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd', 'est', 'sont', 'c', 'ce', 'cest', 'ca', 'cela', 'il', 'elle', 'on', 'donc', 'alors', 'reponse', 'vaut', 'egal', 'egale', 'environ', 'a', 'au', 'aux', 'en', 'qu', 'que']);
  const words = s => fold(stripTags(s)).replace(/[^a-z0-9€%°\s]/g, ' ').split(/\s+/).filter(Boolean);
  const core = s => words(s).filter(w => !STOP.has(w));
  const YES = ['oui', 'ouais', 'yes'], NO = ['non', 'nan', 'no', 'nop'];
  function yesNo(expected, typed) {
    const e = words(expected)[0]; const w = words(typed);
    const grp = { oui: YES, non: NO, vrai: ['vrai', 'v', 'juste'], faux: ['faux', 'f', 'fausse'] }[e]; if (!grp) return null;
    const other = Object.keys({ oui: 1, non: 1, vrai: 1, faux: 1 }).filter(k => k !== e).map(k => ({ oui: YES, non: NO, vrai: ['vrai', 'juste'], faux: ['faux', 'fausse'] }[k])).flat();
    if (w.some(x => other.includes(x))) return false;
    return grp.includes(w[0]) || w.some(x => grp.includes(x) && x.length > 1);
  }
  /* 'ok' juste ; 'cmp' à comparer avec la correction (réponse rédigée) ; 'ko' fausse */
  function textMatch(expected, typed) {
    const yn = yesNo(expected, typed); if (yn !== null) return yn ? 'ok' : 'ko';
    const a = core(expected), b = core(typed); if (!b.length) return 'ko';
    if (a.join(' ') === b.join(' ')) return 'ok';
    if (a.length && a.every(w => b.includes(w)) && b.length <= a.length + 4) return 'ok';
    const na = words(expected).join(''), nb = words(typed).join(''); if (na && na === nb) return 'ok';
    return 'cmp';
  }

  /* ===== 8. Jugement universel d’une réponse écrite attendue sous forme de texte ===== */
  /* expected : texte de la correction (« 12,5 cm », « 3x + 5 », « oui », « un losange ») ; typed : saisie de l’élève ; opts : { unit, text (consigne) } */
  function judgeText(expected, typed, opts) { if (HOLE.test(String(typed))) return 'ko';
    const E = stripTags(expected).trim(), T = String(typed == null ? '' : typed).trim(), cons = fold((opts && opts.text) || '');
    if (!T) return 'ko';
    if (/^\s*=/.test(E)) {                                                // formule de tableur : =NB.SI(B2:B37;22)
      const f = z => fold(z).replace(/[\s$]/g, '').replace(/,/g, ';').replace(/[.;]+$/, '');
      return f(E) === f(T) ? 'ok' : 'ko';
    }
    if (!needsText(E)) {                                                  // réponse numérique (avec ou sans unité)
      const pure = readPure(E);
      if (pure) { const r = judgeNum({ v: pure.v, tol: 1e-6 + Math.abs(pure.v) * 1e-9, u: pure.unit || (opts && opts.unit) || null }, T); return r.ok ? 'ok' : 'ko'; }
      return textMatch(E, T);
    }
    if (isAlg(E)) {                                                          // expression ou équation avec une lettre
      if (exprMatch(E, T)) return (/^factorise/.test(cons) && !/\(/.test(T)) || (/^developpe/.test(cons) && /\(/.test(T)) ? 'ko' : 'ok';
      return 'ko';
    }
    return textMatch(E, T);
  }

  /* ===== 8 bis. Jugement d’un exercice de « Mécanique » (nombre, plusieurs nombres, expression, mot) =====
     it = { t (consigne), a (correction écrite), v?, tol?, vs? } ; renvoie 'ok', 'ko' ou 'cmp' */
  function judgeItem(it, s) { if (HOLE.test(String(s))) return 'ko';
    s = String(s == null ? '' : s).trim(); if (!s) return 'ko';
    if (it.vs) {
      const got = candidates(s).map(c => c.v).sort((a, b) => a - b), want = it.vs.slice().sort((a, b) => a - b), uniq = a => a.filter((v, i) => a.indexOf(v) === i), g = uniq(got), w = uniq(want);
      return g.length === w.length && g.every((v, i) => Math.abs(v - w[i]) < 1e-6) ? 'ok' : 'ko';
    }
    if (it.v != null) return judgeNum({ v: it.v, tol: it.tol, u: unitFromText(it.a) }, s).ok ? 'ok' : 'ko';
    return judgeText(it.a, s, { text: it.t });
  }

  /* ===== 9. Clavier : faut-il le clavier complet pour cette réponse ? ===== */
  function needsText(expected) {
    const t = fold(stripTags(expected)).replace(/km\/h|m\/s/g, '');
    const noUnits = t.replace(/[a-z²³°€%]+/g, w => unitOf(w) ? ' ' : w);
    return /[a-z]/.test(noUnits.replace(/racine|sqrt|pi/g, ''));
  }

  /* ===== 10. Compatibilité : remplace le lecteur de nombres de gens.js ===== */
  function parse(s) { if (HOLE.test(String(s))) return NaN;
    if (s == null) return NaN;
    const c = candidates(String(s));
    return c.length ? c[c.length - 1].v : NaN;
  }
  const check = (it, s) => judgeNum(it, s).ok;

  const API = { UNITS, fold, prep, evalExpr, readPure, candidates, decimalsOf, unitFromText, unitOf, judgeNum, exprMatch, textMatch, judgeText, judgeItem, needsText, parse, check, roundDigits };
  root.MCVR = API;
  /* gens.js garde sa fonction parse : on la remplace pour que tout le code existant en profite */
  const G = typeof module !== 'undefined' ? require('./gens.js').MCVG : root.MCVG;
  if (G) {
    G.parse = parse;
    if (!G.formOK) G.check = check;                                   // chaîne simple (3e)
    else { const old = G.check; G.check = (it, s) => old(it, s) && !judgeNum(it, s).unitBad; }   // chaîne avec arrondi et fraction irréductible (CAP, Bac Pro) : on garde ses règles et on ajoute l’unité
    { const g0 = G.check; G.check = (it, s) => !HOLE.test(String(s)) && g0(it, s); }   // case □ restante : refusée
  }
})(typeof module !== 'undefined' ? module.exports : window);
