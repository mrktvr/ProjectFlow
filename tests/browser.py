"""Local regression and capture for ProjectFlow v0.2.0.

Start the built app with npm run preview -- --strictPort, then run this
script in a second terminal with Python 3, Playwright and Chromium installed.
Set CHROMIUM_PATH for a standalone Chromium binary, QA_OUT for a new output
folder. All sample writes use a temporary browser context. No accounts,
existing profiles or saved browser data are needed.
"""
import hashlib
import json
import os
import platform
import re
import sys
import traceback
from importlib.metadata import version
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = 'http://127.0.0.1:4173'
OUT = Path(os.getenv('QA_OUT', 'pfproof'))
OUT.mkdir(parents=True, exist_ok=True)
ROUTES = {'/': ('Dashboard', '.hero', 'Dashboard'),
          '/projects': ('Projects', '.project-card', 'Projects'),
          '/tasks': ('Task board', '.task-card', 'Board')}
LOG = dict(origin=BASE, platform=platform.system(), playwright=version('playwright'),
           captures=[], checks=[], failures=[], console=[], assets=[])
PROJECT = 'Weekend field trip'
EDITED = 'Weekend field trip plan'
TASK = 'Book a campsite'
REVISED = 'Confirm campsite booking'
STORAGE_KEY = 'projectflow.workspace.v1'


def check(test, ok, **observations):
    record = dict(test=test, passed=bool(ok), **observations)
    LOG['checks'].append(record)
    if not ok:
        LOG['failures'].append(record)
        print('FAIL', record, flush=True)


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def field(scope, label, role='textbox'):
    return scope.get_by_role(role, name=re.compile(r'^'+re.escape(label)+r'\b', re.I))


def combo(scope, label):
    return field(scope, label, 'combobox')


def loaded(page, route):
    heading, selector, _ = ROUTES[route]
    expect(page.locator('h1')).to_have_text(heading)
    page.locator(selector).first.wait_for()
    expect(page).to_have_url(BASE + route)


def visit(page, route):
    page.goto(BASE + route)
    loaded(page, route)


def capture(page, name):
    page.mouse.move(1, 1)
    # Wait for the self-hosted fonts and art before the unmodified viewport shot.
    page.evaluate("""async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, el => el.decode()));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }""")
    page.wait_for_load_state('networkidle')
    state = page.evaluate("""() => ({
      width: innerWidth, height: innerHeight, dpr: devicePixelRatio, y: scrollY,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      title: document.querySelector('h1')?.innerText,
      current: [...document.querySelectorAll('[aria-current="page"]')].filter(
        el => el.getClientRects().length).map(el => el.innerText.trim()),
      projectCards: document.querySelectorAll('.project-card').length,
      taskCards: document.querySelectorAll('.task-card').length,
      progress: document.querySelector('.hero')?.innerText,
      alert: document.querySelector('[role="alert"]')?.innerText
    })""")
    data = page.screenshot(path=OUT/(name+'.png'), animations='disabled', caret='hide')
    LOG['captures'].append(dict(file=name+'.png', route=page.url, **state,
                                sha256=hashlib.sha256(data).hexdigest()))
    check(name+' horizontal overflow', state['scrollWidth'] <= state['width'],
          width=state['width'], scrollWidth=state['scrollWidth'])
    print(name, flush=True)
    return state


def baseline(page, route, suffix):
    visit(page, route)
    title, _, filename = ROUTES[route]
    name = filename+suffix
    state = capture(page, name)
    current = ' '.join(state['current']).lower()
    check(name+' current page', title.lower().split()[0] in current, current=current)
    if route == '/':
        check(name+' initial completion', bool(re.search(r'44\s*%',state['progress'])),
              summary=state['progress'])
    elif route == '/projects':
        check(name+' seed projects', state['projectCards']==3, count=state['projectCards'])
    else:
        check(name+' seed tasks', state['taskCards']==9, count=state['taskCards'])


def keyboard(page):
    visit(page, '/')
    target = page.locator('nav a:visible,nav button:visible').filter(
        has_text=re.compile('Projects',re.I)).first
    target.wait_for()
    for _ in range(25):
        page.keyboard.press('Tab')
        if target.evaluate('el => el===document.activeElement'):
            break
    expect(target).to_be_focused()
    styles = target.evaluate("""el => {
        const s=getComputedStyle(el);
        return {outline:s.outlineStyle, width:s.outlineWidth, shadow:s.boxShadow,
                keyboard:el.matches(':focus-visible')};
    }""")
    has_ring = (styles['outline']!='none' and styles['width']!='0px') or styles['shadow']!='none'
    check('Projects receives keyboard focus', styles['keyboard'] and has_ring, styles=styles)
    page.keyboard.press('Enter')
    loaded(page, '/projects')
    check('Tab and Enter navigate to Projects', True, route=page.url)


def recover(page):
    visit(page,'/projects')
    button(page,'Data options').click()
    button(page,'Simulate API error').click()
    page.get_by_role('alert').first.wait_for()
    retry = button(page,'Retry').first
    retry.wait_for()
    capture(page,'Error')
    retry.click()
    page.get_by_role('alert').first.wait_for(state='hidden')
    retry.wait_for(state='hidden')
    expect(page.locator('.project-card')).to_have_count(3)
    capture(page,'Recovered')
    check('Simulated failure followed by retry', True, projects=3)


def dialog(page):
    return page.get_by_role('dialog').last


def save(page, name):
    button(dialog(page),name).click()
    page.get_by_role('dialog').first.wait_for(state='hidden')


def storage_check(page, test, *present, absent=None):
    serialized = page.evaluate('key => localStorage.getItem(key)',STORAGE_KEY)
    check(test, bool(serialized) and all(v in serialized for v in present)
          and (not absent or absent not in serialized), key=STORAGE_KEY,
          expected=list(present), removed=absent)


def ensure_count(page, selector, n, message):
    expect(page.locator(selector)).to_have_count(n)
    check(message, True, count=page.locator(selector).count())


def lifecycle(page):
    visit(page,'/projects')
    button(page,'New project').click()
    field(dialog(page),'Project name').fill(PROJECT)
    field(dialog(page),'Description').fill('Choose a trail and reserve a place to stay.')
    save(page,'Create project')
    ensure_count(page,'.project-card',4,'Project creation')
    storage_check(page,'New project written to browser storage',PROJECT)
    page.reload()
    loaded(page,'/projects')
    ensure_count(page,'.project-card',4,'Fourth project survives a full reload')
    button(page,'Edit project '+PROJECT).click()
    field(dialog(page),'Project name').fill(EDITED)
    save(page,'Save changes')
    button(page,'Edit project '+EDITED).wait_for()
    storage_check(page,'Project renamed',EDITED)

    visit(page,'/tasks')
    button(page,'New task').click()
    form = dialog(page)
    field(form,'Task title').fill(TASK)
    combo(form,'Project').select_option(label=EDITED)
    combo(form,'Priority').select_option('high')
    form.locator('input[type=date]').fill('2027-04-24')
    combo(form,'Status').select_option('todo')
    save(page,'Create task')
    ensure_count(page,'.task-card',10,'Task linked to fourth project')
    button(page,'Edit task '+TASK).click()
    expect(combo(form,'Project').locator('option:checked')).to_have_text(EDITED)
    expect(combo(form,'Priority')).to_have_value('high')
    expect(form.locator('input[type=date]')).to_have_value('2027-04-24')
    check('Project, priority and due date retained',True)
    field(form,'Task title').fill(REVISED)
    save(page,'Save changes')
    storage_check(page,'Task renamed',REVISED,absent=TASK)
    status = combo(page,'Status for '+REVISED)
    status.select_option('done')
    expect(status).to_have_value('done')
    expect(status).to_be_enabled()
    page.reload()
    loaded(page,'/tasks')
    expect(status).to_have_value('done')
    check('Done persisted across a full reload', True)
    visit(page,'/')
    expect(page.locator('.hero')).to_contain_text(re.compile(r'50\s*%'))
    capture(page,'After-completion')
    check('Dashboard updates from 4 of 9 to 5 of 10', True,
          summary=page.locator('.hero').inner_text())

    visit(page,'/projects')
    button(page,'Edit project '+EDITED).click()
    remove = button(form,'Delete project')
    remove.wait_for()
    restriction = 'disabled delete action'
    if remove.is_enabled():
        remove.click()
        confirm = button(page,'Delete permanently')
        if confirm.is_visible():
            restriction = 'disabled confirmation'
            if confirm.is_enabled():
                confirm.click()
                page.get_by_role('alert').first.wait_for()
                restriction = 'blocked write'
        else:
            restriction = 'no permanent deletion action'
    guard_text = form.inner_text()
    check('Project deletion guarded while a task is linked',
          ('task' in guard_text.lower() or restriction.startswith('disabled')),
          restriction=restriction, dialog=guard_text)
    page.reload()
    loaded(page,'/projects')
    ensure_count(page,'.project-card',4,'Protected project remains available')
    visit(page,'/tasks')
    button(page,'Edit task '+REVISED).click()
    button(form,'Delete task').click()
    save(page,'Delete permanently')
    ensure_count(page,'.task-card',9,'Task deletion')
    storage_check(page,'Deleted task removed from storage',EDITED,absent=REVISED)
    visit(page,'/projects')
    button(page,'Edit project '+EDITED).click()
    button(form,'Delete project').click()
    save(page,'Delete permanently')
    page.reload()
    loaded(page,'/projects')
    ensure_count(page,'.project-card',3,'Project deletion survives a full reload')
    storage_check(page,'Deleted project removed from storage',absent=EDITED)
    visit(page,'/')
    expect(page.locator('.hero')).to_contain_text(re.compile(r'44\s*%'))
    check('Baseline completion restored',True)


def run(page, test, op):
    print('Running',test,flush=True)
    try:
        op()
    except Exception as exc:
        LOG['failures'].append(dict(test=test, route=page.url, exception=str(exc)))
        traceback.print_exc()
        if not page.is_closed():
            page.screenshot(path=OUT/('failure-'+str(len(LOG['failures']))+'.png'))


def inspect(browser,w,h,suffix):
    context = browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,
                                  reduced_motion='reduce', locale='en-US',timezone_id='Asia/Almaty')
    page=context.new_page()
    page.set_default_timeout(6000)

    def record(response):
        path=urlsplit(response.url).path
        if response.status>=400:
            LOG['failures'].append(dict(url=response.url,status=response.status))
        if path.startswith('/assets/') and path not in LOG['assets']:
            LOG['assets'].append(path)

    page.on('response',record)
    page.on('console',lambda msg:LOG['console'].append(dict(width=w,type=msg.type,text=msg.text))
            if msg.type in ('warning','error') else None)
    page.on('pageerror',lambda exc:LOG['console'].append(dict(width=w,type='pageerror',text=str(exc))))
    for route in ROUTES:
        run(page,str(w)+' '+route,lambda:baseline(page,route,suffix))
    if not suffix:
        run(page,'Keyboard navigation',lambda:keyboard(page))
        run(page,'Simulated error recovery',lambda:recover(page))
        run(page,'CRUD and reload',lambda:lifecycle(page))
    context.close()


def main():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,
                                  headless=True,args=['--disable-gpu'])
        LOG['browser']='Chromium '+browser.version
        for w,h,s in [(1440,900,''),(1366,768,'-laptop'),(390,844,'-mobile')]:
            inspect(browser,w,h,s)
        browser.close()
    check('Console clear',not LOG['console'],messages=LOG['console'])


if __name__=='__main__':
    try:
        main()
    except Exception as exc:
        LOG['failures'].append(dict(test='Browser session',exception=str(exc)))
        traceback.print_exc()
    LOG['result']='FAIL' if LOG['failures'] else 'PASS'
    (OUT/'qa.json').write_text(json.dumps(LOG,indent=2,ensure_ascii=False)+'\n', encoding='utf-8')
    print(LOG['result'],len(LOG['checks']),'checks,',len(LOG['captures']),'captures')
    sys.exit(int(bool(LOG['failures'])))
