#!/usr/bin/env python3
"""Drive a full TeachBack session in headless Chromium and capture screenshots.
Serves the project dir (with vendored model) on 127.0.0.1:8130.
Also prints the AI badge state and mastery-map score as a smoke test.
"""
import sys, time, subprocess, json
sys.path.insert(0, '/home/hatch/workspace/goals/goal/relate-phishgraph/.venv/lib/python3.12/site-packages')
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path('/home/hatch/workspace/goals/goal/ryze-teachback')
OUT = ROOT / 'demo' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)

srv = subprocess.Popen(['python3', '-m', 'http.server', '8130', '--directory', str(ROOT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1280, 'height': 860})
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)[:200]))
        pg.on('console', lambda m: errors.append('CONSOLE ' + m.type + ': ' + m.text[:200]) if m.type == 'error' else None)
        pg.goto('http://127.0.0.1:8130/index.html')
        # wait for the on-device model to load (vendored, local)
        try:
            pg.wait_for_function("document.getElementById('aiBadge').textContent.includes('AI ready')", timeout=120000)
            print('AI badge:', pg.inner_text('#aiBadge'))
        except Exception:
            print('AI badge after wait:', pg.inner_text('#aiBadge'))
        pg.wait_for_timeout(800)
        pg.screenshot(path=str(OUT / '01-home.png'))
        print('shot: 01-home')

        # pick Photosynthesis
        pg.click('text=Photosynthesis')
        pg.wait_for_timeout(600)
        pg.screenshot(path=str(OUT / '02-topic.png'))
        print('shot: 02-topic')

        # first explanation (covers light/glucose/inputs/oxygen, misses where/energy)
        pg.fill('#teachInput', 'Photosynthesis is how plants make food. Chlorophyll, the green pigment in leaves, captures sunlight. The plant takes in water through its roots and carbon dioxide from the air. It makes glucose, a sugar, which stores energy. Oxygen is released as a byproduct.')
        pg.click('[data-action="send"]')
        pg.wait_for_timeout(6000)  # embedding analysis
        pg.screenshot(path=str(OUT / '03-first-answer.png'))
        print('shot: 03-first-answer')
        pills = pg.eval_on_selector_all('.pill', 'els => els.map(e => e.textContent)')
        print('concept pills after 1st answer:', pills)

        # answer Nova's question: explain chloroplasts + energy conversion
        pg.fill('#teachInput', 'It all happens inside chloroplasts, tiny structures in the leaf cells. Light energy is converted into chemical energy and stored in the glucose.')
        pg.click('[data-action="send"]')
        pg.wait_for_timeout(6000)
        pg.screenshot(path=str(OUT / '04-second-answer.png'))
        print('shot: 04-second-answer')
        pills = pg.eval_on_selector_all('.pill', 'els => els.map(e => e.textContent)')
        print('concept pills after 2nd answer:', pills)

        # mastery map
        pg.click('[data-action="map"]')
        pg.wait_for_timeout(800)
        score = pg.inner_text('.score-num')
        print('teach-back score:', score)
        pg.screenshot(path=str(OUT / '05-map.png'))
        print('shot: 05-map')

        # quiz: answer correctly (photosynthesis quiz answers are choices 1, 2, 2)
        pg.click('[data-action="quiz"]')
        pg.wait_for_timeout(600)
        for i, correct in enumerate([1, 2, 2]):
            pg.click(f'#choices .choice >> nth={correct}')
            pg.wait_for_timeout(400)
            pg.screenshot(path=str(OUT / f'06-quiz-{i+1}.png'))
            print(f'shot: 06-quiz-{i+1}')
            pg.click('[data-action="nextq"]')
            pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / '07-quiz-done.png'))
        print('shot: 07-quiz-done')
        print('quiz result heading:', pg.inner_text('h1'))
        print('page errors:', errors if errors else 'none')
        b.close()
finally:
    srv.terminate()
print('done')
