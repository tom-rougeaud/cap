"""Contrôle : les nombres affichés par l’appli (mode « manuel », par défaut) sont ceux du PDF du manuel, page par page.
   Pour chaque page : numéros d’exercices, nombres du départ, des supports, des calculs, des automatismes. Auteur : Tom Rougeaud · IA Claude Sonnet 5.5.
   Usage : python3 test-manuel.py /chemin/index.html /chemin/manuel.pdf   (CAP : ../index.html et ../pdf/maths-cap.pdf)"""
import asyncio, re, subprocess, sys
from playwright.async_api import async_playwright
URL = 'file://' + sys.argv[1]; PDF = sys.argv[2]
def pdf(p): return subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', PDF, '-'], capture_output=True, text=True).stdout
norm = lambda t: re.sub(r'[\s  ]+', ' ', t.replace('−', '-').replace(' ', ' '))
nums = lambda t: re.findall(r'\d+(?:[,.]\d+)?', re.sub(r'(?<=\d)[\s  ](?=\d{3}\b)', '', norm(t)))
bad = []; n_ok = 0
async def main():
    global n_ok
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': __import__('os').environ['CHROME_BIN'], 'args': ['--no-sandbox']} if __import__('os').environ.get('CHROME_BIN') else {}));  pg = await (await b.new_context(viewport={'width': 1280, 'height': 900})).new_page()
        await pg.goto(URL + '#/'); d = await pg.evaluate("JSON.parse(document.getElementById('mcv-data').textContent)")
        for c in d['chapitres']:
            for p, items in sorted(d['pages']['ch'][c['id']]['pages'].items(), key=lambda x: int(x[0])):
                if any(it[0] in ('ev', 'evx') for it in items): continue
                await pg.goto(f"{URL}#/{c['id']}/p{p}"); await pg.wait_for_timeout(120)
                ref = nums(pdf(int(p)))
                from collections import Counter
                have = Counter(ref)
                # blocs dont les nombres doivent se retrouver dans la page imprimée
                for sel in ['#dep-doc', '.dep-q', '.ex2.tr .sup', '.ex2.tr .its3', '.mech3 .mq3', '.aq p']:
                    for t in await pg.evaluate("(s) => [...document.querySelectorAll('.pgbody ' + s)].map(e => e.innerText)", sel):
                        for x in nums(t):
                            if x not in have: bad.append(f"{c['id']} p.{p} {sel} : nombre {x} absent du manuel")
                            else: n_ok += 1
        await b.close()
asyncio.run(main())
print('nombres retrouvés dans le manuel :', n_ok); print('\n'.join(bad[:40])); print('ÉCARTS :', len(bad)); sys.exit(1 if bad else 0)
