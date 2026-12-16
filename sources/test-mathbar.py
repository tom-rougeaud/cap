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
    kw = {'viewport': {'width': 390, 'height': 780}, 'is_mobile': True, 'has_touch': True} if mobile else {'viewport': {'width': 1280, 'height': 820}}
    exe = {'executable_path': os.environ['CHROME_BIN'], 'args': ['--no-sandbox']} if os.environ.get('CHROME_BIN') else {}
    b = await p.chromium.launch(**exe); ctx = await b.new_context(**kw); page = await ctx.new_page()
    page.on('console', lambda m: bad(f'{label} console : {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: bad(f'{label} erreur : {e}'))
    inp = await first_input(page)
    if not inp: bad(f'{label} : aucune case réponse trouvée'); await b.close(); return
    await inp.click(); await page.wait_for_timeout(250)
    if await page.evaluate("document.getElementById('mbar').hidden"): bad(f'{label} : la barre n’apparaît pas')
    box, ib = await (await page.query_selector('#mbar')).bounding_box(), await inp.bounding_box()
    vw = 390 if mobile else 1280
    if box['x'] < 0 or box['x'] + box['width'] > vw + 1: bad(f'{label} : la barre dépasse de l’écran ({box})')
    if not mobile and box['y'] < ib['y'] + ib['height'] - 1 and box['y'] + box['height'] > ib['y'] and box['x'] < ib['x'] + ib['width'] and box['x'] + box['width'] > ib['x']: bad(f'{label} : la barre cache la case')
    if not mobile:   # la barre ne couvre aucun bouton ni aucune autre case
        cover = await page.evaluate("""(() => { const b = document.getElementById('mbar').getBoundingClientRect(), a = document.activeElement;
          return [...document.querySelectorAll('button, input, select, a[href]')].filter(e => e !== a && !e.closest('#mbar') && e.offsetParent !== null).map(e => e.getBoundingClientRect())
            .filter(r => r.width && r.left + 3 < b.right && r.right - 3 > b.left && r.top + 3 < b.bottom && r.bottom - 3 > b.top).length; })()""")
        if cover: bad(f'{label} : la barre couvre {cover} bouton(s) ou case(s)')
    small = await page.evaluate("[...document.querySelectorAll('#mbar .mb-b')].filter(b => !b.hidden && (b.getBoundingClientRect().width < 43.5 || b.getBoundingClientRect().height < 43.5 || b.scrollWidth > b.clientWidth + 1)).map(b => b.dataset.mb)")
    if small: bad(f'{label} : boutons trop petits ou texte coupé : {small}')
    if await page.evaluate("document.getElementById('mbar').classList.contains('mb-mob')") != mobile: bad(f'{label} : mauvais mode (téléphone / ordinateur)')
    tap = lambda k: page.dispatch_event(f'#mbar [data-mb="{k}"]', 'pointerdown')
    val = lambda: inp.input_value()
    # fraction : □/□ → 3/□ → Tab → 3/4, avec aperçu KaTeX
    await inp.fill(''); await tap('frac'); await page.keyboard.type('3')
    if await val() != '3/□': bad(f'{label} fraction (étape 1) : {await val()!r}')
    if not await page.is_visible('#mbar .mb-w'): bad(f'{label} : pas d’avertissement « case □ à remplir »')
    if mobile: await tap('suite')
    else: await page.keyboard.press('Tab')
    await page.keyboard.type('4')
    if await val() != '3/4': bad(f'{label} fraction : {await val()!r}')
    if not await page.query_selector('#mbar .mb-prev .katex, #mbar .mb-prev .mb-alt .mb-fq'): bad(f'{label} : pas d’aperçu de la fraction')
    # puissance après un nombre : 3 → 3^□ → 3^2 ; racine : √(□) → √(9) ; moins ; carré
    await inp.fill(''); await page.keyboard.type('3'); await tap('puis'); await page.keyboard.type('2')
    if await val() != '3^2': bad(f'{label} puissance : {await val()!r}')
    await inp.fill(''); await tap('rac'); await page.keyboard.type('9')
    if await val() != '√(9)': bad(f'{label} racine : {await val()!r}')
    await inp.fill(''); await tap('moins'); await page.keyboard.type('5'); await tap('carre')
    if await val() != '−5²': bad(f'{label} moins et carré : {await val()!r}')
    await inp.fill('12'); await page.keyboard.press('End'); await page.keyboard.press('Shift+Home'); await tap('par')
    if await val() != '(12)': bad(f'{label} parenthèses autour d’une sélection : {await val()!r}')
    # aide : s’ouvre, se ferme avec Échap
    await tap('aide'); await page.wait_for_timeout(120)
    if not await page.is_visible('.mb-fond'): bad(f'{label} : l’aide ne s’ouvre pas')
    await page.keyboard.press('Escape'); await page.wait_for_timeout(120)
    if await page.query_selector('.mb-fond'): bad(f'{label} : l’aide ne se ferme pas')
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
