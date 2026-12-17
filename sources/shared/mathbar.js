/* ============================================================================
   Mini-barre d’écriture mathématique — commune à toutes les applis « Maths et MCV » (3e, CAP, 2de, 1re, Terminale)
   Auteur : Tom Rougeaud · réalisé avec l’aide de l’IA Claude Opus 5.5 (Anthropic) · licence CC BY-NC 4.0
   Rôle :
   - quand l’élève écrit dans une case réponse, une petite barre apparaît (sous la case sur ordinateur,
     au-dessus du clavier sur téléphone) ; elle disparaît quand il quitte la case ;
   - jeu de boutons FIXE (le même partout, pour ne jamais donner d’indice sur la forme de la réponse) :
     − (moins) · □/□ (fraction) · x² · xⁿ (puissance) · √ (racine) · ( ) · × · ? (aide) ;
     sur téléphone, en plus : x, π et ABC/123 (le clavier chiffres n’a pas de lettres) ;
   - les boutons placent des cases □ à remplir, comme dans MathNotes : la case est sélectionnée,
     l’élève tape par-dessus ; Tab (ou le bouton ⇥) passe à la case suivante ;
   - un aperçu en direct (KaTeX, déjà embarqué dans l’appli) montre la réponse bien écrite ;
   - la case réponse reste un champ texte simple : la correction (answer.js) lit les mêmes écritures
     qu’avant (3/4, x^2, √(2), (−3)^2…) ; une réponse qui contient encore □ est toujours refusée.
   Aucune donnée n’est envoyée ni enregistrée. Aucune ressource externe.
   ============================================================================ */
(function (root) {
  'use strict';

  /* ===== 1. Traduction de l’écriture tapée en LaTeX (pour l’aperçu seulement) ===== */
  /* Petit analyseur maison (pas d’eval) : nombres, x, π, □, + − × ÷ /, ^, ², ³, √, racine( ), parenthèses.
     Renvoie null si l’écriture contient autre chose (une unité, une phrase) : on n’affiche alors pas d’aperçu. */
  function toTex(src) { const r = toMath(src); return r ? r.tex : null; }
  function toHtml(src) { const r = toMath(src); return r ? r.html : null; }
  const he = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  /* renvoie { tex, html } : LaTeX pour KaTeX, et HTML de secours quand KaTeX n’est pas embarqué (appli de Terminale) */
  function toMath(src) {
    const s = String(src == null ? '' : src).replace(/\*\*/g, '^').trim();
    if (!s) return null;
    /* découpage en jetons */
    const toks = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      const num = /^\d+(?:[   ]\d{3})*(?:[.,]\d+)?/.exec(s.slice(i));
      if (num) { toks.push({ t: 'n', v: num[0].replace(/[.,](\d+)$/, '{,}$1').replace(/[   ]/g, '\\,'), h: num[0].replace(/[.,](\d+)$/, ',$1').replace(/[   ]/g, ' ') }); i += num[0].length; continue; }   // virgule décimale, puis espaces des milliers
      const w = /^(racine|sqrt|pi)/i.exec(s.slice(i));
      if (w) { toks.push({ t: w[1].toLowerCase() === 'pi' ? 'pi' : 'rac' }); i += w[0].length; continue; }
      if (/[xX]/.test(c)) { toks.push({ t: 'x' }); i++; continue; }
      if ('+−-–'.includes(c)) { toks.push({ t: c === '+' ? '+' : '-' }); i++; continue; }
      if ('×*·'.includes(c)) { toks.push({ t: '*' }); i++; continue; }
      if (c === '÷') { toks.push({ t: '÷' }); i++; continue; }
      if (c === '/') { toks.push({ t: '/' }); i++; continue; }
      if (c === '^') { toks.push({ t: '^' }); i++; continue; }
      if (c === '²' || c === '³') { toks.push({ t: 'e', v: c === '²' ? '2' : '3' }); i++; continue; }
      if (c === '√') { toks.push({ t: 'rac' }); i++; continue; }
      if (c === 'π') { toks.push({ t: 'pi' }); i++; continue; }
      if (c === '□') { toks.push({ t: 'box' }); i++; continue; }
      if (c === '(' || c === ')') { toks.push({ t: c }); i++; continue; }
      return null;                                                    // caractère inconnu (unité, phrase) : pas d’aperçu
    }
    let p = 0;
    const peek = () => toks[p], eat = t => (toks[p] && toks[p].t === t ? toks[p++] : null);
    const N = (tex, html, g) => Object.assign({ tex, html }, g || {});
    const st = g => (g.par ? g.in : g);                               // enlève les parenthèses d’un groupe (fraction, racine, exposant)
    const SQH = '<span class="mb-sq"></span>';
    /* base : nombre, x, π, □, (expression), racine, moins */
    function base() {
      const k = peek(); if (!k) throw 0;
      if (k.t === 'n') { p++; return N(k.v, he(k.h)); }
      if (k.t === 'x') { p++; return N('x', '<i>x</i>'); }
      if (k.t === 'pi') { p++; return N('\\pi', 'π'); }
      if (k.t === 'box') { p++; return N('\\square', SQH); }
      if (k.t === '(') { p++; const e = expr(); if (!eat(')')) throw 0; return N('\\left(' + e.tex + '\\right)', '(' + e.html + ')', { par: true, in: e }); }
      if (k.t === 'rac') { p++; const a = st(factor()); return N('\\sqrt{' + a.tex + '}', '√<span class="mb-rad">' + a.html + '</span>'); }
      if (k.t === '-') { p++; const a = factor(); return N('-' + a.tex, '−' + a.html); }
      throw 0;
    }
    /* facteur : base suivie d’exposants */
    function factor() {
      let b = base();
      for (;;) {
        if (eat('^')) { const a = st(peek() && peek().t === '-' ? (p++, (q => N('-' + q.tex, '−' + q.html))(base())) : base()); b = N('{' + b.tex + '}^{' + a.tex + '}', b.html + '<sup>' + a.html + '</sup>'); continue; }
        const e = eat('e'); if (e) { b = N('{' + b.tex + '}^{' + e.v + '}', b.html + '<sup>' + e.v + '</sup>'); continue; }
        return b;
      }
    }
    /* terme : produits, quotients, fractions (a/b = fraction de tout ce qui précède dans le terme) */
    function term() {
      let left = factor();
      for (;;) {
        const k = peek(); if (!k) return left;
        if (k.t === '*') { p++; const r = factor(); left = N(left.tex + '\\times ' + r.tex, left.html + ' × ' + r.html); continue; }
        if (k.t === '÷') { p++; const r = factor(); left = N(left.tex + '\\div ' + r.tex, left.html + ' ÷ ' + r.html); continue; }
        if (k.t === '/') { p++; const a = st(left), b = st(factor()); left = N('\\dfrac{' + a.tex + '}{' + b.tex + '}', '<span class="mb-fq"><span>' + a.html + '</span><span>' + b.html + '</span></span>'); continue; }
        if (['n', 'x', 'pi', 'box', '(', 'rac'].includes(k.t)) { const r = factor(); left = N(left.tex + r.tex, left.html + r.html); continue; }   // produit implicite : 2x, 3(x+1)
        return left;
      }
    }
    /* expression : sommes et différences (signe moins en tête : −3/4 s’écrit −¾) */
    function expr() {
      let o = eat('-') ? (q => N('-' + q.tex, '−' + q.html))(term()) : term();
      for (;;) {
        if (eat('+')) { const r = term(); o = N(o.tex + '+' + r.tex, o.html + ' + ' + r.html); }
        else if (eat('-')) { const r = term(); o = N(o.tex + '-' + r.tex, o.html + ' − ' + r.html); }
        else return o;
      }
    }
    try { const t = expr(); return p === toks.length ? t : null; } catch (e) { return null; }
  }
  root.MCVMB = { toTex, toHtml };                                             // pour les tests (Node et navigateur)
  if (typeof document === 'undefined') return;                        // en Node : seulement l’analyseur

  /* ===== 2. Style de la barre (injecté une seule fois, couleurs sobres) ===== */
  const css = `
#mbar{position:absolute;z-index:80;pointer-events:none;max-width:calc(100vw - 16px);font-family:'Nunito Sans',system-ui,sans-serif;color:#1F2547;height:auto}
#mbar .mb-tog{pointer-events:auto;min-height:44px;border:1px solid #9AA1BC;border-radius:22px;background:#fff;color:#1F2547;font:800 15px 'Nunito Sans',system-ui,sans-serif;padding:0 14px;box-shadow:0 3px 10px rgba(20,30,60,.14);cursor:pointer;white-space:nowrap}
#mbar .mb-tog b{font-size:18px;margin-right:2px}
#mbar .mb-tog .mb-ti{display:none}
#mbar.mb-in .mb-tog .mb-ti{display:inline}
#mbar .mb-tog:focus-visible,#mbar .mb-close:focus-visible{outline:3px solid #1F2547;outline-offset:2px}
#mbar .mb-tog[hidden]{display:none}
#mbar.mb-in .mb-tog{min-height:34px;height:34px;padding:0 10px;box-shadow:none;border-radius:17px;font-size:13px;background:#EEF1F8}   /* bouton logé dans la case */
#mbar.mb-in .mb-tog .mb-tl{display:none}
#mbar .mb-panel{pointer-events:auto;background:#fff;border:1px solid #C9CFE2;border-radius:14px;box-shadow:0 6px 18px rgba(20,30,60,.16);padding:4px 6px 6px}
#mbar .mb-panel[hidden]{display:none}
#mbar .mb-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:800;color:#4A5275;padding:0 2px 2px}
#mbar .mb-close{min-width:44px;min-height:36px;border:0;background:transparent;color:#1F2547;font:800 18px system-ui,sans-serif;cursor:pointer;border-radius:10px}
#mbar .mb-q{max-height:18vh;overflow:auto;font-size:15px;line-height:1.35;background:#F4F6FB;border-radius:10px;padding:6px 8px;margin:0 0 6px}
#mbar .mb-q[hidden]{display:none}
#mbar .mb-q *{margin:0;max-width:100%}
#mbar[hidden]{display:none}
#mbar.mb-mob.mb-open{max-width:none}
#mbar.mb-mob .mb-prev{min-height:50px;white-space:normal;font-size:20px}   /* téléphone : réponse bien lisible */
#mbar.mb-mob .mb-prev .mb-l{font-size:14px}   /* hauteur fixe : le cadre ne grandit pas pendant la frappe */
#mbar.mb-mob.mb-open .mb-panel{border-radius:14px 14px 0 0;padding:4px 6px calc(6px + env(safe-area-inset-bottom))}
#mbar .mb-row{display:grid;grid-template-columns:repeat(10,44px);gap:5px}   /* ordinateur : 2 rangées de 10 touches */
#mbar .mb-b,#mbar .mb-prev{pointer-events:auto}
#mbar.mb-compact .mb-row{grid-template-columns:repeat(5,44px)}   /* ordinateur, place réduite : 4 rangées de 5 */   /* version compacte sur ordinateur : deux rangées, quand la place manque */
#mbar.mb-compact .mb-prev{white-space:normal}
#mbar.mb-mob .mb-row{grid-template-columns:repeat(7,1fr)}   /* téléphone : clavier de 7 colonnes × 5 rangées */
#mbar .mb-s2{grid-column:span 2}
#mbar .mb-s3{grid-column:span 3}
#mbar .mb-dig{background:#fff;font-size:19px}
#mbar .mb-ed{background:#E6EAF4}
#mbar .mb-b:disabled{opacity:.4;cursor:default}
#mbar .mb-b{flex:0 0 auto;min-width:44px;min-height:44px;border:1px solid #9AA1BC;border-radius:10px;background:#F4F6FB;color:#1F2547;font:800 17px 'Nunito Sans',system-ui,sans-serif;padding:0 8px;cursor:pointer;line-height:1}
#mbar.mb-mob .mb-b{min-width:0;min-height:44px;padding:0;font-size:19px}
#mbar.mb-abc .mb-b:not([data-mb="mode"]):not([data-mb="aide"]){display:none}   /* clavier du téléphone affiché (ABC) : la barre se réduit à « 123 » et « ? » */
#mbar.mb-abc [data-mb="mode"]{grid-column:span 6}
#mbar .mb-b:hover{background:#E6EAF4}
#mbar .mb-b:active{background:#D5D9EA}
#mbar .mb-b:focus-visible{outline:3px solid #1F2547;outline-offset:1px}
#mbar .mb-next{background:#1F2547;color:#fff;border-color:#1F2547}
#mbar .mb-prev{font-size:15px;padding:2px 6px 6px;min-height:0;overflow-x:auto;white-space:nowrap}
#mbar .mb-prev[hidden]{display:none}
#mbar .mb-ans{font-size:18px;font-weight:800;color:#1F2547}
#mbar .mb-prev .mb-l{font-size:13px;color:#4A5275;margin-right:6px}
#mbar .mb-prev .mb-w{display:block;font-size:13px;color:#8A3B12;white-space:normal;margin-top:2px}
.mb-sq{display:inline-block;width:.62em;height:.62em;border:1.6px solid currentColor;border-radius:2px;vertical-align:-.04em}
.mb-fq{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 2px;font-size:.92em;line-height:1.1}
.mb-fq>span+span{border-top:1.5px solid currentColor;padding-top:1px}
.mb-rad{border-top:1.5px solid currentColor;padding:0 2px}
.mb-alt{font-size:17px}
.mb-fr{display:inline-flex;flex-direction:column;align-items:center;font-size:12px;line-height:1.05;vertical-align:middle}
.mb-fr i{display:block;width:100%;border-top:1.6px solid currentColor;margin:1px 0}
.mb-fond{position:fixed;inset:0;background:rgba(20,30,45,.55);z-index:95;display:flex;align-items:center;justify-content:center;padding:12px}
.mb-carte{background:#fff;color:#1F2547;border-radius:18px;max-width:660px;width:100%;max-height:92dvh;overflow:auto;padding:16px 18px;box-shadow:0 10px 30px rgba(0,0,0,.3);font-family:'Nunito Sans',system-ui,sans-serif}
.mb-carte h2{margin:0;font-size:20px}
.mb-chead{position:sticky;top:-16px;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;margin:-16px -18px 8px;padding:12px 10px 8px 18px;border-bottom:1px solid #D5D9EA}   /* titre et croix toujours visibles */
.mb-x{flex:0 0 auto;min-width:44px;min-height:44px;border:0;border-radius:12px;background:#EEF1F8;color:#1F2547;font:800 20px system-ui,sans-serif;cursor:pointer}
.mb-x:focus-visible{outline:3px solid #1F2547;outline-offset:2px}
.mb-t{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}
.mb-t th,.mb-t td{border-bottom:1px solid #D5D9EA;padding:6px 8px;text-align:left;vertical-align:top}
.mb-t thead th{background:#E8ECF6}
.mb-t code{background:#EEF1F8;border-radius:6px;padding:1px 6px;font-weight:800;white-space:nowrap}
.mb-ok{min-height:44px;min-width:120px;border:0;border-radius:12px;background:#1F2547;color:#fff;font:800 16px 'Nunito Sans',system-ui,sans-serif;padding:0 18px;cursor:pointer}
.mb-ok:focus-visible{outline:3px solid #8A3B12;outline-offset:2px}
@media (max-width:560px){.mb-t th,.mb-t td{padding:5px 4px;font-size:13px}}
@media (prefers-reduced-motion:reduce){#mbar{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ===== 3. Construction de la barre ===== */
  /* Par défaut, seul un petit bouton « ＋ Symboles » apparaît à côté de la case : la question reste lisible.
     Les symboles s’ouvrent seulement si l’élève touche ce bouton (et restent ouverts pour les cases suivantes, jusqu’à ce qu’il les ferme). */
  const MOB = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);   // téléphone ou tablette
  const SQ = '<span class="mb-sq" aria-hidden="true"></span>';
  /* touches : [action, contenu, nom lu par les lecteurs d’écran, classe]
     téléphone : un vrai clavier de maths (chiffres compris) qui remplace celui du téléphone ; ordinateur : les mêmes touches sans les chiffres */
  const K = {
    plus: ['+', 'plus'], moins: ['−', 'moins'], fois: ['×', 'fois'], div: ['÷', 'divisé par'],
    frac: [`<span class="mb-fr" aria-hidden="true">${SQ}<i></i>${SQ}</span>`, 'fraction'], carre: ['x²', 'au carré'], puis: ['x<sup>n</sup>', 'puissance'], rac: ['√', 'racine carrée'],
    po: ['(', 'parenthèse ouvrante'], pf: [')', 'parenthèse fermante'], x: ['<i>x</i>', 'lettre x'], pi: ['π', 'pi'], egal: ['=', 'égal'], pct: ['%', 'pour cent'], virg: [',', 'virgule'],
    gauche: ['←', 'déplacer le curseur à gauche'], droite: ['→', 'déplacer le curseur à droite'], suppr: ['⌫', 'effacer le caractère avant le curseur'], tout: ['C', 'tout effacer'],
    suite: ['⇥', 'case □ suivante'], aide: ['?', 'comment écrire ma réponse'], mode: ['ABC', 'clavier du téléphone (lettres, unités, phrases)']
  };
  for (let d = 0; d <= 9; d++) K['d' + d] = [String(d), String(d)];
  const LAYOUT = MOB
    ? ['d7 d8 d9 div frac po pf', 'd4 d5 d6 fois carre puis suppr', 'd1 d2 d3 moins rac pi gauche', 'd0 virg pct plus x egal droite', 'mode:2 tout aide suite:3']
    : ['plus moins fois div frac carre puis rac po pf', 'x pi egal pct gauche droite suppr tout suite aide'];
  const KEYS = LAYOUT.join(' ').split(' ').map(t => { const [k, n] = t.split(':'); return [k, +(n || 1)]; });
  const BTN = KEYS.map(([k, n]) => [k, K[k][0], K[k][1], (n > 1 ? ' mb-s' + n : '') + (/^d\d$|virg/.test(k) ? ' mb-dig' : '') + (/gauche|droite|suppr|tout/.test(k) ? ' mb-ed' : '')]);
  const bar = document.createElement('div');
  bar.id = 'mbar'; bar.hidden = true; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Symboles pour écrire ta réponse');
  if (MOB) bar.classList.add('mb-mob');
  bar.innerHTML = `<button type="button" class="mb-tog" data-mb="tog" aria-label="Afficher les symboles" aria-expanded="false" aria-controls="mb-panel" title="Afficher les symboles (fraction, puissance, racine…)"><b aria-hidden="true">＋</b><span class="mb-tl"> Symboles</span><span class="mb-ti" aria-hidden="true"> √</span></button>`
    + `<div class="mb-panel" id="mb-panel" hidden><div class="mb-head"><span>Symboles</span><button type="button" class="mb-close" data-mb="tog" aria-label="Fermer les symboles">✕</button></div>`
    + `<div class="mb-q" hidden></div><div class="mb-prev" aria-live="polite" hidden></div>`
    + `<div class="mb-row">${BTN.map(b => `<button type="button" class="mb-b${b[3]}${b[0] === 'suite' ? ' mb-next' : ''}" data-mb="${b[0]}" aria-label="${b[2]}" title="${b[2]}">${b[1]}</button>`).join('')}</div></div>`;
  document.body.appendChild(bar);
  const tog = bar.querySelector('.mb-tog'), panel = bar.querySelector('.mb-panel'), qcopy = bar.querySelector('.mb-q');
  const prev = bar.querySelector('.mb-prev'), next = bar.querySelector('[data-mb="suite"]'), modeB = bar.querySelector('[data-mb="mode"]');
  let open = false;                                                    // symboles ouverts ? (fermés au départ)

  /* ===== 4. Quelles cases reçoivent la barre, et où la placer ===== */
  const isAns = el => !!(el && el.matches && el.matches('input.inp, textarea.inp, input.tbi, input.rsi') && !el.matches('[type=search],[type=range],[type=checkbox],[type=radio]') && !el.closest('.gtools'));
  let cur = null, hideT = 0, switching = false;
  /* la question d’une case : sa ligne (li, ligne de tableau, paragraphe…) ; si cette ligne est réduite à « a. »,
     on lui ajoute la consigne de l’exercice (le dernier paragraphe qui la précède dans la carte) */
  const txt = el => (el.innerText || '').replace(/\s+/g, ' ').trim();
  function qparts(el) {
    const card = el.closest('article, section') || document.body;
    let box = el.closest('li, .aq, .it3, tr, p, label');
    if (!box || !card.contains(box) || txt(box).length < 2) {
      box = el.parentElement;
      while (box && box !== card && txt(box).length < 12) box = box.parentElement;
    }
    let lead = null;
    if (txt(box).length < 6) {                                         // ligne réduite à « a. » : on cherche la consigne juste avant (jamais une autre question)
      const cands = [...card.querySelectorAll('p, h3, h4, .consigne')].filter(n => !n.contains(el) && !box.contains(n) && !n.closest('li, .aq, .it3') && txt(n).length >= 12 && (n.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
      lead = cands[cands.length - 1] || null;
    }
    return { box, lead };
  }
  const qbox = el => qparts(el).box;

  /* cherche, près de la case, une place où l’élément (petit bouton ou barre ouverte) ne couvre aucun bouton ni aucune case */
  function findSpot(compactOk) {
    const r = cur.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const search = above => { const w = bar.offsetWidth, h = bar.offsetHeight;   // above = false : aucune place qui monte sur l’énoncé (au-dessus de la case)
      /* places possibles : à droite, à gauche, dessous, dessus (plusieurs décalages), triées de la plus proche à la plus lointaine */
      const spots = [];
      spots.push([r.right + 8, r.top], [r.left - w - 8, r.top]);   // à droite ou à gauche, alignée sur le haut de la case (l’énoncé, au-dessus, reste lisible)
      for (const dy of [0, -h / 2 - 4, h / 2 + 4]) { spots.push([r.right + 8, r.top + r.height / 2 - h / 2 + dy]); spots.push([r.left - w - 8, r.top + r.height / 2 - h / 2 + dy]); }
      for (let k = 0; k <= 14; k++) for (const sg of [1, -1]) { const x = r.left + sg * k * 40; for (const y of [r.bottom + 4, r.top - h - 4, r.bottom + 4 + 44, r.top - h - 4 - 44]) spots.push([x, y]); }
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, dist = ([x, y]) => Math.hypot(x + w / 2 - cx, (y + h / 2 - cy) * 1.4) + (y < r.top - 2 ? 90 : 0);   // monter au-dessus de la case cacherait l’énoncé : pénalité
      spots.sort((a, b) => dist(a) - dist(b));
      const busy = [...document.querySelectorAll('button, input, select, textarea, a[href], [role="button"], label.ch, .ch')]
        .filter(el => el !== cur && !bar.contains(el) && el.offsetParent !== null)
        .map(el => el.getBoundingClientRect()).filter(b => b.width && b.height && b.bottom > -h && b.top < vh + h);
      const hits = ([x, y]) => busy.filter(b => b.left + 3 < x + w && b.right - 3 > x && b.top + 3 < y + h && b.bottom - 3 > y).length;   // 3 px de bord tolérés
      const ok = ([x, y]) => x >= 4 && x + w <= vw - 4 && y >= 4 && y + h <= vh - 4 && !(r.left < x + w && r.right > x && r.top < y + h && r.bottom > y);
      const own = qbox(cur), soft = [...document.querySelectorAll('li, p, h2, h3, h4, label, td, th, .it3, .aq, svg, img, .katex-display')]
        .filter(el => !el.contains(cur) && !own.contains(el) && !bar.contains(el) && el.offsetParent !== null)
        .map(el => el.getBoundingClientRect()).filter(b => b.width && b.height && b.bottom > -h && b.top < vh + h);
      const softHits = ([x, y]) => soft.filter(b => b.left + 3 < x + w && b.right - 3 > x && b.top + 3 < y + h && b.bottom - 3 > y).length;   // textes et figures des autres questions
      let best = null, bs = Infinity;
      for (const sp of spots) { if (!ok(sp) || hits(sp) || (!above && sp[1] < r.top - 2)) continue; const sc = dist(sp) + 140 * softHits(sp); if (sc < bs) { bs = sc; best = sp; } if (best === sp && sc === dist(sp)) break; }   // places triées par distance : une place libre qui ne gêne aucun texte est la meilleure
      return best; };
    /* ordre des essais : large sous l’énoncé, compacte sous l’énoncé, puis (en dernier recours) au-dessus de la case */
    let best = null;
    for (const [compact, above] of [[false, false], [true, false]]) {   // jamais au-dessus de la case : l’énoncé doit rester visible
      if (compact && !compactOk) continue;
      bar.classList.toggle('mb-compact', compact); best = search(above); if (best) break;
    }
    if (!best) { bar.classList.remove('mb-compact'); return null; }    // aucune place près de la case : la barre se range en bas de l’écran (voir place)
    return best;
  }

  /* place la barre */
  function place() {
    if (!cur || bar.hidden) return;
    bar.style.width = ''; bar.style.bottom = 'auto';
    if (MOB && open) {                                                 // téléphone, symboles ouverts : cadre en bas de l’écran, au-dessus du clavier
      const vv = window.visualViewport || { offsetTop: 0, offsetLeft: 0, height: window.innerHeight, width: document.documentElement.clientWidth };
      bar.style.position = 'fixed'; bar.style.left = vv.offsetLeft + 'px'; bar.style.width = vv.width + 'px';
      bar.style.top = Math.max(0, vv.offsetTop + vv.height - bar.offsetHeight) + 'px';
      return;
    }
    bar.style.position = 'absolute';                                   // petit bouton (ou barre ouverte sur ordinateur) : à côté de la case
    const r = cur.getBoundingClientRect(), inside = !open && r.width >= 150 && r.height >= 34;
    bar.classList.toggle('mb-in', inside); cur.style.paddingRight = inside ? '52px' : '';
    if (inside) { bar.style.left = (r.right - bar.offsetWidth - 4 + window.scrollX) + 'px'; bar.style.top = (r.top + (r.height - bar.offsetHeight) / 2 + window.scrollY) + 'px'; return; }   // dans la case, à droite
    const spot = findSpot(open);
    if (!spot) {                                                       // rangée en bas de l’écran, centrée, sous la case
      bar.style.position = 'fixed'; const w = bar.offsetWidth, h = bar.offsetHeight, vw = document.documentElement.clientWidth;
      bar.style.left = Math.max(8, (vw - w) / 2) + 'px'; bar.style.top = (window.innerHeight - h - 8) + 'px';
      const ir = cur.getBoundingClientRect(); if (ir.bottom > window.innerHeight - h - 12) window.scrollBy(0, ir.bottom - (window.innerHeight - h - 12));   // la case reste visible au-dessus
      return;
    }
    const [x, y] = spot;
    bar.style.left = (x + window.scrollX) + 'px'; bar.style.top = (y + window.scrollY) + 'px';
  }

  /* hauteur des bandeaux fixes du haut (en-tête, bandeau « Page N ») : la question doit apparaître sous eux */
  function topInset() {
    const vw = document.documentElement.clientWidth; let y = 0;
    for (let k = 0; k < 4; k++) {
      let found = 0;
      for (const x of [12, vw / 2, vw - 12]) for (const el of document.elementsFromPoint(x, y + 2)) {
        if (bar.contains(el)) continue;
        for (let a = el; a && a !== document.body; a = a.parentElement) { const ps = getComputedStyle(a).position; if (ps === 'fixed' || ps === 'sticky') { const r = a.getBoundingClientRect(); if (r.top <= y + 2 && r.bottom > y + 2) found = Math.max(found, r.bottom); break; } }
      }
      if (found <= y + 2) break; y = found;
    }
    return y;
  }
  /* téléphone, symboles ouverts : la question doit rester visible au-dessus du cadre ; sinon on la recopie dans le cadre */
  function keepQuestion() {
    qcopy.hidden = true; qcopy.innerHTML = '';
    if (!MOB || !open || !cur) return;
    const vv = () => window.visualViewport || { offsetTop: 0, height: window.innerHeight };
    const { box, lead } = qparts(cur);
    const top = () => Math.max(vv().offsetTop, topInset()) + 8, limit = () => vv().offsetTop + vv().height - bar.offsetHeight - 8;
    /* fait défiler pour que « el » soit en haut ; puis remonte juste ce qu’il faut pour que la case reste au-dessus du cadre */
    const fit = el => { window.scrollBy(0, el.getBoundingClientRect().top - top()); const ib = cur.getBoundingClientRect().bottom; if (ib > limit()) window.scrollBy(0, ib - limit()); return el.getBoundingClientRect().top >= top() - 2; };
    place();
    const seen = lead ? fit(lead) || fit(box) : fit(box);
    const leadSeen = !lead || lead.getBoundingClientRect().top >= top() - 2;
    /* (téléphone : la question est toujours recopiée en haut du cadre, qu’elle soit visible ou non au-dessus) */
    /* la question ne tient pas au-dessus du cadre : copie dans le cadre (sans les cases ni les boutons) */
    const copy = n => { const c = n.cloneNode(true); c.querySelectorAll('input, textarea, select, button, svg, img, .fbs, .hint1, .hint2, [aria-live]').forEach(z => z.remove()); c.querySelectorAll('[id]').forEach(z => z.removeAttribute('id')); return c; };
    qcopy.innerHTML = '<span class="mb-l">Question :</span>';
    if (lead) qcopy.appendChild(copy(lead));
    qcopy.appendChild(copy(box));
    qcopy.hidden = false;
    place();
    const ib = cur.getBoundingClientRect().bottom; if (ib > limit()) window.scrollBy(0, ib - limit());   // le cadre a grandi : la case reste visible
    place();
  }

  /* aperçu en direct et bouton « case suivante » */
  function refresh() {
    if (!cur) return;
    const v = cur.value || '', hole = v.includes('□');
    next.disabled = !hole; next.setAttribute('aria-disabled', String(!hole));
    const math = /[\/^²³√π□×*]|racine|sqrt|\bpi\b|[−-]\s*\d|\dx|\(/i.test(v);
    const m = (math || MOB) && v.trim() ? toMath(v) : null;
    const lab = MOB ? 'Ta réponse :' : 'Tu as écrit :';
    let html = '';
    if (m && window.katex) { try { html = `<span class="mb-l">${lab}</span>` + window.katex.renderToString(m.tex, { throwOnError: false, displayMode: false }); } catch (e) { html = ''; } }
    else if (m) html = `<span class="mb-l">${lab}</span><span class="mb-alt">${m.html}</span>`;   // sans KaTeX : aperçu dessiné en HTML
    /* téléphone : la réponse tapée est toujours recopiée dans le cadre, même un simple nombre ou une phrase (la case peut être cachée par le clavier) */
    if (MOB && !html) html = `<span class="mb-l">${lab}</span><span class="mb-ans">${v.trim() ? he(v) : '<i>(pas encore écrite)</i>'}</span>`;
    if (hole) html += '<span class="mb-w">Il reste une case □ à remplir : touche Tab ou bouton ⇥.</span>';
    prev.innerHTML = html; prev.hidden = !html;
    if (modeB) { modeB.textContent = abc ? '123 · revenir au clavier de maths' : 'ABC'; bar.classList.toggle('mb-abc', abc); }
    place();
    if (MOB && open) {                                                 // la case reste toujours au-dessus du cadre
      const vv = window.visualViewport || { offsetTop: 0, height: window.innerHeight }, lim = vv.offsetTop + vv.height - bar.offsetHeight - 8, ib = cur.getBoundingClientRect().bottom;
      if (ib > lim) { window.scrollBy(0, ib - lim); place(); }
    }
  }
  /* ouvre ou ferme les symboles */
  let abc = false;                                                     // téléphone : clavier du téléphone demandé avec la touche ABC
  /* mode de clavier de la case : « none » = seul le clavier de la barre s’affiche (téléphone, symboles ouverts) */
  function keyMode(el) {
    if (!MOB || !el) return;
    if (!el.dataset.mbIm) el.dataset.mbIm = el.getAttribute('inputmode') || '';
    const want = open && !abc ? 'none' : (abc ? 'text' : el.dataset.mbIm);
    if ((el.getAttribute('inputmode') || '') === want) return;
    if (want) el.setAttribute('inputmode', want); else el.removeAttribute('inputmode');
    if (document.activeElement === el) { switching = true; el.blur(); setTimeout(() => { el.focus({ preventScroll: true }); switching = false; place(); }, 30); }   // le téléphone change de clavier
  }
  function restoreMode(el) { if (el && el.dataset.mbIm != null) { if (el.dataset.mbIm) el.setAttribute('inputmode', el.dataset.mbIm); else el.removeAttribute('inputmode'); delete el.dataset.mbIm; } }
  function setOpen(o) {
    open = o; if (!o) abc = false; panel.hidden = !o; tog.hidden = o; bar.classList.toggle('mb-open', o); tog.setAttribute('aria-expanded', String(o));
    keyMode(cur);
    document.body.classList.toggle('kb-on', MOB && o);
    refresh(); keepQuestion();
  }
  function show(el) { if (cur && cur !== el) restoreMode(cur); cur = el; clearTimeout(hideT); keyMode(el); bar.hidden = false; panel.hidden = !open; tog.hidden = open; bar.classList.toggle('mb-open', open); document.body.classList.toggle('kb-on', MOB && open); refresh(); keepQuestion(); }
  function hide() { const was = cur; if (was) was.style.paddingRight = ''; hideT = setTimeout(() => { if (switching || isAns(document.activeElement) || bar.contains(document.activeElement)) return; restoreMode(was); abc = false; bar.hidden = true; document.body.classList.remove('kb-on'); cur = null; }, 160); }

  /* ===== 5. Insertion dans la case (avec cases □ comme dans MathNotes) ===== */
  /* sélectionne la prochaine case □ à partir de « from » (revient au début si besoin) */
  function selectHole(el, from) {
    const v = el.value; let k = v.indexOf('□', from); if (k < 0) k = v.indexOf('□');
    if (k < 0) return false; el.setSelectionRange(k, k + 1); return true;
  }
  /* insère « txt » à la place de la sélection, puis sélectionne la première case □ insérée (ou place le curseur à la fin) */
  function put(el, txt, a, z) {
    el.setRangeText(txt, a, z, 'end');
    const h = txt.indexOf('□');
    if (h >= 0) el.setSelectionRange(a + h, a + h + 1);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  /* l’« atome » juste avant le curseur : un nombre, une lettre, ou un groupe entre parenthèses (pour 3 → 3/□ ou 3^□) */
  function atomBefore(v, a) {
    if (a > 0 && v[a - 1] === ')') { let d = 0; for (let k = a - 1; k >= 0; k--) { if (v[k] === ')') d++; else if (v[k] === '(') { d--; if (!d) return a - k; } } return 0; }
    const m = /(\d+(?:[.,]\d+)?|[xπ□])$/.exec(v.slice(0, a)); return m ? m[0].length : 0;
  }
  function act(what) {
    const el = cur; if (!el) return;
    if (what === 'tog') { setOpen(!open); el.focus({ preventScroll: true }); return; }
    if (what === 'aide') { openHelp(); return; }
    if (what === 'mode') { abc = !abc; keyMode(el); refresh(); return; }   // ABC : clavier du téléphone ; 123 : retour au clavier de la barre
    el.focus({ preventScroll: true });
    const v = el.value, a = el.selectionStart == null ? v.length : el.selectionStart, z = el.selectionEnd == null ? a : el.selectionEnd, sel = v.slice(a, z);
    const hasSel = z > a && sel !== '□';
    if (what === 'suite') { selectHole(el, z); refresh(); return; }
    if (/^d\d$/.test(what)) return put(el, what[1], a, z);
    const SIMPLE = { plus: '+', moins: '−', fois: '×', div: '÷', egal: ' = ', pct: ' %', virg: ',', po: '(', pf: ')' };
    if (SIMPLE[what]) return put(el, SIMPLE[what], a, z);
    if (what === 'gauche' || what === 'droite') {                      // déplacer le curseur (une case □ est sautée d’un coup)
      let k = a === z ? (what === 'gauche' ? a - 1 : a + 1) : (what === 'gauche' ? a : z);
      k = Math.max(0, Math.min(v.length, k)); el.setSelectionRange(k, k); refresh(); return;
    }
    if (what === 'suppr') {                                            // effacer la sélection, ou le caractère avant le curseur
      if (z > a) { el.setRangeText('', a, z, 'end'); } else if (a > 0) { el.setRangeText('', a - 1, a, 'end'); }
      el.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    if (what === 'tout') { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (what === 'x') return put(el, 'x', a, z);
    if (what === 'pi') return put(el, 'π', a, z);
    if (what === 'carre') return put(el, '²', a, z);
    if (what === 'rac') return put(el, hasSel ? `√(${sel})` : '√(□)', a, z);
    if (what === 'frac') {                                             // fraction : numérateur = sélection, nombre juste avant, ou case ; dénominateur entre parenthèses (on peut y écrire une somme)
      if (hasSel) return put(el, `(${sel})/(□)`, a, z);
      const n = a === z ? atomBefore(v, a) : 0;
      return n ? put(el, '/(□)', a, z) : put(el, '(□)/(□)', a, z);
    }
    if (what === 'puis') {
      if (hasSel) return put(el, `(${sel})^□`, a, z);
      const n = a === z ? atomBefore(v, a) : 0;
      return n ? put(el, '^□', a, z) : put(el, '□^□', a, z);
    }
  }

  /* ===== 6. Événements ===== */
  document.addEventListener('focusin', e => { if (isAns(e.target)) show(e.target); });
  document.addEventListener('focusout', e => { if (isAns(e.target)) hide(); });
  document.addEventListener('input', e => { if (e.target === cur) refresh(); });
  document.addEventListener('keydown', e => {                          // Tab : case □ suivante (seulement s’il en reste)
    if (e.target !== cur || e.key !== 'Tab' || e.shiftKey || !cur.value.includes('□')) return;
    e.preventDefault(); selectHole(cur, cur.selectionEnd || 0); refresh();
  });
  window.addEventListener('hashchange', () => { open = false; });   // chaque nouvelle page repart avec les symboles fermés
  window.addEventListener('resize', place);
  let raf = 0; const placeSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
  window.addEventListener('scroll', placeSoon, true);
  if (window.visualViewport) { visualViewport.addEventListener('resize', place); visualViewport.addEventListener('scroll', place); }
  /* pointerdown + preventDefault : le bouton ne vole pas le focus, le clavier du téléphone reste ouvert */
  bar.addEventListener('pointerdown', e => { const b = e.target.closest('[data-mb]'); if (!b) return; e.preventDefault(); act(b.dataset.mb); });
  /* clic au clavier (Entrée ou Espace sur un bouton de la barre) */
  bar.addEventListener('click', e => { const b = e.target.closest('[data-mb]'); if (!b || e.detail !== 0) return; act(b.dataset.mb); });

  /* ===== 7. Aide « Comment écrire ma réponse ? » (bouton ? de la barre, ou bouton ✍️ de l’en-tête s’il existe) ===== */
  const LIG = [
    ['Un nombre décimal', '2,5 ou 2.5', 'La virgule et le point sont acceptés.'],
    ['Un nombre négatif', '−12 ou -12', 'Bouton − de la barre, ou touche « - » du clavier.'],
    ['Une fraction', '3/4 ou (2x+1)/(x−3)', 'Bouton □/□ : deux cases à remplir, le dénominateur peut être une somme. Ou tape la barre /.'],
    ['Un carré, une puissance', '5² ou 2^3', 'Bouton x² ou xⁿ. Au clavier : le signe ^ (touche ^ puis espace).'],
    ['Une racine carrée', '√(2) ou racine(2)', 'Bouton √ : une case s’ouvre entre parenthèses.'],
    ['Une multiplication', '3×4 ou 3*4 ou 3x4', 'Bouton ×, l’étoile * ou la lettre x.'],
    ['Le nombre π', 'π ou pi', ''],
    ['Un résultat avec une unité', '45 € ou 45 euros', 'L’unité est facultative ; si tu l’écris, elle doit être juste.'],
    ['Une phrase', 'La réponse est 12 km', 'L’appli repère le nombre qui répond à la question.'],
    ['Une expression avec x', '2x+4 ou 2(x+2)', 'Toutes les écritures égales sont acceptées.']
  ];
  function openHelp() {
    if (document.querySelector('.mb-fond')) return;
    const back = document.activeElement;
    const w = document.createElement('div'); w.className = 'mb-fond'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'mb-aide-t');
    w.innerHTML = `<div class="mb-carte"><div class="mb-chead"><h2 id="mb-aide-t">✍️ Comment écrire ma réponse ?</h2><button type="button" class="mb-x" data-mb-fermer aria-label="Fermer">✕</button></div><p>Tu peux écrire ta réponse de plusieurs façons : <b>toute écriture juste est acceptée</b>. Quand tu écris dans une case, touche le petit bouton <b>＋ Symboles</b> : un clavier de maths s’ouvre (chiffres sur téléphone, <b>+ − × ÷</b>, fraction, carré, puissance, racine, parenthèses, <i>x</i>, π, =, %). <b>← →</b> déplacent le curseur, <b>⌫</b> efface un caractère, <b>C</b> efface tout, <b>ABC</b> fait revenir le clavier du téléphone. Les cases □ se remplissent l’une après l’autre (touche <b>Tab</b> ou bouton <b>⇥</b>). L’aperçu « Ta réponse » montre comment l’appli lit ce que tu as écrit.</p><table class="mb-t"><thead><tr><th>Pour écrire…</th><th>Tape par exemple</th><th>Comment</th></tr></thead><tbody>${LIG.map(l => `<tr><th>${l[0]}</th><td><code>${l[1]}</code></td><td>${l[2]}</td></tr>`).join('')}</tbody></table><p style="font-size:13px">Quand un résultat est trop long à écrire, la question est posée en QCM : tu cliques sur la bonne réponse. Une réponse qui contient encore une case □ n’est jamais validée.</p><p><button type="button" class="mb-ok" data-mb-fermer>Fermer</button></p></div>`;
    document.body.appendChild(w);
    const ok = w.querySelector('.mb-x'), ok2 = w.querySelector('.mb-ok'); ok.focus({ preventScroll: true });
    const close = () => { w.remove(); document.removeEventListener('keydown', kd, true); if (back && back.focus) back.focus({ preventScroll: true }); };
    const kd = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === ok ? ok2 : ok).focus({ preventScroll: true }); } };
    document.addEventListener('keydown', kd, true);
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-mb-fermer]')) close(); });
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-aide-saisie]')) openHelp(); });
  root.MCVMB.openHelp = openHelp;
})(typeof module !== 'undefined' ? module.exports : window);
