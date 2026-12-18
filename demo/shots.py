#!/usr/bin/env python3
"""Capture demo screenshots by driving a full TeachBack session in Chromium.
Session: misconception -> Nova pushback -> correction -> gap question ->
answer -> mastery map -> quiz. Serves the project dir on 127.0.0.1:8138.
Needs: pip install playwright (and a Chromium build)."""
import threading, http.server, functools
from playwright.sync_api import sync_playwright
import os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out=root+"/demo/shots"
handler=functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8138),handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
ANSWERS={
 'main product':'Glucose','oxygen released':'Water molecules','pigment captures':'Chlorophyll',
 'two things does a plant take in':'Water and carbon dioxide','where does photosynthesis happen':'In chloroplasts',
 'energy stored in glucose':'Sunlight'}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1280,'height':860})
    errors=[]; pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto('http://127.0.0.1:8138/index.html')
    pg.wait_for_function("document.getElementById('aiBadge').textContent.includes('AI ready')",timeout=120000)
    pg.wait_for_timeout(600); pg.screenshot(path=out+'/01-home.png')
    pg.click("[data-topic='photosynthesis']"); pg.wait_for_timeout(500)
    pg.screenshot(path=out+'/02-topic.png')
    # misconception first: Nova pushes back
    pg.fill('#teachInput','Plants get their food from the soil through their roots. Chlorophyll in the leaves captures sunlight.')
    pg.click('[data-action="send"]'); pg.wait_for_timeout(5000)
    pg.screenshot(path=out+'/03-first-answer.png')
    print('chat after misconception:', pg.inner_text('#chat')[-300:])
    # correction + full explanation
    pg.fill('#teachInput','Actually, plants do not get food from the soil. They take in water through roots and carbon dioxide from the air, and make glucose, a sugar that stores energy. Oxygen is released as a byproduct.')
    pg.click('[data-action="send"]'); pg.wait_for_timeout(5000)
    pg.screenshot(path=out+'/04-second-answer.png')
    print('pills:', pg.eval_on_selector_all('.pill','els=>els.map(e=>e.textContent)'))
    print('chat:', pg.inner_text('#chat')[-300:])
    # answer remaining gap if asked
    pg.fill('#teachInput','It happens in chloroplasts inside leaf cells, where light energy is converted into chemical energy stored in glucose.')
    pg.click('[data-action="send"]'); pg.wait_for_timeout(5000)
    print('pills2:', pg.eval_on_selector_all('.pill','els=>els.map(e=>e.textContent)'))
    pg.screenshot(path=out+'/04b-third-answer.png')
    pg.click('[data-action="map"]'); pg.wait_for_timeout(600); pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(300)
    print('score:', pg.inner_text('.score-num'))
    pg.screenshot(path=out+'/05-map.png')
    pg.click('[data-action="quiz"]'); pg.wait_for_timeout(500)
    for i in range(3):
        q=pg.inner_text('.card h2 + p')
        print('quiz q:',q)
        target=None
        for k,v in ANSWERS.items():
            if k in q: target=v
        choices=pg.eval_on_selector_all('#choices .choice','els=>els.map(e=>e.textContent)')
        idx=choices.index(target) if target in choices else 0
        pg.click(f'#choices .choice >> nth={idx}'); pg.wait_for_timeout(400)
        pg.screenshot(path=f'{out}/06-quiz-{i+1}.png')
        pg.click('[data-action="nextq"]'); pg.wait_for_timeout(400)
    pg.screenshot(path=out+'/07-quiz-done.png')
    print('quiz heading:', pg.inner_text('h1'), 'errors:', errors)
    b.close()
