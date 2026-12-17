#!/usr/bin/env python3
"""Test de la mini-barre d’écriture (shared/mathbar.js) dans une appli construite, sur ordinateur et sur téléphone.
Usage : python3 test-mathbar.py /chemin/absolu/vers/index.html
Auteur : Tom Rougeaud · réalisé avec l’aide de Claude Opus 5.5 (Anthropic)."""
import asyncio, os, sys
from playwright.async_api import async_playwright

URL = 'file://' + sys.argv[1]
errs = []
def bad(m): errs.append(m); print('✗', m)

async def first_input(page):
    """ouvre la première page du manuel qui contient une case réponse, et renvoie le sélecteur de cette case"""
    for n in range(1, 60):
        await page.goto(f'{URL}#/c1/p{n}'); await page.wait_for_timeout(60)
        el = await page.query_selector('input.inp:visible')
        if el: return el
    return None

async def run(p, label, mobile):
    # téléphone : 390 × 780 (le clavier de la barre remplace celui du téléphone)
    kw = {'viewport': {'width': 390, 'height': 780}, 'is_mobile': True, 'has_touch': True} if mobile else {'viewport': {'width': 1280, 'height': 820}}
    exe = {'executable_path': os.environ['CHROME_BIN'], 'args': ['--no-sandbox']} if os.environ.get('CHROME_BIN') else {}
    b = await p.chromium.launch(**exe); ctx = await b.new_context(**kw); page = await ctx.new_page()
    page.on('console', lambda m: bad(f'{label} console : {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: bad(f'{label} erreur : {e}'))
    inp = await first_input(page)
    if not inp: bad(f'{label} : aucune case réponse trouvée'); await b.close(); return
    await inp.click(); await page.wait_for_timeout(250)
    if await page.evaluate("document.getElementById('mbar').hidden"): bad(f'{label} : la barre n’apparaît pas')
    # au départ : seulement le petit bouton « ＋ Symboles », les symboles sont fermés
    if not await page.is_visible('#mbar .mb-tog') or await page.is_visible('#mbar .mb-panel'): bad(f'{label} : les symboles devraient être fermés au départ')
    tb, ib0 = await (await page.query_selector('#mbar .mb-tog')).bounding_box(), await inp.bounding_box()
    if tb['width'] > 170 or tb['height'] > 50: bad(f'{label} : le bouton ＋ est trop grand ({tb})')
    inside = await page.evaluate("document.getElementById('mbar').classList.contains('mb-in')")
    if inside:   # bouton logé dans la case : le texte tapé ne doit pas passer dessous
        if await page.evaluate("parseFloat(document.activeElement.style.paddingRight) || 0") < 40: bad(f'{label} : bouton ＋ dans la case sans marge pour le texte')
    elif tb['x'] < ib0['x'] + ib0['width'] and tb['x'] + tb['width'] > ib0['x'] and tb['y'] < ib0['y'] + ib0['height'] and tb['y'] + tb['height'] > ib0['y']: bad(f'{label} : le bouton ＋ cache la case')
    await page.dispatch_event('#mbar [data-mb="tog"]', 'pointerdown'); await page.wait_for_timeout(250)
    if not await page.is_visible('#mbar .mb-panel'): bad(f'{label} : le bouton ＋ n’ouvre pas les symboles')
    if mobile:   # la question reste lisible : en vrai au-dessus du cadre, ou recopiée dans le cadre
        vis = await page.evaluate("""(() => { const el = document.activeElement, b = document.getElementById('mbar').getBoundingClientRect(), i = el.getBoundingClientRect();
          let q = el.parentElement; while (q && (q.innerText || '').replace(/\\s+/g, ' ').trim().length < 12) q = q.parentElement;
          const r = q.getBoundingClientRect(), copy = !document.querySelector('#mbar .mb-q').hidden;
          const hd = Math.max(0, ...[...document.querySelectorAll('header, .pgbar, .top, [class*=bandeau]')].filter(e => ['fixed', 'sticky'].includes(getComputedStyle(e).position)).map(e => e.getBoundingClientRect().bottom));
          return { inputOk: i.bottom <= b.top + 1 && i.top >= hd - 1, questionOk: r.top >= hd - 1 || copy }; })()""")
        if not vis['inputOk']: bad(f'{label} : la case est cachée par le cadre des symboles')
        if not vis['questionOk']: bad(f'{label} : la question n’est plus visible')
    box, ib = await (await page.query_selector('#mbar')).bounding_box(), await inp.bounding_box()
    vw = 390 if mobile else 1280
    box = await (await page.query_selector('#mbar')).bounding_box()
    if box['x'] < 0 or box['x'] + box['width'] > vw + 1: bad(f'{label} : la barre dépasse de l’écran ({box})')
    ib = await inp.bounding_box()
    if not mobile and box['y'] < ib['y'] + ib['height'] - 1 and box['y'] + box['height'] > ib['y'] and box['x'] < ib['x'] + ib['width'] and box['x'] + box['width'] > ib['x']: bad(f'{label} : la barre cache la case')
    if not mobile:   # la barre ne couvre aucun bouton ni aucune autre case
        cover = await page.evaluate("""(() => { const b = document.getElementById('mbar').getBoundingClientRect(), a = document.activeElement;
          return [...document.querySelectorAll('button, input, select, a[href]')].filter(e => e !== a && !e.closest('#mbar') && e.offsetParent !== null).map(e => e.getBoundingClientRect())
            .filter(r => r.width && r.left + 3 < b.right && r.right - 3 > b.left && r.top + 3 < b.bottom && r.bottom - 3 > b.top).length; })()""")
        if cover: bad(f'{label} : la barre couvre {cover} bouton(s) ou case(s)')
        if box['y'] + box['height'] <= ib['y'] + 2: bad(f'{label} : la barre ouverte est au-dessus de la case (elle cache l’énoncé)')
    small = await page.evaluate("[...document.querySelectorAll('#mbar .mb-b')].filter(b => !b.hidden && (b.getBoundingClientRect().width < 43.5 || b.getBoundingClientRect().height < 43.5 || b.scrollWidth > b.clientWidth + 1)).map(b => b.dataset.mb)")
    if small: bad(f'{label} : boutons trop petits ou texte coupé : {small}')
    mm = await page.evaluate("document.getElementById('mbar').classList.contains('mb-mob')")
    if bool(mm) != bool(mobile): bad(f'{label} : mauvais mode (téléphone / ordinateur) : {mm!r}')
    tap = lambda k: page.dispatch_event(f'#mbar [data-mb="{k}"]', 'pointerdown')
    val = lambda: inp.input_value()
    # téléphone : le clavier du téléphone laisse la place au clavier de la barre (inputmode none) ; ABC le fait revenir
    if mobile:
        if await page.evaluate("document.activeElement.getAttribute('inputmode')") != 'none': bad(f'{label} : le clavier du téléphone reste affiché avec les symboles')
        await tap('mode'); await page.wait_for_timeout(120)
        if await page.evaluate("document.activeElement.getAttribute('inputmode')") != 'text': bad(f'{label} : ABC ne rend pas le clavier du téléphone')
        if await page.is_visible('#mbar [data-mb="d7"]'): bad(f'{label} : en mode ABC, le clavier de maths reste affiché')
        await tap('mode'); await page.wait_for_timeout(120)
    # chiffres et opérations au clavier de la barre (téléphone) ou au clavier de l’ordinateur
    async def keys(seq):
        for k in seq:
            if k.isdigit() and not mobile: await page.keyboard.type(k)
            else: await tap(k if not k.isdigit() else 'd' + k)
    await inp.fill(''); await keys(['1', '2', 'plus', '3', 'moins', '4', 'fois', '2', 'div', '5'])
    if await val() != '12+3−4×2÷5': bad(f'{label} opérations : {await val()!r}')
    # effacer et déplacer le curseur : ⌫, ←, →, C
    await tap('suppr')
    if await val() != '12+3−4×2÷': bad(f'{label} ⌫ : {await val()!r}')
    await tap('gauche'); await tap('gauche'); await keys(['7'])
    if await val() != '12+3−4×72÷': bad(f'{label} ← puis 7 : {await val()!r}')
    await tap('droite'); await keys(['9'])
    if await val() != '12+3−4×729÷': bad(f'{label} → puis 9 : {await val()!r}')
    await tap('tout')
    if await val() != '': bad(f'{label} C : {await val()!r}')
    # fraction simple : 3 puis □/□ → 3/(□) → 4 ; fraction complexe : (□)/(□) → (2x+1)/(x−3) avec ⇥ ou Tab
    await keys(['3']); await tap('frac'); await keys(['4'])
    if await val() != '3/(4)': bad(f'{label} fraction simple : {await val()!r}')
    if not await page.query_selector('#mbar .mb-prev .katex, #mbar .mb-prev .mb-alt .mb-fq'): bad(f'{label} : pas d’aperçu de la fraction')
    await tap('tout'); await tap('frac'); await keys(['2', 'x', 'plus', '1'])
    if await val() != '(2x+1)/(□)': bad(f'{label} fraction (numérateur) : {await val()!r}')
    if not await page.is_visible('#mbar .mb-w'): bad(f'{label} : pas d’avertissement « case □ à remplir »')
    if mobile: await tap('suite')
    else: await page.keyboard.press('Tab')
    await keys(['x', 'moins', '3'])
    if await val() != '(2x+1)/(x−3)': bad(f'{label} fraction complexe : {await val()!r}')
    # puissance après un nombre : 3 → 3^□ → 3^2 ; racine : √(□) → √(9) ; moins et carré ; parenthèses
    await tap('tout'); await keys(['3']); await tap('puis'); await keys(['2'])
    if await val() != '3^2': bad(f'{label} puissance : {await val()!r}')
    await tap('tout'); await tap('rac'); await keys(['9'])
    if await val() != '√(9)': bad(f'{label} racine : {await val()!r}')
    await tap('tout'); await tap('moins'); await keys(['5']); await tap('carre')
    if await val() != '−5²': bad(f'{label} moins et carré : {await val()!r}')
    await tap('tout'); await keys(['po', 'moins', '3', 'pf', 'carre'])
    if await val() != '(−3)²': bad(f'{label} parenthèses : {await val()!r}')
    # téléphone : la réponse tapée (même un simple nombre) est recopiée dans le cadre, et la question aussi
    if mobile:
        await inp.fill(''); await page.keyboard.type('12')
        t = await page.inner_text('#mbar .mb-prev')
        if '12' not in t: bad(f'{label} : la réponse tapée n’apparaît pas dans le cadre ({t!r})')
        if not await page.is_visible('#mbar .mb-q'): bad(f'{label} : la question n’est pas recopiée dans le cadre')
    # aide : la croix ✕ est visible tout de suite (sans faire défiler) et ferme la fenêtre
    await tap('aide'); await page.wait_for_timeout(150)
    xb = await page.query_selector('.mb-fond .mb-x')
    if not xb: bad(f'{label} : pas de croix dans l’aide')
    else:
        bb = await xb.bounding_box(); vh = 780 if mobile else 820
        if bb['y'] < 0 or bb['y'] + bb['height'] > vh: bad(f'{label} : la croix de l’aide n’est pas visible sans défiler')
        await xb.click(); await page.wait_for_timeout(120)
        if await page.query_selector('.mb-fond'): bad(f'{label} : la croix ne ferme pas l’aide')
    await inp.focus(); await page.wait_for_timeout(150)
    # aide : s’ouvre, se ferme avec Échap
    await tap('aide'); await page.wait_for_timeout(120)
    if not await page.is_visible('.mb-fond'): bad(f'{label} : l’aide ne s’ouvre pas')
    await page.keyboard.press('Escape'); await page.wait_for_timeout(120)
    if await page.query_selector('.mb-fond'): bad(f'{label} : l’aide ne se ferme pas')
    # ✕ referme les symboles : seul le bouton ＋ reste
    await page.dispatch_event('#mbar .mb-close', 'pointerdown'); await page.wait_for_timeout(150)
    if await page.is_visible('#mbar .mb-panel') or not await page.is_visible('#mbar .mb-tog'): bad(f'{label} : ✕ ne referme pas les symboles')
    # quitter la case : la barre disparaît
    await inp.fill(''); await page.evaluate("document.activeElement && document.activeElement.blur()"); await page.wait_for_timeout(300)
    if not await page.evaluate("document.getElementById('mbar').hidden"): bad(f'{label} : la barre reste affichée hors de la case')
    await b.close()

async def main():
    async with async_playwright() as p:
        await run(p, 'ordinateur', False)
        await run(p, 'téléphone', True)
    print('mini-barre :', 'OK' if not errs else f'{len(errs)} problème(s)')
    sys.exit(1 if errs else 0)
asyncio.run(main())
