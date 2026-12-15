/* Maths · CAP — application (aucune donnée envoyée : tout reste sur l’appareil).
   Auteur : Tom Rougeaud · code écrit avec Claude Sonnet 5.5 (Anthropic).
   Chaque chapitre suit le manuel imprimé page par page : sommaire des pages, un écran par page (« Page 9 du manuel »),
   mêmes exercices, mêmes numéros, mêmes nombres ; un encart dit à chaque fois de quoi il s’agit (leçon, exercice, évaluation…).
   Ce qui n’est pas dans le manuel est rangé dans l’écran « hors manuel ». */
(function () {
  'use strict';
  const DATA = JSON.parse(document.getElementById('mcv-data').textContent);
  const M = window.MCVG, TR = window.MCVT;
  const APP = 'mcvcap', VER = 'v1', KEY = k => `${APP}.${VER}.${k}`;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /* ---------- pages du manuel imprimé (relevées à la fabrication du PDF : content/pages3.json) ---------- */
  const PCH = (DATA.pages && DATA.pages.ch) || {};
  const pagesOf = c => (PCH[c.id] || { pages: {} }).pages;
  /* page du manuel où se trouve un élément : kind 'n' (notion), 'x' (exercice, id complet), 'op', 'dep', 'auto', 'job', 'point', 'ev' */
  const findPg = (c, kind, id) => { const P = pagesOf(c); for (const p of Object.keys(P).map(Number).sort((a, b) => a - b)) if (P[p].some(it => it[0] === kind && (id == null || String(it[1]) === String(id)))) return p; return 0; };
  const pgChip = (c, k, id) => { const v = findPg(c, k, k === 'x' ? c.id + '-' + id : id); return v ? `<span class="pgref" title="Page du manuel imprimé">📖 p. ${v}</span>` : ''; };
  /* numéro d’exercice dans le manuel imprimé, par identifiant complet (« c1-m2 ») */
  const NUMS = {}; Object.values(PCH).forEach(ch => Object.values(ch.pages).forEach(l => l.forEach(it => { if (it[0] === 'x' && it[2]) NUMS[it[1]] = it[2]; })));
  const CH = DATA.chapitres, byId = Object.fromEntries(CH.map(c => [c.id, c]));
  const rnd9 = () => Math.floor(Math.random() * 1e9);
  /* nombres du manuel (même graine que la fabrication du PDF) ou nombres aléatoires (mode projection / différenciation) */
  const alea = () => !!store.get('modeAlea', false);
  /* ---------- mêmes exercices que le manuel : tirage « du manuel » par défaut, autre tirage sur demande ---------- */
  const REFD = DATA.ref || { pages: {}, annexe: {}, num: {}, flash: {} };
  const PROFON = () => !!store.get('preferences', { texte: 1 }).prof;
  const pgK = key => { const v = REFD.pages[key], w = (REFD.annexe || {})[key];
    return (v ? `<span class="pgref" title="Page du manuel imprimé : la même dans le manuel élève et dans le manuel professeur">📖 p. ${v}</span>` : '') + (w ? `<span class="pgref pgprof" title="Détail des calculs : annexe du manuel professeur, page indiquée">🧮 annexe p. ${w}</span>` : ''); };
  const numOf = (eid, d) => (NUMS[eid] != null ? NUMS[eid] : d);
  const manBtn = (isMan, attr, labNew) => isMan ? `<span class="manb" title="Mêmes nombres que le manuel imprimé">📘 Données du manuel</span><button class="btn sm ghost" ${attr[0]}>🎲 ${labNew}</button>` : `<button class="btn sm ghost" ${attr[1]}>📘 Données du manuel</button><button class="btn sm ghost" ${attr[0]}>🎲 Autres données</button>`;
  const profBox = html => `<div class="profbox"><b>✔️ Corrigé</b>${html}</div>`;

  /* ---------- stockage local, avec repli en mémoire ---------- */
  const MEM = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY(k)); return v == null ? (k in MEM ? MEM[k] : d) : JSON.parse(v); } catch (e) { return k in MEM ? MEM[k] : d; } },
    set(k, v) { MEM[k] = v; try { localStorage.setItem(KEY(k), JSON.stringify(v)); } catch (e) { /* stockage indisponible : on garde en mémoire */ } },
    clear() { Object.keys(MEM).forEach(k => delete MEM[k]); try { Object.keys(localStorage).filter(k => k.startsWith(`${APP}.`)).forEach(k => localStorage.removeItem(k)); } catch (e) { } }
  };
  const prog = () => store.get('progression', {});
  const setProg = (cid, ex, val) => { const p = prog(); p[cid] = p[cid] || {}; p[cid][ex] = Object.assign({}, p[cid][ex], val, { date: new Date().toISOString().slice(0, 10) }); store.set('progression', p); };
  const prefs = () => store.get('preferences', { texte: 1 });

  /* ---------- lecture à voix haute (voix de l’appareil, rien n’est envoyé) ---------- */
  const canSpeak = 'speechSynthesis' in window;
  function speak(text) {
    if (!canSpeak) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/\s+/g, ' ').replace(/×/g, ' fois ').replace(/÷/g, ' divisé par ').replace(/−/g, ' moins ')); u.lang = 'fr-FR'; u.rate = .92; const v = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { }
  }
  const sayBtn = sel => canSpeak ? `<button class="say" data-say="${sel}" aria-label="Écouter">🔊</button>` : '';

  /* ---------- encouragements : on félicite la démarche ---------- */
  const BRAVO = ['✅ Juste ! Tu as suivi la méthode : c’est le bon réflexe.', '✅ Bravo, c’est exact.', '✅ Exact ! Tu peux vérifier l’ordre de grandeur : il est cohérent.', '✅ Bien joué : calcul juste et propre.', '✅ C’est ça ! Tu progresses.'];
  const bravo = () => BRAVO[Math.floor(Math.random() * BRAVO.length)];
  const CPS = { app: 'S’approprier', ana: 'Analyser', rea: 'Réaliser', val: 'Valider', com: 'Communiquer' }, ORD = ['app', 'ana', 'rea', 'val', 'com'];

  /* ---------- progression et « Je sais faire » ---------- */
  const doneOf = (c, id) => { if (/^n\d/.test(id)) return !!((prog()[c.id] || {})['lc' + id.slice(1)] || {}).ok; const s = (prog()[c.id] || {})[id] || {}; return !!(s.fait || s.ok); };
  const progressOf = c => { const ids = [...c.entraine.map(e => e.id), ...c.probs.map(p => p.id)]; const done = ids.filter(id => doneOf(c, id)).length; return { done, total: ids.length, pct: Math.round(done / ids.length * 100) }; };
  const saisList = c => `<ul class="sais">${c.bilan.map(([t, ids]) => { const ok = ids.every(id => doneOf(c, id)); return `<li class="${ok ? 'on' : ''}"><span class="sk">${ok ? '✓' : ''}</span><span>${t}</span></li>`; }).join('')}</ul>`;

  /* ---------- accueil ---------- */
  function home() {
    return `<section class="hero">${DATA.deco ? `<div class="hero-deco" aria-hidden="true">${DATA.deco}</div>` : ''}<div class="hero-l"><span class="sigma">Σ</span></div><div><p class="kick">Mathématiques – Examen du CAP</p><h1>CAP Maths</h1><p class="sub">Pop culture et CCF · séries, cinéma, jeux, métiers</p></div></section>
    <p class="lead">Choisis un chapitre. Chacun part d’une référence de la pop culture, avec de vraies données : une leçon où chaque notion se découvre pas à pas, des méthodes, de l’entraînement corrigé tout de suite, des problèmes, puis une évaluation au format du CCF.</p>
    <div class="grid">${CH.map(c => { const p = progressOf(c), ev = ((prog()[c.id] || {}).ev || {}).best; return `<a class="card c-${c.col}" href="#/${c.id}"><span class="card-n">${c.n}</span><span class="card-i">${c.icone}</span><span class="card-t">${esc(c.titre)}</span><span class="card-d">${esc(c.dom)}</span><span class="bar"><i style="width:${p.pct}%"></i></span><span class="card-p">${p.done} / ${p.total} exercices réussis${ev != null ? ` · 🎯 ${String(ev).replace('.', ',')}/20` : ''}</span></a>`; }).join('')}</div>
    <div class="tiles"><a class="tile" href="#/college">🔗 <b>Ce que tu sais déjà</b><span>Ce que chaque chapitre reprend du collège</span></a><a class="tile" href="#/ccf">🎓 <b>Trois CCF blancs</b><span>45 minutes, sur 10 points</span></a><a class="tile" href="#/glossaire">🔤 <b>Glossaire visuel</b><span>Tous les mots, avec un schéma</span></a>${DATA.pdf ? `<a class="tile" href="${DATA.pdf}" download>📘 <b>Le manuel PDF</b><span>Tout le manuel, à imprimer ou à lire hors ligne</span></a>` : `<span class="tile" aria-disabled="true">📘 <b>Le manuel PDF</b><span>Bientôt disponible</span></span>`}<a class="tile" href="#/donnees">💾 <b>Mes données</b><span>Exporter, importer, effacer, taille du texte</span></a></div>
    ${DATA.pdfch ? `<details class="dl3"><summary>📥 Télécharger le manuel chapitre par chapitre (PDF)</summary><ul>${CH.map(c => `<li><a href="${pdfOf(c)}" download>${c.icone} <b>Chapitre ${c.n}</b> · ${esc(c.titre)}</a></li>`).join('')}${DATA.pdfccf ? `<li><a href="${DATA.pdfccf}" download>🎓 <b>Les trois CCF blancs</b></a></li>` : ''}</ul><p class="small">Chaque PDF reprend les pages du manuel imprimé pour ce chapitre : leçons, calculs, exercices, problèmes et évaluation.</p></details>` : ''}`;
  }

  /* ---------- le chapitre, dans l’ordre exact du manuel imprimé ----------
     Une « page » de l’appli = une page du manuel (mêmes exercices, mêmes numéros, même ordre).
     L’évaluation (2 pages dans le manuel) forme un seul écran, car elle se rend d’un seul coup. */
  const pdfOf = c => DATA.pdfch ? DATA.pdfch.replace('{n}', c.n) : '';
  const rawOf = (c, eid) => eid.slice(c.id.length + 1);                      // 'c1-m2' → 'm2'
  const xKind = raw => /^m\d/.test(raw) ? 'm' : /^s\d/.test(raw) ? 's' : /^e\d/.test(raw) ? 'e' : 'p';   // mécanique, Scratch, exercice, problème
  const exNum = (c, raw) => NUMS[c.id + '-' + raw] || '';
  function steps(c) {
    const P = pagesOf(c), out = [];
    Object.keys(P).map(Number).sort((a, b) => a - b).forEach(p => {
      const items = P[p], isEv = items.some(it => it[0] === 'ev' || it[0] === 'evx');
      if (isEv) { const last = out[out.length - 1]; if (last && last.ev) last.to = p; else out.push({ p, to: p, ev: true, items }); }
      else out.push({ p, to: p, items });
    });
    return out;
  }
  const pgTxt = st => st.to > st.p ? `${st.p}–${st.to}` : `${st.p}`;
  /* icône et intitulé d’un élément d’une page du manuel */
  function itemInfo(c, it) {
    const [k, id, num] = it;
    if (k === 'op') return ['🎬', 'Ouverture du chapitre'];
    if (k === 'dep') return ['🚀', 'Point de départ'];
    if (k === 'auto') return ['⚡', 'Automatismes · pour démarrer'];
    if (k === 'n') return ['📘', `Notion ${id} · ${c.notions[+id - 1].titre}`];
    if (k === 'x') { const raw = rawOf(c, id), t = xKind(raw);
      if (t === 'm') { const m = mechSet(c, +raw.slice(1)); return ['🔧', `Exercice ${num} · Mécanique${m ? ' · ' + m.titre : ''}`]; }
      if (t === 's') { const sx = (c.scratch || [])[+raw.slice(1) - 1]; return ['🐱', `Exercice ${num} · Je programme${sx ? ' · ' + sx.titre : ''}`]; }
      if (t === 'p') { const p = findP(c, raw); return ['🧩', `Exercice ${num} · ${p ? p.titre : ''}`]; }
      const e = c.entraine.find(x => x.id === raw); return ['✏️', `Exercice ${num} · ${e ? genOf(c, e).titre : ''}`]; }
    if (k === 'job') return ['🧑‍🔧', 'Les maths dans un contexte professionnel'];
    if (k === 'point') return ['✅', 'Je fais le point'];
    return ['🎯', 'S’évaluer au format du CCF'];
  }
  /* éléments d’une page qui méritent une ligne dans le sommaire */
  const listed = (c, st) => st.ev ? [['ev', '']] : st.items;
  /* une page est « faite » quand tout ce qui s’y suit (notion vue, exercice réussi, évaluation tentée) est fait */
  function itemDone(c, it) {
    const [k, id] = it, p = prog()[c.id] || {};
    if (k === 'dep') return !!(p.dep || {}).ok;
    if (k === 'n') return !!(p['lc' + id] || {}).ok;
    if (k === 'ev') return ((p.ev || {}).best) != null;
    if (k === 'x') { const raw = rawOf(c, id); if (xKind(raw) === 'e' || xKind(raw) === 'p') return doneOf(c, raw); }
    return null;                                                             // non suivi (mécanique, Scratch, intertitres)
  }
  function stepDone(c, st) { const r = (st.ev ? [['ev', '']] : st.items).map(it => itemDone(c, it)).filter(v => v != null); return r.length ? r.every(Boolean) : null; }
  const lastPg = c => (store.get('dernierePage', {}) || {})[c.id];

  /* en-tête du chapitre (sans onglets : le déroulé est celui du manuel) */
  const chHead = c => `<section class="chead2 c-${c.col}"><a class="back" href="#/">← Chapitres</a><p class="ck">Chapitre ${c.n} · ${esc(c.dom)}</p><h1>${c.icone} ${esc(c.titre)}</h1><p class="sous">${esc(c.sous || '')}</p>
      <p class="hbtns">${pdfOf(c) ? `<a class="btn ghost" href="${pdfOf(c)}" download>📄 PDF du chapitre</a>` : ''}<button class="btn ghost" data-sais>✅ Je sais faire</button></p><div class="saisbox" hidden>${saisList(c)}</div></section>`;

  /* sommaire du chapitre : la liste des pages du manuel, dans l’ordre */
  function overview(c) {
    const S = steps(c); if (!S.length) return `<p class="panel">Le déroulé de ce chapitre n’est pas disponible.</p>`;
    const lp = lastPg(c), go = lp && S.some(s => s.p === lp) ? lp : S[0].p, first = go === S[0].p;
    const rows = S.map(st => { const d = stepDone(c, st);
      return `<a class="pgrow c-${c.col}${d ? ' done' : ''}" href="#/${c.id}/p${st.p}"><span class="pgn"><small>page</small>${pgTxt(st)}</span><span class="pgl">${listed(c, st).map(it => { const [ic, t] = itemInfo(c, it); return `<span class="pgl1"><i>${ic}</i>${esc(t)}</span>`; }).join('')}</span><span class="pgd" aria-label="${d ? 'fait' : ''}">${d ? '✓' : '›'}</span></a>`; }).join('');
    return `<div class="panel pgintro"><p><b>📖 L’appli suit le manuel imprimé, page par page.</b> Chaque écran porte le numéro de la page du manuel : <b>pages ${S[0].p} à ${S[S.length - 1].to}</b> pour ce chapitre. Même ordre, mêmes numéros d’exercices que sur le papier.</p><p><a class="btn big" href="#/${c.id}/p${go}">${first ? `▶ Commencer à la page ${S[0].p}` : `↩ Reprendre à la page ${go}`}</a></p></div>
      <h2 class="etape">Les pages du chapitre ${c.n}</h2><nav class="pgl-list" aria-label="Pages du chapitre">${rows}</nav>
      <h2 class="etape">Dans l’appli, en plus du manuel</h2><p class="small">Ces écrans n’existent pas dans le manuel imprimé : ils sont là pour aller plus loin.</p><p><a class="btn ghost" href="#/${c.id}/bonus">🧭 Méthode résolue, simulateur, mots à connaître</a> <a class="btn ghost" href="#/college">🔗 Ce que tu sais déjà</a></p>`;
  }

  /* encart « type de contenu » : dit à l’élève s’il est dans la leçon, la méthode, un exercice, l’évaluation… */
  const KINDS = { op: ['k-ouv', '🎬', 'Ouverture du chapitre'], dep: ['k-dep', '🚀', 'Point de départ'], auto: ['k-dep', '⚡', 'Point de départ · automatismes'], n: ['k-lec', '📘', 'Leçon · découvrir, méthode pas à pas, retenir'], m: ['k-mec', '🔧', 'Entraînement · calculs'], e: ['k-exo', '✏️', 'Exercice'], s: ['k-pro', '🐱', 'Programmation'], p: ['k-pbm', '🧩', 'Problème'], fl: ['k-mec', '⚡', 'Pour garder la forme · calcul mental'], job: ['k-job', '🧑‍🔧', 'Métier'], point: ['k-bil', '✅', 'Bilan · je fais le point'], ev: ['k-eva', '🎯', 'Évaluation au format du CCF'], plus: ['k-pro', '🖥️', 'Dans l’appli seulement'] };
  const kindOf = (c, it) => { const [k, id] = it; if (k !== 'x') return KINDS[k]; const raw = rawOf(c, id), t = xKind(raw);
    if (t === 'p') { const p = findP(c, raw); return [KINDS.p[0], KINDS.p[1], KINDS.p[2] + (p ? (p.defi ? ' · défi' : ET[p.etape] ? ' · ' + ET[p.etape].toLowerCase() : '') : '')]; }
    return KINDS[t]; };
  const kindTag = (c, it, num) => { const t = kindOf(c, it); return t ? `<p class="kindtag ${t[0]}"><span aria-hidden="true">${t[1]}</span> ${t[2]}${num ? ` · n° ${num}` : ''}</p>` : ''; };
  const keyOf = (c, it) => it[0] === 'x' ? 'x|' + it[1] : it[0] === 'n' ? 'n|' + c.id + '|' + it[1] : it[0] === 'dep' ? 'dep|' + c.id : it[0] === 'auto' ? 'auto|' + c.id : null;
  const flashItem = (c, key) => { const h = flashApp(c, key); return h ? kindTag(c, ['fl', '']) + h : ''; };
  function renderItem(c, it) { const h = renderItem0(c, it); return h ? kindTag(c, it, it[0] === 'x' ? it[2] : '') + h : h; }
  function renderItem0(c, it) {
    const [k, id] = it;
    if (k === 'op') return openingApp(c);
    if (k === 'dep') return depApp(c);
    if (k === 'auto') return autoApp(c);
    if (k === 'n') return leconArt(c, c.notions[+id - 1], +id - 1);
    if (k === 'x') { const raw = rawOf(c, id), t = xKind(raw), n = +raw.slice(1);
      if (t === 'm') return mechApp(c, n);
      if (t === 's') return scratchCard(c, c.scratch[n - 1], n - 1);
      if (t === 'p') return probCard(c, findP(c, raw), exNum(c, raw));
      const e = c.entraine.find(x => x.id === raw); return trCard(c, e, c.entraine.indexOf(e)); }
    if (k === 'job') return metierCard(c);
    if (k === 'point') return `<article class="pt c-${c.col}"><div class="ex-h"><span class="num2">✅</span><span class="ex-t">Je fais le point</span></div><p class="cons">Je coche quand je sais faire seul(e). L’appli coche aussi cette liste au fil des réussites.</p>${saisList(c)}</article>`;
    return '';
  }
  /* une page du manuel : bandeau fixe « Page X », puis ses éléments dans l’ordre */
  function pageView(c, p) {
    const S = steps(c), i = S.findIndex(s => p >= s.p && p <= s.to); if (i < 0) return overview(c);
    const st = S[i], prev = S[i - 1], next = S[i + 1], mem = store.get('dernierePage', {}) || {}; mem[c.id] = st.p; store.set('dernierePage', mem);
    const last = S[S.length - 1].to, first = S[0].p;
    const bar = `<div class="pgbar c-${c.col}" role="navigation" aria-label="Page du manuel"><a class="pgb-s" href="${prev ? `#/${c.id}/p${prev.p}` : `#/${c.id}`}" aria-label="${prev ? 'Page précédente, page ' + prev.p : 'Sommaire du chapitre'}"><span aria-hidden="true">‹</span> ${prev ? 'p. ' + prev.p : 'Sommaire'}</a>
      <a class="pgb-m" href="#/${c.id}" aria-label="Sommaire du chapitre"><b>📖 ${st.to > st.p ? 'Pages ' : 'Page '}${pgTxt(st)}</b><small>du manuel · chap. ${c.n} (p. ${first}–${last}) · ☰ sommaire</small></a>
      <a class="pgb-s" href="${next ? `#/${c.id}/p${next.p}` : `#/${c.id}`}" aria-label="${next ? 'Page suivante, page ' + next.p : 'Fin du chapitre'}">${next ? 'p. ' + next.p : 'Fin'} <span aria-hidden="true">›</span></a></div>`;
    /* blocs « Pour garder la forme » imprimés sur cette page : après l’élément qui les précède, ou en haut de page */
    const fk = Object.keys(REFD.flash).filter(k => REFD.flash[k].chap === c.id && REFD.flash[k].pg >= st.p && REFD.flash[k].pg <= st.to), ks = st.items.map(it => keyOf(c, it));
    const body = st.ev ? kindTag(c, ['ev', '']) + evalView(c)
      : fk.filter(k => !ks.includes(k)).map(k => flashItem(c, k)).join('') + st.items.map((it, j) => renderItem(c, it) + (ks[j] && fk.includes(ks[j]) ? flashItem(c, ks[j]) : '')).join('');
    const nav = `<nav class="nextstep c-${c.col}">${next ? `<p>Page suivante du manuel</p><a class="btn big" href="#/${c.id}/p${next.p}">Page ${next.p} · ${esc(itemInfo(c, listed(c, next)[0] || next.items[0])[1])} →</a>`
      : `<p>Chapitre ${c.n} terminé ? Bravo !</p><a class="btn big" href="#/${c.id}">↺ Sommaire du chapitre</a>`}${prev ? `<p class="pgback"><a href="#/${c.id}/p${prev.p}">← Page ${prev.p}</a></p>` : ''}</nav>`
      + (next ? '' : `<p class="chnav2">${c.n > 1 ? `<a href="#/${CH[c.n - 2].id}">← Chapitre ${c.n - 1}</a>` : '<span></span>'}${c.n < CH.length ? `<a href="#/${CH[c.n].id}">Chapitre ${c.n + 1} →</a>` : ''}</p>`);
    const hasNb = !st.ev && (fk.length > 0 || st.items.some(it => ['dep', 'auto'].includes(it[0]) || (it[0] === 'x' && ['m', 'e'].includes(xKind(rawOf(c, it[1]))))));
    const mode = hasNb ? `<p class="modebar" role="group" aria-label="Nombres des exercices"><span>Nombres :</span><button class="btn sm ${alea() ? 'ghost' : ''}" data-nombres="manuel" aria-pressed="${!alea()}">📖 Ceux du manuel</button><button class="btn sm ${alea() ? '' : 'ghost'}" data-nombres="alea" aria-pressed="${alea()}">🎲 Aléatoires</button></p>` : '';
    return bar + mode + `<div class="tabbody pgbody">${body}</div>` + nav;
  }
  /* « hors manuel » : point de départ interactif (sauf chapitre 9), exercice résolu, simulateur, exercices en plus, mots à connaître, ce que tu sais déjà */
  function bonusView(c) {
    const inM = new Set(); Object.values(pagesOf(c)).forEach(l => l.forEach(it => { if (it[0] === 'x') inM.add(rawOf(c, it[1])); }));
    const plusE = c.entraine.filter(e => !inM.has(e.id)), plusS = (c.scratch || []).map((sx, j) => [sx, j]).filter(([, j]) => !inM.has('s' + (j + 1))), plusP = c.probs.filter(p => !inM.has(p.id));
    const extra = plusE.length || plusS.length || plusP.length ? `<h2 class="etape">✏️ Exercices en plus · dans l’appli seulement</h2>` + plusE.map(e => trCard(c, e, c.entraine.indexOf(e))).join('') + plusS.map(([sx, j]) => scratchCard(c, sx, c.entraine.length + j)).join('') + plusP.map((p, i) => probCard(c, p, i + 1)).join('') : '';
    const dep = findPg(c, 'dep') ? '' : `<h2 class="etape">🚀 Point de départ interactif</h2>` + depApp(c);
    return `<p class="hint">📎 <b>Hors manuel.</b> Ces écrans n’existent pas dans le manuel imprimé. Le déroulé du manuel, page par page, est dans <a href="#/${c.id}">le sommaire du chapitre</a>.</p>` + dep + methodesView(c) + extra + motsApp(c) + pontApp(c);
  }
  /* anciens liens (onglets) : ils mènent à la page du manuel qui convient */
  function chapter(c, sub) {
    const S = steps(c); let p = 0;
    if (/^p\d+$/.test(sub || '')) p = +sub.slice(1);
    else if (sub === 'bonus' || sub === 'methodes') return chHead(c) + bonusView(c);
    else if (sub === 'depart') p = (S[0] || {}).p;
    else if (sub === 'notions' || sub === 'lecon' || sub === 'entrainement') p = findPg(c, 'n', 1);
    else if (sub === 'problemes') { p = findPg(c, 'x', c.id + '-' + ((c.probs[0] || {}).id)); if (!p) return chHead(c) + bonusView(c); }
    else if (sub === 'evaluer') p = findPg(c, 'ev');
    return chHead(c) + (p ? pageView(c, p) : overview(c));
  }

  /* ---------- « Ce que tu sais déjà » ---------- */
  const pontApp = c => `<article class="pont c-${c.col}"><h3>🔗 Ce que tu sais déjà : ce qui reste, ce qui change au CAP</h3><div class="pont-g"><div class="pont-a"><p class="pont-k">Avant le CAP, tu as appris</p><ul>${c.pont.de.map(x => `<li><b class="pont-n">${x.niv}</b> <i>${esc(x.titre)}</i> : ${x.sais}</li>`).join('')}</ul><p class="pont-ex"><b>Exemple du collège</b> · ${c.pont.ex2}</p></div><div class="pont-b"><p class="pont-k">Au CAP, la même situation va plus loin</p><p class="pont-ex">${c.pont.ex1}</p></div></div><div class="pont-g3"><div><p class="pont-k">✅ Ce qui reste</p><ul>${c.pont.reste.map(x => `<li>${x}</li>`).join('')}</ul></div><div><p class="pont-k">➕ Ce qui change</p><ul>${c.pont.change.map(x => `<li>${x}</li>`).join('')}</ul></div><div><p class="pont-k">🎯 À quoi ça sert</p><p>${c.pont.pourquoi}</p></div></div></article>`;
  const pontPage = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>🔗 Ce que tu sais déjà</h1><p>Chaque chapitre du CAP part de ce que tu as appris au collège, puis va plus loin. Tu n’as pas tout retenu ? C’est normal : chaque chapitre commence par le rappeler.</p></section>`
    + CH.map(c => `<article class="pontl c-${c.col}"><span class="card-n">${c.n}</span><div><h3><a href="#/${c.id}">${c.icone} ${esc(c.titre)}</a></h3><p class="small">S’appuie sur : ${c.pont.de.map(x => `${x.niv} · ${esc(x.titre)}`).join(' · ')}</p><p>➜ ${c.pont.fil}</p></div></article>`).join('');

  /* ---------- zone « Automatismes » : 5 questions flash, nouvelles à chaque tirage ---------- */
  const AUTOS = {}, autoSeed = c => { if (AUTOS[c.id] == null && alea()) AUTOS[c.id] = rnd9(); return AUTOS[c.id] != null ? AUTOS[c.id] : fnv(c.id + '-auto'); };
  const FSEED = {}, FPOOL = {};
  const flashPool = c => { if (FPOOL[c.id]) return FPOOL[c.id]; const g = window.MCVA.genPrev, gf = window.MCVA.genF, au = g(c.id, fnv(c.id + '-auto'), 10);   /* même réserve que gen3.js : sans les questions de l’encart « Automatismes » */ return (FPOOL[c.id] = [1, 2, 3, 4, 5, 6, 7, 8].flatMap(k => gf(c.id, fnv(c.id + '-flash' + k), 40)).filter((q, i, a) => !au.some(z => z.t === q.t) && a.findIndex(z => z.t === q.t) === i).slice(0, 130)); };
  const flashQs = (c, key) => { const R = REFD.flash[key]; if (!R) return []; if (FSEED[key] == null && alea()) FSEED[key] = rnd9(); if (FSEED[key] == null) { const pl = flashPool(c); return R.idx.map(i => pl[i]).filter(Boolean); } return window.MCVA.genF(c.id, FSEED[key], 40).filter((q, i, a) => a.findIndex(z => z.t === q.t) === i).slice(0, R.idx.length); };
  const quizQs = card => card.dataset.fk ? flashQs(byId[card.dataset.c], card.dataset.fk) : window.MCVA.genPrev(card.dataset.c, autoSeed(byId[card.dataset.c]), 10);
  const quizCard = (c, qs, o) => `<article class="auto${o.fk ? ' flashc' : ''} c-${c.col}" data-c="${c.id}"${o.fk ? ` data-fk="${o.fk}"` : ''}><div class="ex-h"><span class="num2">⚡</span><span class="ex-t">${o.titre}</span>${pgK(o.pk)}<span class="manbar">${o.btn}</span></div><p class="cons">${o.cons}</p><ol class="auto-q">${qs.map((q, j) => `<li class="aq" data-j="${j}"><p>${q.t}</p>${q.choices ? `<span class="chs">${q.choices.map((ch, k) => `<button class="ch" data-ak="${k}">${ch}</button>`).join('')}</span>` : `<input class="inp" inputmode="decimal" autocomplete="off" aria-label="Réponse ${j + 1}">`}<span class="afb" aria-live="polite"></span></li>`).join('')}</ol><div class="ex-act"><button class="btn" data-auto-check>Vérifier</button><span class="score"></span></div>${PROFON() ? profBox(`<ol class="pbl">${qs.map(q => `<li>${q.x || q.a}</li>`).join('')}</ol>`) : ''}</article>`;
  const autoApp = c => { if (!window.MCVA) return ''; const qs = window.MCVA.genPrev(c.id, autoSeed(c), 10); return quizCard(c, qs, { pk: 'auto|' + c.id, titre: 'Automatismes · pour démarrer · 10 minutes, sans calculatrice', cons: 'Dix questions sur ce que tu sais déjà, comme dans le manuel. Réponds de tête, puis vérifie.', btn: manBtn(AUTOS[c.id] == null, ['data-auto-new', 'data-auto-man'], 'Autres questions') }); };
  const flashApp = (c, key) => { if (!window.MCVA || !REFD.flash[key] || REFD.flash[key].chap !== c.id) return ''; const qs = flashQs(c, key); return quizCard(c, qs, { fk: key, pk: key, titre: 'Pour garder la forme · automatismes', cons: 'Quelques questions de tête, sans calculatrice, pour garder les automatismes en forme.', btn: manBtn(FSEED[key] == null, ['data-fl-new', 'data-fl-man'], 'Autres questions') }); };
  /* ---------- « Mécanique » : quatre petits calculs sans contexte pour chaque notion ---------- */
  const fnv = t => { let h = 2166136261; for (const ch of t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const MSEED = {};
  const mechSet = (c, n) => { const k = c.id + '.' + n; if (!(window.MCVT && window.MCVT.MECH && window.MCVT.MECH[k])) return null; if (MSEED[k] == null && alea()) MSEED[k] = rnd9(); return window.MCVT.mech(c.id, n, MSEED[k] != null ? MSEED[k] : fnv(`${c.id}-m${n}`)); };
  const mechApp = (c, n) => { const m = mechSet(c, n); if (!m) return '';
    return `<article class="mech3 c-${c.col}" data-c="${c.id}" data-n="${n}"><div class="ex-h"><span class="num2">${numOf(c.id + '-m' + n, '')}</span><span class="mech-b">🔧 Mécanique</span><span class="ex-t">${m.titre}</span><span class="lcref">notion ${n}</span>${pgK('x|' + c.id + '-m' + n)}<span class="manbar">${manBtn(MSEED[c.id + '.' + n] == null, ['data-mech-new', 'data-mech-man'], 'Autres calculs')}</span></div><p class="cons">${m.consigne}</p><ol class="mech-l">${m.items.map((it, j) => `<li class="mq3" data-j="${j}"><span class="mq"><b>${it.k}.</b> ${it.t}</span><input class="inp" autocomplete="off" aria-label="Réponse ${it.k}" placeholder="ma réponse"><span class="mfb" aria-live="polite"></span></li>`).join('')}</ol><div class="ex-act"><button class="btn" data-mech-check>✔️ Je vérifie</button><span class="score"></span></div>${PROFON() ? profBox(`<ul class="pbl pk">${m.items.map(it => `<li><b>${it.k}.</b> ${it.x || it.a}</li>`).join('')}</ul>`) : ''}</article>`; };
  const mnorm = x => String(x).toLowerCase().replace(/<[^>]*>/g, '').replace(/[−–]/g, '-').replace(/[x*·]/g, '×').replace(/\^(-?\d+)/g, (m, e) => e.replace(/-/, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])).replace(/[\s  .;,:]/g, '');
  const mnums = x => (String(x).replace(/[−–]/g, '-').replace(/(\d)[\s  ](?=\d{3}\b)/g, '$1').replace(/,/g, '.').match(/-?\d+(?:\.\d+)?(?:\/\d+)?/g) || []).map(t => t.includes('/') ? +t.split('/')[0] / +t.split('/')[1] : +t);
  const notIrr = (it, s) => { const f = /(\d+)\s*\/\s*(\d+)/.exec(String(s).replace(/\s/g, '')); if (!f || !+f[2]) return false; const gd = (a, b) => b ? gd(b, a % b) : a; return gd(+f[1], +f[2]) !== 1 && Math.abs(+f[1] / +f[2] - it.v) < 1e-9; };
  /* 'ok' : réponse juste ; 'ko' : fausse ; 'cmp' : écriture libre, à comparer avec la correction */
  const mechJudge = (it, s) => { s = String(s).trim(); if (!s) return 'ko';
    if (it.vs) { const got = window.MCVR.candidates(s).map(c => c.v).sort((a, b) => a - b), want = it.vs.slice().sort((a, b) => a - b); const uniq = a => a.filter((v, i) => a.indexOf(v) === i); const g = uniq(got), w = uniq(want); return g.length === w.length && g.every((v, i) => Math.abs(v - w[i]) < 1e-6) ? 'ok' : 'ko'; }
    if (it.irr) { const f = /(\d+)\s*\/\s*(\d+)/.exec(s.replace(/[−–]/g, '-').replace(/\s/g, '')); if (!f || !+f[2]) return 'ko'; const gd = (a, b) => b ? gd(b, a % b) : a; if (gd(+f[1], +f[2]) !== 1) return 'ko'; }
    if (it.v != null) return window.MCVR.judgeNum({ v: it.v, tol: it.tol, u: window.MCVR.unitFromText(it.a) }, s).ok && M.formOK(it, s) ? 'ok' : 'ko';
    return window.MCVR.judgeText(it.a, s, { text: it.t }); };
  document.addEventListener('click', e => { const t = e.target.closest('[data-mech-check],[data-mech-new],[data-mech-man]'); if (!t) return; const card = t.closest('.mech3'), c = byId[card.dataset.c], n = +card.dataset.n;
    if (t.hasAttribute('data-mech-man')) { delete MSEED[c.id + '.' + n]; const tmp = document.createElement('div'); tmp.innerHTML = mechApp(c, n); const nc = tmp.firstElementChild; card.replaceWith(nc); if (window.MCmathrun) window.MCmathrun.run(nc); return; }
    if (t.hasAttribute('data-mech-new')) { MSEED[c.id + '.' + n] = rnd9(); const tmp = document.createElement('div'); tmp.innerHTML = mechApp(c, n); const nc = tmp.firstElementChild; card.replaceWith(nc); if (window.MCmathrun) window.MCmathrun.run(nc); return; }
    const m = mechSet(c, n); let ok = 0;
    $$('.mq3', card).forEach((li, j) => { const it = m.items[j], r = mechJudge(it, $('.inp', li).value); li.classList.remove('ok', 'ko', 'cmp'); li.classList.add(r); if (r === 'ok') ok++;
      $('.mfb', li).innerHTML = r === 'ok' ? '✅' : r === 'cmp' ? `🔎 Compare avec : <span class="sol">${it.a}</span>` : `❌ ${it.irr && notIrr(it, $('.inp', li).value) ? 'Juste, mais la fraction n’est pas irréductible : simplifie-la. ' : ''}<span class="sol">${it.a}</span>`; });
    $('.score', card).textContent = `${ok} bonne${ok > 1 ? 's' : ''} réponse${ok > 1 ? 's' : ''} sur 4`; if (window.MCmathrun) window.MCmathrun.run(card); });
  document.addEventListener('input', e => { if (e.target.id === 'glo-q') { GLO.q = e.target.value; $('#glo-list').innerHTML = gloList(); } });
  document.addEventListener('click', e => { const ak = e.target.closest('.aq [data-ak]'); if (ak) { $$('.ch', ak.parentNode).forEach(b => b.classList.toggle('sel', b === ak)); return; } const t = e.target.closest('[data-auto-check],[data-auto-new],[data-auto-man],[data-fl-new],[data-fl-man]'); if (!t) return; const card = t.closest('.auto'), cid = card.dataset.c, fk = card.dataset.fk, swap = html => { const tmp = document.createElement('div'); tmp.innerHTML = html; const nc = tmp.firstElementChild; card.replaceWith(nc); if (window.MCmathrun) window.MCmathrun.run(nc); };
    if (t.hasAttribute('data-fl-man')) { delete FSEED[fk]; swap(flashApp(byId[cid], fk)); return; }
    if (t.hasAttribute('data-fl-new')) { FSEED[fk] = rnd9(); swap(flashApp(byId[cid], fk)); return; }
    if (t.hasAttribute('data-auto-man')) { delete AUTOS[cid]; const tmp = document.createElement('div'); tmp.innerHTML = autoApp(byId[cid]); card.replaceWith(tmp.firstElementChild); return; }
    if (t.hasAttribute('data-auto-new')) { AUTOS[cid] = rnd9(); const tmp = document.createElement('div'); tmp.innerHTML = autoApp(byId[cid]); card.replaceWith(tmp.firstElementChild); return; }
    const qs = quizQs(card); let ok = 0;
    $$('.aq', card).forEach((li, j) => { const q = qs[j]; let good; if (q.choices) { const sel = $('.ch.sel', li); good = !!sel && +sel.dataset.ak === q.ok; } else { good = M.check({ v: q.v, tol: q.tol, irr: /irréductible/i.test(q.t || '') }, $('.inp', li).value); }
      li.classList.toggle('ok', good); li.classList.toggle('ko', !good); $('.afb', li).innerHTML = good ? '✅' : `❌ <span class="sol">${q.a}</span>`; if (good) ok++; });
    $('.score', card).textContent = `${ok} / ${qs.length}`; });
  window.MCVAFL = (cid, key) => flashQs(byId[cid], key);
  window.MCVAUTO = cid => window.MCVA.genPrev(cid, autoSeed(byId[cid]), 10);

  /* ---------- 1. ouverture du chapitre (la référence), puis le point de départ : un document interactif ---------- */
  let DEP = null; const DEPSEED = {};
  /* ouverture du chapitre : la référence de pop culture, la question, le plan, les objectifs */
  const openingApp = c => `<article class="au3 c-${c.col}"><div class="au3-sc">${c.scene}</div><div class="au3-t"><p class="au3-k">🎬 La référence <span class="mt-r">${c.metier.roles.map(r => `<span>${r}</span>`).join('')}</span></p><p>${c.travail.question}</p><p class="small">${c.metier.txt}</p><div class="plan">${c.parties.map((p, k) => `<p class="plan-p"><span class="plan-l">${'ABCDE'[k]}</span><span><b>${p.t}</b><br><small>${p.n.map(j => `${j}. ${c.notions[j - 1].titre}`).join(' · ')}</small></span></p>`).join('')}</div><ul class="objs">${c.objectifs.map(o => `<li>🎯 ${o}</li>`).join('')}</ul></div></article>`;
  /* point de départ : un document, des questions (dans le manuel pour le chapitre 9 ; pour les autres, écran « hors manuel ») */
  function depApp(c) {
    if (DEPSEED[c.id] == null && alea()) DEPSEED[c.id] = rnd9();
    const seed = DEPSEED[c.id] != null ? DEPSEED[c.id] : fnv(c.id + '-dep'), d = TR.dep(c.depart, seed);
    DEP = { c, d, got: {} };
    return `<article class="dep c-${c.col}" id="dep"><div class="ex-h"><span class="num2">🚀</span><span class="ex-t">Point de départ · ${d.titre}</span>${pgK('dep|' + c.id)}<span class="manbar">${manBtn(DEPSEED[c.id] == null, ['data-newdep', 'data-mandep'], 'Autre document')}</span></div>
      <p class="cons">Lis le document, puis réponds. ${d.qs.some(q => q.kind === 'tap') || d.qs.some(q => q.kind === 'qcm' && hasCells(d, q)) ? 'Pour certaines questions, <b>touche directement le document</b>.' : ''}</p>
      <div class="dep-g"><div class="dep-doc" id="dep-doc">${d.doc}</div><ol class="dep-q">${d.qs.map((q, j) => `<li class="dq" data-j="${j}"><p>${q.t}</p>${q.kind === 'tap' ? `<p class="tapme">👆 Touche la bonne case du tableau.</p>` : q.kind === 'qcm' ? `<span class="chs">${q.choices.map((ch, k) => `<button class="ch" data-dk="${k}">${ch}</button>`).join('')}</span>${hasCells(d, q) ? '<p class="tapme small">… ou touche le document.</p>' : ''}` : `<span class="qa-r"><input class="inp" inputmode="decimal" autocomplete="off" aria-label="Réponse ${j + 1}"><button class="btn sm" data-dv>Vérifier</button></span>`}<p class="qa-fb" aria-live="polite"></p></li>`).join('')}</ul></div>
      <p class="score" id="dep-score"></p>${PROFON() ? profBox(`<ul class="pbl pk">${d.qs.map((q, j) => `<li><b>${j + 1}.</b> ${q.x || q.a}</li>`).join('')}</ul>`) : ''}</article>`;
  }
  const hasCells = (d, q) => q.kind === 'qcm' && q.choices.every((_, k) => d.doc.includes(`data-cell="${k}"`));
  let depActive = 0;
  function depAnswer(j, ok, html) {
    const li = $(`.dq[data-j="${j}"]`); if (!li) return;
    DEP.got[j] = DEP.got[j] || ok; li.classList.toggle('ok', ok); li.classList.toggle('ko', !ok);
    $('.qa-fb', li).innerHTML = html;
    const n = Object.values(DEP.got).filter(Boolean).length; $('#dep-score').textContent = `${n} / ${DEP.d.qs.length} réponses justes`;
    if (n === DEP.d.qs.length) { setProg(DEP.c.id, 'dep', { ok: true }); $('#dep-score').textContent += ' · 🎉 Tu es prêt pour la leçon !'; }
  }

  /* ---------- 2. leçon : une notion en cinq temps, dans l’ordre logique ---------- */
  const TEMPS = [['decouvre', '🔎 Je découvre'], ['methode', '🧭 La méthode'], ['solution', '✅ La solution'], ['retiens', '📌 Je retiens'], ['amoi', '✏️ À moi']];
  /* une notion = sa leçon pas à pas, puis ses exercices : on traite notion après notion, comme dans le manuel imprimé */
  const leconArt = (c, nt, i) => `<article class="nt c-${c.col}" id="nt${i + 1}" data-t="1" data-c="${c.id}" data-i="${i + 1}"><p class="nt-k">Chapitre ${c.n} · ${esc(c.titre)} · notion ${i + 1} sur ${c.notions.length} ${pgChip(c, 'n', i + 1)}</p><div class="lc-h"><span class="lc-n">${i + 1}</span><span>${nt.titre}</span></div>
      <div class="tp tp-decouvre"><span class="t3">🔎 Je découvre</span>${sayBtn(`#nt${i + 1} .tp-decouvre p`)}<div class="tp-dg"><p>${nt.decouvre.txt}</p><div class="tp-img">${nt.decouvre.img}</div></div><p class="small">Prends le temps de chercher : qu’est-ce qu’on te demande ? Quel calcul essayer ?</p></div>
      <div class="tp tp-methode" hidden><span class="t3">🧭 La méthode, pas à pas</span><button class="btn sm ghost replay" data-replay-vis>▶ Rejouer</button><ol class="mth">${nt.methode.map(m => `<li><div>${m}</div></li>`).join('')}</ol>${nt.vois}</div>
      <div class="tp tp-solution" hidden><div class="sol3"><span class="t3">✅ La solution</span>${nt.solution}</div></div>
      <div class="tp tp-retiens" hidden><div class="lc-r"><span class="lc-t">📌 Je retiens</span>${nt.retiens}</div><div class="att">⚠️ <b>Attention</b> · ${nt.attention}</div></div>
      <div class="tp tp-amoi" hidden><span class="t3">✏️ À moi</span><ol class="amoi">${nt.amoi.map(([q, a], k) => `<li><p>${q}</p><p class="qa-r"><input class="inp" autocomplete="off" aria-label="Ma réponse ${k + 1}" placeholder="ma réponse"><button class="btn sm ghost" data-amoi="${k}">Voir la réponse</button></p><p class="amoi-a" hidden>💬 ${a}</p></li>`).join('')}</ol></div>
      <div class="ex-act"><button class="btn" data-temps="${i + 1}">${TEMPS[1][1]} ▶</button><button class="btn ghost" data-tout="${i + 1}">Tout afficher</button><span class="tpc">1 / 5</span></div></article>`;
  const motsApp = c => `<article class="mk c-${c.col}"><div class="lc-h"><span class="lc-n">🔤</span>Les mots à connaître</div><table class="tbl mkt3"><tr><th>Le mot</th><th>Ce que ça veut dire</th><th>En exemple</th></tr>${c.mots.map(r => `<tr><td class="mk-w">${r[0]}</td><td>${r[1]}</td><td class="mk-x">« ${r[2]} »</td></tr>`).join('')}</table></article>`;
  function showTemps(art, all) {
    const tps = $$('.tp', art), N = TEMPS.length, n = all ? N : Math.min(N, (+art.dataset.t || 1) + 1);
    tps.forEach((tp, k) => { if (k < n && tp.hidden) { tp.hidden = false; if (tp.classList.contains('tp-methode')) playVis(tp); } });
    art.dataset.t = n; $('.tpc', art).textContent = `${n} / ${N}`;
    const b = $('[data-temps]', art); if (n >= N) { b.disabled = true; b.textContent = '✓ Notion vue'; setProg(art.dataset.c, 'lc' + art.dataset.i, { ok: true }); } else b.textContent = `${TEMPS[n][1]} ▶`;
  }
  function playVis(box) { const s = $('svg.vis', box) || $('.vhex svg.vis', box); if (!s) return; s.classList.remove('play'); void s.getBoundingClientRect(); s.classList.add('play'); }

  /* ---------- 3. méthodes : résolu pas à pas, résolu à compléter, simulateur ---------- */
  const norm = s => String(s).toLowerCase().replace(/[\s’'.]/g, '').replace(/€|%|min|cm|m$/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  function methodesView(c) {
    const [r1, r2] = c.resolus;
    let k = 0;
    const a1 = `<article class="rs c-${c.col}"><div class="rs-h"><span class="rs-k">Exercice résolu</span><span class="rs-t">${r1.titre}</span></div><div class="rs-en" id="rs0">${r1.enonce}${r1.doc ? `<div class="rs-doc">${r1.doc}</div>` : ''}${sayBtn('#rs0')}</div><table class="rs-t2"><tr><th>Ce que j’écris</th><th>Pourquoi je le fais</th></tr>${r1.rows.map((x, j) => `<tr class="step" ${j ? 'hidden' : ''}><td class="rs-w"><span class="rs-s">${j + 1}</span><span>${x[0]}</span></td><td class="rs-x">${x[1]}</td></tr>`).join('')}</table><div class="rs-act"><button class="btn" data-next>Étape suivante ▶</button><button class="btn ghost" data-all>Tout afficher</button></div><p class="rs-ver" hidden>🔁 <b>Je vérifie</b> · ${r1.verif}</p><p class="rs-rep" hidden>✅ ${r1.rep}</p></article>`;
    const fill = h => h.replace(/⟦([^⟧]+)⟧/g, (m, a) => `<input class="inp rsi" inputmode="${window.MCVR.needsText(a.replace(/<[^>]+>/g, '')) ? 'text' : 'decimal'}" data-k="${k++}" data-a="${esc(a.replace(/<[^>]+>/g, ''))}" aria-label="Case à compléter" size="${Math.max(4, Math.min(18, a.length + 1))}">`);
    const a2 = `<article class="rs rs2 c-${c.col}" id="rs2"><div class="rs-h"><span class="rs-k">✍️ À toi</span><span class="rs-t">${r2.titre}</span></div><div class="rs-en">${r2.enonce}${r2.doc ? `<div class="rs-doc">${r2.doc}</div>` : ''}</div><table class="rs-t2"><tr><th>Ce que j’écris</th><th>Pourquoi je le fais</th></tr>${r2.rows.map((x, j) => `<tr><td class="rs-w"><span class="rs-s">${j + 1}</span><span>${fill(x[0])}</span></td><td class="rs-x">${x[1]}</td></tr>`).join('')}</table><div class="rs-act"><button class="btn" data-rs2>Vérifier mes cases</button><span class="score"></span></div><p class="rs-ver">🔁 <b>Je vérifie</b> · ${r2.verif}</p><p class="rs-rep" hidden>✅ ${r2.rep}</p></article>`;
    return `<h2 class="etape">Une méthode, deux temps : je regarde, puis je fais</h2>` + a1 + a2 + `<h2 class="etape">🎛️ Je manipule</h2><div id="wg" class="c-${c.col}"></div>`;
  }
  function checkRs2(art) {
    let ok = 0; const ins = $$('.rsi', art);
    /* lecture des écritures par shared/answer.js : nombre (tolérance 0,006), expression en x, ou mot */
    const R = window.MCVR;
    ins.forEach(i => { const a = i.dataset.a.trim(), v = i.value.trim(), pure = R.needsText(a) ? null : R.readPure(a);
      const good = pure ? R.judgeNum({ v: pure.v, tol: .006, u: pure.unit }, v).ok : (R.judgeText(a, v, {}) === 'ok' || (norm(v).length > 3 && norm(a).includes(norm(v))));
      i.classList.toggle('good', good); i.classList.toggle('bad', !good); if (good) ok++; else i.title = 'Attendu : ' + a; });
    $('.score', art).textContent = ok === ins.length ? `${ok} / ${ins.length} · ${bravo()}` : `${ok} / ${ins.length} · Relis l’exercice résolu juste au-dessus : la méthode est la même.`;
    if (ok === ins.length) { $('.rs-rep', art).hidden = false; setProg(art.dataset.c || cur(), 'r2', { ok: true }); }
    else if ((+art.dataset.n || 0) >= 1) $$('.rsi.bad', art).forEach(i => { const s = document.createElement('span'); s.className = 'sol'; s.textContent = ' → ' + i.dataset.a; if (!i.nextElementSibling || !i.nextElementSibling.classList.contains('sol')) i.after(s); });
    art.dataset.n = (+art.dataset.n || 0) + 1;
  }
  const cur = () => location.hash.replace(/^#\/?/, '').split('/')[0];

  /* ---------- 4. s’entraîner : supports visuels générés ---------- */
  const SEEDS = {}, TRMAN = {};
  const genOf = (c, e) => { const k = c.id + e.id; if (SEEDS[k] == null) { if (alea()) SEEDS[k] = rnd9(); else { SEEDS[k] = fnv(c.id + '-' + e.id); TRMAN[k] = true; } } return TR.tr(e.gen, SEEDS[k]); };
  const nivB = e => e.niv ? `<span class="niv niv-${e.niv > 0 ? 'd' : 'a'}">${e.niv > 0 ? '🚀 Défi' : '🌱 Guidé'}</span>` : '';
  const nivNote = (e, n) => `<p class="niv-n">${e.niv > 0 ? `Tu as réussi l’exercice ${n} ? Voici le même thème, avec un défi en plus.` : `Si l’exercice ${n} te résiste, commence ici : même thème, nombres plus simples, début déjà fait.`}</p>`;
  function trCard(c, e, i) {
    const g = genOf(c, e), best = ((prog()[c.id] || {})[e.id] || {}).best;
    const inline = new Set(g.items.filter(it => g.support.includes(`data-k="${it.k}"`)).map(it => it.k));
    const below = g.items.filter(it => !inline.has(it.k));
    return `<article class="ex2 tr c-${c.col}" id="ex-${e.id}" data-c="${c.id}" data-e="${e.id}" data-h="0"><div class="ex-h"><span class="num2">${numOf(c.id + '-' + e.id, i + 1)}</span>${nivB(e)}<span class="ex-t">${g.titre}</span><span class="lcref">notion ${e.lc}</span>${pgK('x|' + c.id + '-' + e.id)}<span class="manbar">${manBtn(!!TRMAN[c.id + e.id], ['data-new', 'data-man'], 'Autres données')}</span>${best != null ? `<span class="best">★ ${best}/${g.items.length}</span>` : ''}</div>${e.niv ? nivNote(e, trAll(c).findIndex(x => x.id === e.base) + 1) : ''}<p class="cons">${g.consigne}</p>
      <div class="sup">${g.support}</div>${below.length ? `<div class="its3">${below.map(it => `<div class="it3" data-k="${it.k}"><b>${it.k}.</b>${it.qcm ? `<span class="chs">${it.qcm.choices.map((ch, k) => `<button class="ch" data-k="${k}">${ch}</button>`).join('')}</span>` : `<input class="inp" inputmode="decimal" autocomplete="off" aria-label="Réponse ${it.k}">`}<span class="itfb" aria-live="polite"></span></div>`).join('')}</div>` : ''}
      <div class="ex-act"><button class="btn" data-check>Vérifier</button><button class="btn ghost" data-hint>💡 Indice 1</button><span class="score"></span></div><div class="hints"></div><div class="fbs" aria-live="polite"></div>${PROFON() ? profBox(`<ul class="pbl pk">${g.items.map(it => `<li><b>${it.k}.</b> ${it.x || it.a}</li>`).join('')}</ul>`) : ''}</article>`;
  }
  /* Je programme avec Scratch : lire un programme, répondre */
  const scratchCard = (c, sx, i) => `<article class="ex2 scr c-${c.col}"><div class="ex-h"><span class="num2">${numOf(c.id + '-s' + (i - c.entraine.length + 1), i + 1)}</span><span class="ex-t">🐱 Je programme · ${sx.titre}</span><span class="lcref">notion ${sx.lc}</span>${pgK('x|' + c.id + '-s' + (i - c.entraine.length + 1))}</div><p class="cons">${sx.texte}</p><div class="scr-g">${sx.svg}<ol class="amoi">${sx.qs.map(([q, a], k) => `<li><p>${q}</p><p class="qa-r"><input class="inp" autocomplete="off" aria-label="Ma réponse ${k + 1}" placeholder="ma réponse"><button class="btn sm ghost" data-amoi="${k}">Voir la réponse</button></p><p class="amoi-a" hidden>💬 ${a}</p></li>`).join('')}</ul></div><p class="small">Tu peux tester ce programme sur scratch.mit.edu, ou dans l’éditeur Scratch installé au collège.</p>${PROFON() ? profBox(`<ol class="pbl">${sx.qs.map(([q, a]) => `<li>${a}</li>`).join('')}</ol>`) : ''}</article>`;
  const metierCard = c => { const m = c.metier.job; return `<article class="mt3a c-${c.col}"><h3>🧑‍🔧 Les maths dans un contexte professionnel</h3><p><b>${m.nom}</b> · ${m.fait}</p><p>📐 <b>Ses maths</b> · ${m.maths}</p><p class="small"><b>Après le CAP</b> · ${m.apres.join(' · ')}</p></article>`; };
  /* les cases lettrées du support deviennent des champs de saisie */
  function mountTr(card) {
    $$('.sup .tb[data-k]', card).forEach(tb => { const inp = document.createElement('input'); inp.className = 'inp tbi'; inp.dataset.k = tb.dataset.k; inp.setAttribute('inputmode', window.MCVR.needsText(tb.dataset.a || '') ? 'text' : 'decimal'); inp.setAttribute('autocomplete', 'off'); inp.setAttribute('aria-label', 'Case ' + tb.dataset.k); inp.placeholder = tb.dataset.k; tb.replaceWith(inp); });
    // les cases dessinées (SVG) deviennent des champs posés sur le dessin, si l’écran est assez grand ; sinon, la liste sous le dessin
    const sup = $('.sup', card); if (!sup) return; sup.style.position = 'relative';
    $$('.sb', sup).forEach(g => { const k = ($('.sbk', g) || {}).textContent, it3 = k && $(`.it3[data-k="${k.trim()}"]`, card); if (!it3 || $('.ch', it3)) return;
      const r = $('rect', g).getBoundingClientRect(); if (r.height < 22 || r.width < 46) return;
      const inp = $('.inp', it3); inp.classList.add('tbi', 'ovl'); inp.dataset.k = k.trim(); inp.placeholder = k.trim(); inp._g = g; sup.appendChild(inp); it3.remove(); placeOvl(inp); });
    const its = $('.its3', card); if (its && !its.children.length) its.remove();
  }
  function placeOvl(inp) { const r = $('rect', inp._g).getBoundingClientRect(), s = inp.parentNode.getBoundingClientRect(), sup = inp.parentNode; Object.assign(inp.style, { position: 'absolute', left: (r.left - s.left + sup.scrollLeft) + 'px', top: (r.top - s.top + sup.scrollTop) + 'px', width: r.width + 'px', height: r.height + 'px', minHeight: '0', fontSize: Math.max(13, Math.min(18, r.height * .55)) + 'px', padding: '0 4px' }); }
  window.addEventListener('resize', () => $$('.ovl').forEach(placeOvl));
  function checkTr(card) {
    const c = byId[card.dataset.c], e = trAll(c).find(x => x.id === card.dataset.e), g = genOf(c, e); let ok = 0; const msgs = [];
    g.items.forEach(it => {
      const box = $(`.it3[data-k="${it.k}"]`, card), inp = box ? $('.inp', box) : $(`.tbi[data-k="${it.k}"]`, card);
      let val; if (it.qcm) { const sel = box && $('.ch.sel', box); val = sel ? sel.dataset.k : ''; } else val = inp ? inp.value : '';
      const v = TR.verdict(it, val); if (v.ok) ok++;
      const el = it.qcm ? box : inp; if (el) { el.classList.toggle('good', v.ok); el.classList.toggle('bad', !v.ok); }
      if (box) $('.itfb', box).textContent = v.ok ? '✅' : '❌';
      if (!v.ok && v.msg) msgs.push(`<p>🔎 <b>${it.k}.</b> ${v.msg}</p>`);
      else if (!v.ok && v.empty) msgs.push(`<p>✏️ <b>${it.k}.</b> Case vide : complète-la.</p>`);
    });
    const n = g.items.length, tries = (+card.dataset.n || 0) + 1; card.dataset.n = tries;
    $('.score', card).textContent = `${ok} / ${n}`;
    let html = msgs.join('');
    if (ok === n) html = `<p class="okmsg">${bravo()}</p>`;
    else if (tries >= 2 || +card.dataset.h >= 3) html += `<p><button class="btn sm ghost" data-sol>👁️ Voir les réponses</button></p>`;
    $('.fbs', card).innerHTML = html;
    const prev = ((prog()[c.id] || {})[e.id] || {}).best || 0;
    setProg(c.id, e.id, { best: Math.max(ok, prev), ok: ok === n || !!((prog()[c.id] || {})[e.id] || {}).ok });
  }
  function hint(card, list) { const h = +card.dataset.h || 0; if (h >= list.length) return; $('.hints', card).insertAdjacentHTML('beforeend', `<p class="hint1">💡 <b>Indice ${h + 1}</b> · ${list[h]}</p>`); card.dataset.h = h + 1; const b = $('[data-hint]', card); if (!b) return; if (h + 1 >= list.length) { b.disabled = true; b.textContent = '💡 Indices vus'; } else b.textContent = `💡 Indice ${h + 2}`; }

  const trAll = c => c.entraine;

  /* ---------- 5. problèmes ---------- */
  const ET = { 2: 'Petit problème', 3: 'Cas pratique', 4: 'Vers le CCF' };
  const findP = (c, id) => c.probs.find(x => x.id === id);
  function probCard(c, p, num, plus) {
    const st = (prog()[c.id] || {})[p.id] || {};
    return `${p.bulle && !plus ? `<div class="bulle2"><span>💬</span><p>${p.bulle}</p></div>` : ''}<article class="pb c-${c.col}${p.cls === 'bac' ? ' bac' : ''}" id="ex-${p.id}" data-c="${c.id}" data-p="${p.id}"${plus ? ' data-plus="1"' : ''} data-h="0"><div class="ex-h"><span class="num2">${plus ? num : numOf(c.id + '-' + p.id, '＋')}</span>${p.defi ? `<span class="defi">🏔️ Défi · ${p.defi} étapes</span>` : `<span class="et3b">${ET[p.etape] || 'Problème'}</span>`}<span class="ex-t">${p.titre}</span>${plus ? pgChip(c, 'x', p.id) : (pgK('x|' + c.id + '-' + p.id) || '<span class="pgref pgapp" title="Ce problème n’est pas imprimé dans le manuel">🖥️ application seulement</span>')}${st.fait ? '<span class="best">✓ fait</span>' : ''}${sayBtn('#st-' + p.id)}</div>
      ${p.cls === 'bac' ? '<p class="bacline">🎓 Comme au CCF : consignes à l’infinitif.</p>' : ''}<div class="stmt" id="st-${p.id}">${p.intro}</div>
      <div class="ans2">${p.seq.map(s => s.x != null ? `<div class="qx">${s.x}</div>` : qaBlock(p.qs[s.q], s.q, p.etape === 4 || p.defi)).join('')}${p.outro ? `<div class="qx">${p.outro}</div>` : ''}</div>
      ${p.autravail ? `<p class="autr2"><span class="cp2 cp-${p.autravail.comp}">${CPS[p.autravail.comp]}</span> 🧑‍🔧 <b>Dans un métier, cela sert à</b> ${p.autravail.txt}</p>` : ''}
      <div class="ex-act">${(p.hints || []).length ? `<button class="btn ghost" data-phint>💡 Indice 1</button>` : ''}${p.pouce ? `<button class="btn ghost" data-pouce>🤝 Coup de pouce</button>` : ''}<button class="btn ghost" data-corr>✔️ Correction</button><button class="btn" data-done>J’ai terminé</button></div><div class="hints"></div><p class="pouce2" hidden>🤝 ${p.pouce || ''}</p><p class="corr2" hidden>✔️ ${p.corr}</p>${PROFON() ? profBox(p.corr) : ''}</article>`;
  }
  const qComp = t => /Justifie|Explique|Pourquoi|Conclus|Vérifie|Peut-on|Que signifie|Interprète|est-il|est-elle|est-ce|raison/i.test(t) ? 'val' : /Repère|Relève|Lis |Cherche|Quelles? données|Complète le tableau/i.test(t) ? 'app' : /Quel calcul|Quelle formule|Choisis|Modélise|Traduis|Écris (une|la|l’) ?(formule|expression|équation)/i.test(t) ? 'ana' : 'rea';
  const qaBlock = (q, j, cpq) => `<div class="qa" data-j="${j}"><p class="qa-q"><b>${q.l}</b> ${q.t}${cpq ? ` <span class="cp2 cp-${qComp(q.t.replace(/<[^>]*>/g, ''))}">${CPS[qComp(q.t.replace(/<[^>]*>/g, ''))]}</span>` : ''}</p>${q.v != null ? `<div class="qa-r">${q.lab ? `<span class="qa-l">${q.lab}</span>` : ''}<input class="inp" inputmode="decimal" autocomplete="off" aria-label="Réponse ${esc(q.l)}" placeholder="ma réponse"><button class="btn sm" data-qv>Vérifier</button></div>` : `<div class="qa-r"><textarea class="inp txt" rows="2" aria-label="Réponse rédigée ${esc(q.l)}" placeholder="J’écris ma réponse ici"></textarea><button class="btn sm ghost" data-qs>Comparer</button></div>`}<p class="qa-fb" aria-live="polite"></p></div>`;
  function checkQ(pb, qa) {
    const c = byId[pb.dataset.c], p = findP(c, pb.dataset.p), q = p.qs[+qa.dataset.j], fb = $('.qa-fb', qa), n = (+qa.dataset.n || 0) + 1; qa.dataset.n = n;
    const v = TR.verdict({ v: q.v, tol: q.tol, irr: /irréductible/i.test(q.t || ''), err: q.err || [], u: window.MCVR.unitFromText(q.lab || '') }, $('.inp', qa).value);
    qa.classList.toggle('ok', v.ok);
    fb.innerHTML = v.ok ? `${bravo()} <span class="small">(${q.a})</span>` : v.msg ? `🔎 ${v.msg}` : n >= 2 ? `❌ Réponse attendue : <b>${q.a}</b>. Relis la correction pour voir le calcul.` : v.empty ? '✏️ Écris ta réponse.' : '❌ Pas encore. Relis les données surlignées, ou demande un indice.';
    if ($$('.qa', pb).every(x => x.classList.contains('ok') || !$('[data-qv]', x))) markDone(c, p, pb);
  }
  function markDone(c, p, pb) { setProg(c.id, p.id, { fait: true }); const b = $('[data-done]', pb); if (b) { b.textContent = '✓ Terminé'; b.disabled = true; } }

  /* ---------- 6. s’évaluer au format du CCF (partie 1 automatismes, partie 2 problèmes, rédaction) ; CCF blancs ---------- */
  const pts = p => `${fr2(p)} pt${p > 1 ? 's' : ''}`, fr2 = x => String(Math.round(x * 100) / 100).replace('.', ',');
  let EV = null;
  const bestOf = key => { const p = prog(); return ((p[key[0]] || {})[key[1]] || {}).best; };
  /* une copie : e = { titre, lieu, grille, auto, exos, redac }, min = durée en minutes */
  function copie(e, col, key, kicker, min) {
    const all = [...e.auto, ...e.exos.flatMap(x => x.qs)], per = {}; all.forEach(q => { per[q.comp] = (per[q.comp] || 0) + q.pts; }); per.com = (per.com || 0) + e.redac;
    const best = bestOf(key); let k = 0;
    EV = { e, key, got: {}, done: false, t0: null, min, total: all.reduce((a, q) => a + q.pts, 0) + e.redac };
    const qHtml = (q, id) => `<div class="qa evq2" data-k="${id}"><p class="qa-q"><b>${id + 1}.</b> ${q.t} <span class="cp2 cp-${q.comp}">${CPS[q.comp]}</span> <span class="evpts">${pts(q.pts)}</span></p><div class="qa-r">${q.choices ? `<span class="chs">${q.choices.map((ch, j) => `<button class="ch" data-k="${j}">${ch}</button>`).join('')}</span>` : q.v != null ? `${q.lab ? `<span class="qa-l">${q.lab}</span>` : ''}<input class="inp" inputmode="decimal" autocomplete="off" aria-label="Réponse ${id + 1}" placeholder="ma réponse">` : `<textarea class="inp txt" rows="2" aria-label="Réponse rédigée ${id + 1}" placeholder="J’écris ma réponse"></textarea>`}</div><div class="evfb" aria-live="polite"></div></div>`;
    return `<section class="evh2 c-${col}"><p class="evk">${kicker}</p><h2>${esc(e.titre)}</h2><p>${e.lieu ? esc(e.lieu) + ' · ' : ''}durée : ${min >= 60 ? (min / 60) + ' h' : min + ' min'} · partie 1 sans calculatrice, partie 2 avec la calculatrice</p><table class="tbl evg3"><tr><th>Compétence</th><th>Ce que je sais faire</th><th>Points</th></tr>${ORD.filter(o => per[o]).map(o => `<tr><td><span class="cp2 cp-${o}">${CPS[o]}</span></td><td class="tl">${e.grille[o]}</td><td>${pts(per[o])}</td></tr>`).join('')}</table><p class="evbar"><button class="btn sm" data-chrono>⏱️ Lancer le chrono (${min >= 60 ? (min / 60) + ' h' : min + ' min'})</button><span id="ev-timer" hidden></span>${best != null ? `<span class="best">★ meilleure note : ${fr2(best)} / 10</span>` : ''}</p></section>`
      + `<article class="evx2 c-${col}"><div class="ex-h"><span class="num2">1</span><span class="ex-t">Partie 1 · Automatismes · sans calculatrice</span><span class="lcref">${pts(e.auto.reduce((a, q) => a + q.pts, 0))}</span></div><p class="small">Réponds sans justifier.</p>${e.auto.map(q => qHtml(q, k++)).join('')}</article>`
      + `<p class="ev-p2a">Partie 2 · Problèmes · calculatrice autorisée · justifie tes réponses</p>`
      + e.exos.map((x, i) => `<article class="evx2 c-${col}"><div class="ex-h"><span class="num2">${i + 1}</span><span class="ex-t">Exercice ${i + 1} · ${x.t}</span><span class="lcref">${pts(x.qs.reduce((a, b) => a + b.pts, 0))}</span></div>${x.intro ? `<div class="stmt">${x.intro}</div>` : ''}${x.qs.map(q => qHtml(q, k++)).join('')}</article>`).join('')
      + (PROFON() ? profBox(`<ol class="pbl">${all.map(q => `<li>${q.x || q.a || (q.choices ? q.choices[q.ok] : '')}</li>`).join('')}</ol>`) : '')
      + `<p class="evred2">✍️ <b>Rédaction · ${pts(e.redac)}</b> · phrases complètes, calculs posés, unités, résultats encadrés. Tu t’auto-évalues après avoir rendu ta copie.</p>`
      + `<div class="ex-act evact"><button class="btn" data-ev="rendre">📝 Rendre ma copie</button><button class="btn ghost" data-ev="again" hidden>🔄 Recommencer</button></div><section class="evres" id="ev-res" hidden></section>`;
  }
  const evalView = c => copie({ ...c.eval, titre: c.titre }, c.col, [c.id, 'ev'], '🎯 S’évaluer au format du CCF · CAP · noté sur 10 ' + pgChip(c, 'ev'), 45);
  const evQs = () => [...EV.e.auto, ...EV.e.exos.flatMap(x => x.qs)];
  function evScore() {
    const qs = evQs(), per = {}; let tot = 0, pending = 0;
    qs.forEach((q, k) => { per[q.comp] = per[q.comp] || [0, 0]; per[q.comp][1] += q.pts; const g = EV.got[k]; if (g == null) { pending++; return; } per[q.comp][0] += g; tot += g; });
    per.com = per.com || [0, 0]; per.com[1] += EV.e.redac; if (EV.got.redac == null) pending++; else { per.com[0] += EV.got.redac; tot += EV.got.redac; }
    const box = $('#ev-res'); box.hidden = false;
    box.innerHTML = `<h3>${pending ? 'Note provisoire' : 'Ma note'} : <b class="big3">${fr2(tot)} / 10</b></h3>${pending ? `<p class="small">Encore ${pending} réponse${pending > 1 ? 's' : ''} à auto-évaluer : compare avec la réponse attendue, puis clique sur ta note.</p>` : ''}<div class="evgrid">${ORD.filter(o => per[o]).map(o => { const [a, b] = per[o], r = b ? a / b : 0, lv = r >= .85 ? 'Très bonne maîtrise' : r >= .6 ? 'Maîtrise satisfaisante' : r >= .35 ? 'Maîtrise fragile' : 'Maîtrise insuffisante'; return `<div><span class="cp2 cp-${o}">${CPS[o]}</span><span class="evm"><i style="width:${Math.round(r * 100)}%"></i></span><b>${fr2(a)} / ${fr2(b)}</b><em>${lv}</em></div>`; }).join('')}</div><p class="small">Relis la phrase de chaque compétence : c’est ce que tu sais faire quand ta maîtrise est satisfaisante ou très bonne.</p>`;
    if (!pending) { const b = bestOf(EV.key); if (b == null || tot > b) setProg(EV.key[0], EV.key[1], { best: tot }); }
  }
  function evRendre() {
    if (EV.done) return; EV.done = true; clearInterval(EV.tm);
    evQs().forEach((q, k) => { const qa = $(`.evq2[data-k="${k}"]`), fb = $('.evfb', qa);
      if (q.choices) { const sel = $('.ch.sel', qa), ok = !!sel && +sel.dataset.k === q.ok; EV.got[k] = ok ? q.pts : 0; qa.classList.add(ok ? 'ok' : 'ko'); fb.innerHTML = ok ? `✅ +${pts(q.pts)}` : `❌ 0 pt · réponse attendue : <b>${q.a}</b>`; }
      else if (q.v != null) { const ok = M.check({ v: q.v, tol: q.tol, irr: /irréductible/i.test(q.t || '') }, $('.inp', qa).value); EV.got[k] = ok ? q.pts : 0; qa.classList.add(ok ? 'ok' : 'ko'); fb.innerHTML = ok ? `✅ +${pts(q.pts)}` : `❌ 0 pt · réponse attendue : <b>${q.a}</b>`; }
      else fb.innerHTML = `<p>💬 Réponse attendue : ${q.a}</p><p class="selfev">Je me note : <button class="btn sm" data-self="1" data-k="${k}">Réussi · ${pts(q.pts)}</button><button class="btn sm ghost" data-self=".5" data-k="${k}">En partie · ${pts(q.pts / 2)}</button><button class="btn sm ghost" data-self="0" data-k="${k}">Pas réussi · 0</button></p>`; });
    $('.evred2').insertAdjacentHTML('beforeend', `<span class="selfev"> Je me note : <button class="btn sm" data-self="1" data-k="redac">Clair et complet · ${pts(EV.e.redac)}</button><button class="btn sm ghost" data-self=".5" data-k="redac">En partie · ${pts(EV.e.redac / 2)}</button><button class="btn sm ghost" data-self="0" data-k="redac">À revoir · 0</button></span>`);
    $$('.evq2 .inp, .evq2 .ch').forEach(i => i.disabled = true); $('[data-ev="rendre"]').hidden = true; $('[data-ev="again"]').hidden = false; evScore(); $('#ev-res').scrollIntoView({ block: 'nearest' });
  }
  /* les trois CCF blancs */
  const CCF = DATA.ccf || [];
  const ccfP1 = CCF[0] ? CCF[0].auto.reduce((a, q) => a + q.pts, 0) : 3, ccfRed = CCF[0] ? CCF[0].redac : 1, ccfP2 = 10 - ccfP1 - ccfRed;
  const ccfList = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>🎓 Trois CCF blancs</h1><p>Au CAP, les mathématiques sont évaluées en contrôle en cours de formation (CCF), dans ton établissement. Chaque sujet blanc dure 45 minutes et vaut 10 points : partie 1 sur ${fr2(ccfP1)} points, sans calculatrice ; partie 2 sur ${fr2(ccfP2)} points, avec la calculatrice ; ${fr2(ccfRed)} point pour la rédaction.</p></section>`
    + `<div class="panel"><p><b>⏱️ 45 minutes</b> · <b>⚡ partie 1 : 10 min sans calculatrice</b> · <b>🧩 partie 2 : 35 min</b> · <b>✍️ ${fr2(ccfRed)} point de rédaction</b></p><p class="small">Dans la partie 2, les exercices sont indépendants : commence par celui que tu préfères, et laisse une trace de tes essais. Ces sujets sont des entraînements : ton professeur choisit le format réel de ton CCF.</p>${DATA.pdfccf ? `<p><a class="btn ghost" href="${DATA.pdfccf}" download>📄 Les trois sujets en PDF</a></p>` : ''}</div>`
    + `<div class="grid">${CCF.map(sj => { const b = bestOf(['ccf', sj.id]); return `<a class="card c-brand" href="#/ccf/${sj.id}"><span class="card-n">${sj.id}</span><span class="card-i">🎓</span><span class="card-t">${esc(sj.titre)}</span><span class="card-d">${sj.exos.map(x => esc(x.t)).join(' · ')}</span><span class="card-p">${b != null ? `★ ${fr2(b)}/10` : '45 minutes, sur 10'}</span></a>`; }).join('')}</div>`;
  const ccfView = id => { const sj = CCF.find(x => x.id === id); if (!sj) return ccfList();
    return `<p><a class="back" href="#/ccf">← Les CCF blancs</a></p>` + copie(sj, 'brand', ['ccf', sj.id], `🎓 CCF blanc ${sj.id} · CAP`, 45); };

  /* ---------- glossaire, données, à propos ---------- */
  const wordCard = (w, c) => `<article class="wcard c-${c.col}"><div class="w-ill">${w.pic}</div><h3>${w.mot}${w.abr ? ` <span class="sym">${w.abr}</span>` : ''}</h3><p>${w.def}</p>${w.formule ? `<p class="w-f">${w.formule}</p>` : ''}${w.sens ? `<p class="w-s">↔️ ${w.sens}</p>` : ''}<p class="w-p">« ${w.phrase} »</p></article>`;
  /* glossaire : par thème (par défaut), par chapitre ou de A à Z, avec une barre de recherche */
  const GTHEMES = [['🔢 Nombres et calculs', [1, 2, 3]], ['📊 Proportionnalité, statistiques et probabilités', [4, 6, 7]], ['📈 Fonctions', [5]], ['📐 Espace, géométrie et mesures', [8, 9, 10]]];
  const GLO = { q: '', mode: 'theme' };
  const gnorm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/<[^>]*>/g, '');
  const gword = (w, c) => `<div class="wc-wrap"><span class="wc-ch c-${c.col}">Chapitre ${c.n}</span>${wordCard(w, c)}</div>`;
  function gloList() {
    const q = gnorm(GLO.q).trim(), all = CH.flatMap(c => c.words.map(w => [w, c]));
    const hit = ([w]) => !q || gnorm(w.mot + ' ' + (w.abr || '') + ' ' + w.def + ' ' + (w.phrase || '')).includes(q);
    const sel = all.filter(hit);
    if (!sel.length) return `<p class="panel">Aucun mot ne correspond à « ${esc(GLO.q)} ». Essaie un mot plus court, ou regarde la liste complète en effaçant la recherche.</p>`;
    const count = `<p class="gcount" aria-live="polite">${sel.length} mot${sel.length > 1 ? 's' : ''}${q ? ` pour « ${esc(GLO.q)} »` : ''}</p>`;
    const grp = (t, items) => items.length ? `<h2 class="etape">${t} <small>${items.length}</small></h2><div class="words">${items.map(([w, c]) => gword(w, c)).join('')}</div>` : '';
    if (GLO.mode === 'az') return count + `<div class="words">${sel.sort((a, b) => gnorm(a[0].mot).localeCompare(gnorm(b[0].mot), 'fr')).map(([w, c]) => gword(w, c)).join('')}</div>`;
    if (GLO.mode === 'chap') return count + CH.map(c => grp(`${c.icone} Chapitre ${c.n} · ${esc(c.titre)}`, sel.filter(x => x[1] === c))).join('');
    return count + GTHEMES.map(([t, ns]) => grp(t, sel.filter(x => ns.includes(x[1].n)))).join('');
  }
  const glossaire = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>🔤 Glossaire visuel</h1><p>Les mots du programme, rangés par thème, avec un schéma, une définition et une phrase pour les réutiliser.</p></section>
    <div class="gtools"><label class="gsearch"><span aria-hidden="true">🔎</span><input id="glo-q" type="search" inputmode="search" autocomplete="off" placeholder="Chercher un mot…" aria-label="Chercher un mot dans le glossaire" value="${esc(GLO.q)}"></label>
    <div class="gmodes" role="group" aria-label="Classer les mots">${[['theme', 'Par thème'], ['chap', 'Par chapitre'], ['az', 'De A à Z']].map(([k, l]) => `<button class="btn sm ghost ${GLO.mode === k ? 'on' : ''}" data-gmode="${k}" aria-pressed="${GLO.mode === k}">${l}</button>`).join('')}</div></div><div id="glo-list">${gloList()}</div>`;
  const donnees = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>💾 Mes données</h1><p>Ta progression reste sur cet appareil. Tu peux la sauvegarder dans un fichier, la recharger ailleurs ou l’effacer.</p></section>
    <div class="panel"><p><button class="btn" data-export>⬇️ Exporter ma progression</button></p><p><label class="btn ghost">⬆️ Importer un fichier<input type="file" accept="application/json" data-import hidden></label></p><p><button class="btn danger" data-clear>🗑️ Effacer ma progression</button></p><p class="small">Format : fichier JSON « maths-cap-progression ». Rien n’est envoyé sur Internet.</p></div>
    <div class="panel"><h3>👩‍🏫 Mode professeur(e)</h3><p class="small">Affiche les corrigés (en rouge) sous chaque exercice et, à côté de la page du manuel (la même chez l’élève et chez le professeur), la page de l’annexe « détail des calculs » du manuel professeur. À utiliser pour projeter au tableau : désactive-le avant de projeter aux élèves.</p><p><button class="btn ghost" data-prof aria-pressed="false">👩‍🏫 Activer / désactiver</button></p></div>
    <div class="panel"><h3>Taille du texte</h3><p><button class="btn ghost" data-size="1">Normale</button> <button class="btn ghost" data-size="1.15">Grande</button> <button class="btn ghost" data-size="1.3">Très grande</button></p></div>`;
  const apropos = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>À propos</h1></section><div class="panel prose"><p><b>Maths · CAP</b> accompagne le manuel du même nom, pour les élèves de CAP, en première comme en deuxième année.</p><p>Il suit le programme de mathématiques des classes préparant au CAP (Bulletin officiel de l’éducation nationale, numéro spécial n° 5 du 11 avril 2019) : statistique et probabilités, proportionnalité, pourcentages, équations, fonctions, puis, selon le groupement, les calculs commerciaux et financiers (groupement 2) ou la géométrie (groupement 1). Les cinq compétences (s’approprier, analyser, réaliser, valider, communiquer) sont évaluées sur quatre degrés de maîtrise.</p><p>L’appli suit le manuel page par page : chaque écran porte le numéro de la page du manuel, avec les mêmes exercices, les mêmes numéros et les mêmes nombres, et un encart indique s’il s’agit de la leçon, d’un exercice, d’un problème ou de l’évaluation. Chaque chapitre part d’une scène de pop culture : un document à lire (Départ), une leçon où chaque notion suit le même chemin (je découvre, la méthode, la solution, je retiens, à moi), un exercice résolu puis le même à compléter (Méthodes), des petits calculs sans contexte (« Je m’entraîne à la mécanique ») et des exercices à support visuel qui changent à chaque essai dans l’appli, avec une version guidée 🌱 et une version défi 🚀 de chaque exercice (S’entraîner), un problème « vers le CCF » avec le métier derrière la scène, et une évaluation au format du CCF notée sur 10. Trois CCF blancs chronométrés complètent l’ensemble. Le manuel imprimé reprend le même contenu en 156 pages : dans l’appli, les nombres sont ceux du manuel par défaut ; le bouton « Aléatoires » les change à chaque essai, pour projeter ou différencier.</p><p><b>Données réelles</b>, sourcées dans chaque document : Wikipédia (épisodes des Simpson, statue de l’Unicorn Gundam), CNC (entrées au cinéma en 2025), FDJ et La finance pour tous (Loto et EuroMillions), World Athletics et IAAF (100 m de Usain Bolt, Berlin 2009), Dig Minecraft (recette du bloc de fer), JeChange et centre d’aide Netflix (tarifs), Fiducial (taux de TVA), IFAB (lois du jeu). Quelques simulations de dés ont été faites pour ce manuel : elles sont reproductibles et signalées comme telles. Les personnages et les logos ne sont jamais dessinés : seuls les chiffres comptent. Tout le reste (boutiques, clubs, prix, enquêtes) est inventé pour les exercices.</p><p><b>Auteur</b> : Tom Rougeaud. Contenu et application sous licence <b>CC BY-NC 4.0</b> : réutilisation libre, sans usage commercial, en citant l’auteur.</p><p class="small">Version ${DATA.version}.</p></div>`;
  const confid = () => `<section class="chead2 c-brand"><a class="back" href="#/">← Accueil</a><h1>Confidentialité</h1></section><div class="panel prose"><p><b>Aucune donnée personnelle n’est collectée.</b> Pas de compte, pas de cookie, pas de traceur, pas de publicité, pas de police ou de script chargé depuis un autre site.</p><p>Ta progression (notions vues, exercices réussis, problèmes terminés, meilleures notes aux évaluations et aux CCF blancs, taille du texte) est enregistrée uniquement dans la mémoire de ton navigateur (stockage local), sous des clés commençant par « mcvcap.v1. ». Elle ne quitte jamais ton appareil.</p><p>La lecture à voix haute utilise la voix installée sur ton appareil ; selon le système, elle peut fonctionner sans connexion.</p><p>Si tu installes l’appli sur ton écran d’accueil, ton navigateur garde sur ton appareil une copie des fichiers de ce site pour qu’elle s’ouvre aussi sans connexion. Ton choix « Plus tard » est mémorisé au même endroit que ta progression.</p><p>Tu peux à tout moment exporter ou effacer ces données depuis la page <a href="#/donnees">Mes données</a>. Effacer les données du site dans ton navigateur produit le même effet.</p></div>`;

  /* ---------- routeur ---------- */
  function render() {
    const h = location.hash.replace(/^#\/?/, ''), [path, query] = h.split('?'), parts = path.split('/').filter(Boolean);
    let html; if (EV && EV.tm) clearInterval(EV.tm); EV = null; DEP = null;
    if (!parts.length) html = home();
    else if (byId[parts[0]]) html = chapter(byId[parts[0]], parts[1]);
    else if (parts[0] === 'glossaire') html = glossaire();
    else if (parts[0] === 'college') html = pontPage();
    else if (parts[0] === 'ccf') html = parts[1] ? ccfView(parts[1]) : ccfList();
    else if (parts[0] === 'donnees') html = donnees();
    else if (parts[0] === 'a-propos') html = apropos();
    else if (parts[0] === 'confidentialite') html = confid();
    else html = home();
    $('#main').innerHTML = html; if (canSpeak) speechSynthesis.cancel();
    $$('#main .ex2.tr').forEach(mountTr);
    $$('#main table').forEach(t => { if (!t.closest('.tscroll, .rs, .tk, .sh, .dep-doc, .sup')) { const w = document.createElement('div'); w.className = 'tscroll'; t.replaceWith(w); w.appendChild(t); } });
    const wg = $('#wg'); if (wg && window.MCVW && window.MCVW[parts[0]]) { try { window.MCVW[parts[0]](wg); } catch (err) { wg.innerHTML = '<p>Ce simulateur n’a pas pu démarrer sur cet appareil.</p>'; console.error(err); } }
    const ex = query && new URLSearchParams(query).get('ex'); if (ex && $('#ex-' + ex)) { $('#ex-' + ex).scrollIntoView({ block: 'start' }); $('#ex-' + ex).classList.add('flashy'); } else window.scrollTo(0, 0);
    document.title = (parts[0] && byId[parts[0]] ? byId[parts[0]].titre + ' · ' : '') + 'Maths · CAP';
  }

  /* ---------- événements ---------- */
  document.addEventListener('click', e => {
    const cell = e.target.closest('#dep-doc [data-cell]');
    if (cell && DEP) { // départ : on répond en touchant le document
      const qs = DEP.d.qs; let j = qs.findIndex((q, i) => !DEP.got[i] && q.kind === 'tap'); if (j < 0) j = qs.findIndex((q, i) => !DEP.got[i] && hasCells(DEP.d, q)); if (j < 0) return;
      const q = qs[j]; $$('#dep-doc [data-cell]').forEach(x => x.classList.remove('tapok', 'tapko'));
      if (q.kind === 'tap') { const ok = cell.dataset.cell === q.cell; cell.classList.add(ok ? 'tapok' : 'tapko'); depAnswer(j, ok, ok ? `${bravo()} (${q.a})` : '❌ Pas cette case : suis du doigt la ligne et la colonne de la question.'); }
      else { const k = +cell.dataset.cell, ok = k === q.ok; cell.classList.add(ok ? 'tapok' : 'tapko'); depAnswer(j, ok, ok ? `${bravo()} (${q.a})` : `❌ Ce n’est pas « ${q.choices[k]} ». Regarde encore le document.`); }
      return;
    }
    const go = e.target.closest('[data-goto]'); if (go) { e.preventDefault(); const el = document.getElementById(go.dataset.goto); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const t = e.target.closest('button, [data-say]'); if (!t) return;
    if (t.dataset.gmode) { GLO.mode = t.dataset.gmode; $$('[data-gmode]').forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); $('#glo-list').innerHTML = gloList(); return; }
    if (t.dataset.say) { const el = $(t.dataset.say); if (el) { const cl = el.cloneNode(true); cl.querySelectorAll('.kx').forEach(k => k.replaceWith(' ' + (k.dataset.t || '') + ' ')); cl.querySelectorAll('.say, .t3').forEach(b => b.remove()); speak(cl.textContent); } return; }
    if (t.dataset.nombres) { store.set('modeAlea', t.dataset.nombres === 'alea'); [SEEDS, TRMAN, MSEED, AUTOS, FSEED, DEPSEED].forEach(o => Object.keys(o).forEach(k => delete o[k])); render(); return; }
    if (t.hasAttribute('data-sais')) { const b = $('.saisbox'); b.hidden = !b.hidden; return; }
    // départ
    if (t.dataset.dk != null && DEP) { const li = t.closest('.dq'), j = +li.dataset.j, q = DEP.d.qs[j], ok = +t.dataset.dk === q.ok; $$('.ch', li).forEach(b => b.classList.toggle('sel', b === t)); depAnswer(j, ok, ok ? `${bravo()} ${q.a !== q.choices[q.ok] ? `(${q.a})` : ''}` : '❌ Pas encore : relis le document.'); return; }
    if (t.hasAttribute('data-dv') && DEP) { const li = t.closest('.dq'), j = +li.dataset.j, q = DEP.d.qs[j], n = (+li.dataset.n || 0) + 1; li.dataset.n = n; const v = TR.verdict({ v: q.v, tol: q.tol, irr: /irréductible/i.test(q.t || '') }, $('.inp', li).value); depAnswer(j, v.ok, v.ok ? `${bravo()}` : n >= 2 ? `❌ Réponse : <b>${q.a}</b>` : '❌ Pas encore : relis le document et réessaie.'); return; }
    if (t.hasAttribute('data-mandep')) { const c = byId[cur()]; delete DEPSEED[c.id]; const art = $('#dep'); const tmp = document.createElement('div'); tmp.innerHTML = depApp(c); art.replaceWith($('#dep', tmp)); return; }
    if (t.hasAttribute('data-newdep')) { const c = byId[cur()]; DEPSEED[c.id] = rnd9(); const art = $('#dep'); const tmp = document.createElement('div'); tmp.innerHTML = depApp(c); art.replaceWith($('#dep', tmp)); return; }
    // leçon
    if (t.dataset.temps) { showTemps(t.closest('.nt'), false); return; }
    if (t.dataset.tout) { showTemps(t.closest('.nt'), true); return; }
    if (t.hasAttribute('data-replay-vis')) { playVis(t.closest('.tp')); return; }
    if (t.dataset.amoi != null) { const li = t.closest('li'); $('.amoi-a', li).hidden = false; t.remove(); return; }
    // méthodes
    if (t.hasAttribute('data-next')) { const rs = t.closest('.rs'), hid = $$('.step[hidden]', rs); if (hid[0]) hid[0].hidden = false; if (hid.length <= 1) { $('.rs-ver', rs).hidden = false; $('.rs-rep', rs).hidden = false; t.disabled = true; } return; }
    if (t.hasAttribute('data-all')) { const rs = t.closest('.rs'); $$('.step', rs).forEach(s => s.hidden = false); $('.rs-ver', rs).hidden = false; $('.rs-rep', rs).hidden = false; $('[data-next]', rs).disabled = true; return; }
    if (t.hasAttribute('data-rs2')) { checkRs2(t.closest('.rs')); return; }
    // choix (QCM)
    if (t.classList.contains('ch') && t.dataset.k != null) { $$('.ch', t.parentNode).forEach(b => b.classList.remove('sel', 'good')); t.classList.add('sel'); if (EV && !EV.t0 && t.closest('.evq2')) startChrono(); return; }
    // s’entraîner
    const card = t.closest('.ex2.tr');
    if (card) { const c = byId[card.dataset.c], en = trAll(c).find(x => x.id === card.dataset.e);
      if (t.hasAttribute('data-check')) { checkTr(card); return; }
      if (t.hasAttribute('data-hint')) { hint(card, genOf(c, en).hints); return; }
      if (t.hasAttribute('data-sol')) { const g = genOf(c, en); $('.fbs', card).insertAdjacentHTML('beforeend', `<p class="sol">👁️ ${g.items.map(it => `${it.k}. ${it.a}`).join(' ; ')}</p>`); t.remove(); return; }
      if (t.hasAttribute('data-man')) { delete SEEDS[c.id + en.id]; delete TRMAN[c.id + en.id]; const tmp = document.createElement('div'); tmp.innerHTML = trCard(c, en, trAll(c).indexOf(en)); const nc = tmp.firstElementChild; card.replaceWith(nc); mountTr(nc); return; }
      if (t.hasAttribute('data-new')) { SEEDS[c.id + en.id] = rnd9(); delete TRMAN[c.id + en.id]; const tmp = document.createElement('div'); tmp.innerHTML = trCard(c, en, trAll(c).indexOf(en)); const nc = tmp.firstElementChild; card.replaceWith(nc); mountTr(nc); return; } }
    // problèmes
    const pb = t.closest('.pb');
    if (pb) { const c = byId[pb.dataset.c], p = findP(c, pb.dataset.p);
      if (t.hasAttribute('data-qv')) { checkQ(pb, t.closest('.qa')); return; }
      if (t.hasAttribute('data-qs')) { const qa = t.closest('.qa'); $('.qa-fb', qa).innerHTML = `💬 Une réponse possible : ${p.qs[+qa.dataset.j].a}`; return; }
      if (t.hasAttribute('data-phint')) { hint(pb, p.hints); if (+pb.dataset.h >= p.hints.length) { t.disabled = true; t.textContent = '💡 Indices vus'; } else t.textContent = `💡 Indice ${+pb.dataset.h + 1}`; return; }
      if (t.hasAttribute('data-pouce')) { $('.pouce2', pb).hidden = false; return; }
      if (t.hasAttribute('data-corr')) { $('.corr2', pb).hidden = false; return; }
      if (t.hasAttribute('data-done')) { markDone(c, p, pb); return; } }
    // s’évaluer
    if (t.dataset.ev === 'rendre') { evRendre(); return; }
    if (t.dataset.ev === 'again') { render(); return; }
    if (t.hasAttribute('data-chrono') && EV) { const tm = $('#ev-timer'); tm.hidden = false; t.hidden = true; if (!EV.t0) startChrono(); return; }
    if (t.dataset.self != null && EV) { const kk = t.dataset.k; if (kk === 'redac') EV.got.redac = EV.e.redac * +t.dataset.self; else EV.got[+kk] = evQs()[+kk].pts * +t.dataset.self; $$(`[data-self][data-k="${kk}"]`).forEach(b => b.classList.toggle('ghost', b !== t)); evScore(); return; }
    // données
    if (t.hasAttribute('data-export')) { const blob = new Blob([JSON.stringify({ app: APP, version: VER, date: new Date().toISOString(), progression: prog(), preferences: prefs() }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'maths-cap-progression.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
    if (t.hasAttribute('data-clear')) { if (confirm('Effacer toute ta progression sur cet appareil ?')) { store.clear(); applyPrefs(); render(); } return; }
    if (t.hasAttribute('data-prof')) { store.set('preferences', Object.assign(prefs(), { prof: PROFON() ? 0 : 1 })); applyPrefs(); render(); return; }
    if (t.dataset.size) { store.set('preferences', Object.assign(prefs(), { texte: +t.dataset.size })); applyPrefs(); return; }
  });
  /* chrono : compte à rebours (45 min ou 2 h) ; il démarre au clic sur le bouton ou à la première réponse */
  function startChrono() { if (!EV || EV.t0) return; EV.t0 = Date.now(); const T = EV.min * 60; const tick = () => { const el = $('#ev-timer'); if (!el || !EV) return; el.hidden = false; const left = Math.max(0, T - Math.floor((Date.now() - EV.t0) / 1000)), h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60); el.textContent = left ? `⏱️ ${h ? h + ' h ' : ''}${String(m).padStart(2, '0')}:${String(left % 60).padStart(2, '0')} restantes` : '⏱️ Temps écoulé : rends ta copie'; el.classList.toggle('late', left < 300); }; tick(); EV.tm = setInterval(tick, 1000); }
  document.addEventListener('input', e => { if (EV && !EV.t0 && e.target.closest('.evq2')) startChrono(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.matches('.ex2.tr .inp')) { e.preventDefault(); const all = $$('.inp', e.target.closest('.ex2')), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus(); else checkTr(e.target.closest('.ex2')); }
        else if (e.target.matches('.qa .inp:not(.txt)') && !e.target.closest('.evq2')) { e.preventDefault(); const b = $('[data-qv]', e.target.closest('.qa')); if (b) b.click(); }
    else if (e.target.matches('.dq .inp')) { e.preventDefault(); $('[data-dv]', e.target.closest('.dq')).click(); }
    else if (e.target.matches('.rsi')) { e.preventDefault(); const all = $$('.rsi', e.target.closest('.rs')), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus(); else checkRs2(e.target.closest('.rs')); }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-import]')) { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (d.app !== APP) throw new Error('fichier d’une autre appli'); store.set('progression', d.progression || {}); if (d.preferences) store.set('preferences', d.preferences); applyPrefs(); alert('Progression importée.'); render(); } catch (err) { alert('Fichier non reconnu : ' + err.message); } }; r.readAsText(f); } });
  function applyPrefs() { document.documentElement.style.setProperty('--z', prefs().texte || 1); document.body.classList.toggle('profmode', PROFON()); const b = document.querySelector('[data-prof]'); if (b) b.setAttribute('aria-pressed', PROFON() ? 'true' : 'false'); }
  window.addEventListener('hashchange', render);
  /* pour les tests automatiques : lecture seule des tirages en cours */
  window.MCVAPP = { seeds: SEEDS, dep: () => DEP && DEP.d }; window.MCVADATA = DATA; window.MCVAFNV = fnv;
  applyPrefs(); render();

  /* ===== Barre de touches rapides pour écrire une réponse (téléphone et tablette) =====
     Le clavier « chiffres » d’un téléphone n’a ni signe moins, ni barre de fraction, ni lettre :
     cette barre, collée au-dessus du clavier, permet d’écrire − / × ÷ ^ ² √ ( ) x π ; la touche ABC / 123 change de clavier. */
  (function () {
    if (!(window.matchMedia && matchMedia('(pointer:coarse)').matches)) return;       // PC : le vrai clavier suffit
    const bar = document.createElement('div'); bar.id = 'kbar'; bar.hidden = true; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Touches rapides pour écrire ta réponse');
    bar.innerHTML = ['−', '/', '×', '÷', '^', '²', '√', '(', ')', 'x', 'π'].map(k => `<button type="button" class="kk" data-k="${k}" aria-label="${({ '−': 'moins', '/': 'barre de fraction', '×': 'fois', '÷': 'divisé par', '^': 'puissance', '²': 'au carré', '√': 'racine carrée', '(': 'parenthèse ouvrante', ')': 'parenthèse fermante', x: 'lettre x', 'π': 'pi' })[k]}">${k}</button>`).join('') + '<button type="button" class="kk kmode" data-mode aria-label="Changer de clavier : lettres ou chiffres">ABC</button>';
    document.body.appendChild(bar);
    let cur = null, switching = false, hideT = 0;
    const isAns = el => !!(el && el.matches && el.matches('input.inp, textarea.inp, input.tbi, input.rsi') && !el.matches('[type=search],[type=range]') && !el.closest('.gtools'));
    const place = () => { const vv = window.visualViewport; if (!vv) { bar.style.bottom = '0'; bar.style.top = 'auto'; return; } bar.style.top = Math.max(0, vv.offsetTop + vv.height - bar.offsetHeight) + 'px'; bar.style.left = vv.offsetLeft + 'px'; bar.style.width = vv.width + 'px'; };
    const label = () => { const b = $('[data-mode]', bar); if (b && cur) b.textContent = cur.inputMode === 'text' ? '123' : 'ABC'; };
    const show = el => { cur = el; clearTimeout(hideT); bar.hidden = false; document.body.classList.add('kb-on'); label(); place(); };
    const hide = () => { hideT = setTimeout(() => { if (switching || isAns(document.activeElement)) return; bar.hidden = true; document.body.classList.remove('kb-on'); cur = null; }, 160); };
    document.addEventListener('focusin', e => { if (isAns(e.target)) show(e.target); });
    document.addEventListener('focusout', e => { if (isAns(e.target)) hide(); });
    if (window.visualViewport) { visualViewport.addEventListener('resize', place); visualViewport.addEventListener('scroll', place); }
    /* pointerdown + preventDefault : la touche ne vole pas le focus, le clavier reste ouvert */
    bar.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b || !cur) return; e.preventDefault();
      if (b.hasAttribute('data-mode')) { const el = cur; switching = true; el.inputMode = el.inputMode === 'text' ? 'decimal' : 'text'; el.blur(); setTimeout(() => { el.focus(); switching = false; label(); }, 40); return; }
      const k = b.dataset.k, a = cur.selectionStart == null ? cur.value.length : cur.selectionStart, z = cur.selectionEnd == null ? a : cur.selectionEnd;
      cur.setRangeText(k, a, z, 'end'); cur.dispatchEvent(new Event('input', { bubbles: true }));
    });
  })();
})();
