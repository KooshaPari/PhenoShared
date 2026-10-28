"""Synthetic-only Drop preview QA; AI actions never substitute for observed state.

--control runs deterministic browser controls separately, never counting them as
Alumnium success. Neither lane qualifies the unbuilt authenticated client.
"""
from pathlib import Path
import argparse
import json
import os
import socket
import subprocess
import time
import urllib.request
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[3]
KEY = 'shopping-home.drop.workspace.v2'
TITLE = 'QA synthetic item'
URL = 'https://merchant.test/synthetic'
VARIANT = 'Black size S'
FORM_VALUES = {'url': URL, 'title': TITLE, 'variant': VARIANT, 'target': '99.99'}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def storage(page):
    return page.evaluate('(key) => JSON.parse(localStorage.getItem(key))', KEY)


def matching(page):
    state = storage(page)
    return [w for w in state['watches'] if w['title'] == TITLE]


def assert_saved(page, target=9999):
    items = matching(page)
    require(len(items) == 1, 'synthetic item count must be exactly one')
    item = items[0]
    require(item['url'] == URL, 'synthetic URL must persist exactly')
    require(item['variant'] == VARIANT, 'exact synthetic variant must persist')
    require(item['target'] == target, f'target must equal {target} minor units')
    require(item['tracking'] == 'manual_only', 'unsupported source must stay manual_only')
    require(item['history'] == [], 'unsupported source must have no fabricated history')
    return item


def snapshot(page, directory, stage, events):
    """Only fresh browser context and public seeds exist in this process."""
    state = storage(page)
    items = [w for w in (state or {}).get('watches', []) if w.get('title') == TITLE]
    values = page.locator('#capture-form').evaluate_all('forms => forms.map(f => Object.fromEntries(new FormData(f)))')
    data = {'stage': stage, 'form_values': values,
            'synthetic_matches': [{k: w.get(k) for k in ['title', 'url', 'variant', 'target', 'tracking', 'history']} for w in items],
            'new_local_records': [{k: w.get(k) for k in ['title', 'url', 'variant', 'target', 'tracking', 'history']}
                                  for w in (state or {}).get('watches', [])
                                  if w['id'] not in events.get('initial_watch_ids', [])],
            'watch_count': len((state or {}).get('watches', [])),
            'form_errors': page.locator('.form-error').all_text_contents(),
            'page_errors': list(events['page_errors']),
            'external_requests_blocked': events['external_requests_blocked']}
    (directory / f'{stage}.json').write_text(json.dumps(data, indent=2))
    (directory / f'{stage}.aria.txt').write_text(page.locator('body').aria_snapshot())
    page.screenshot(path=str(directory / f'{stage}.png'), full_page=True)
    return data


def context_page(browser, origin, events):
    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
    def gate(route):
        # Block every non-local request, including popups; source API itself also
        # fails closed. No synthetic merchant URL can become a real acquisition.
        parts = urlsplit(route.request.url)
        if parts.scheme in ['http', 'https'] and f'{parts.scheme}://{parts.netloc}' != origin:
            events['external_requests_blocked'] += 1
            route.abort()
        else:
            route.continue_()
    context.route('**/*', gate)
    page = context.new_page()
    page.on('pageerror', lambda error: events['page_errors'].append(str(error)[:500]))
    page.goto(origin, wait_until='domcontentloaded')
    events['initial_watch_ids'] = [w['id'] for w in storage(page)['watches']]
    return context, page


def controls(browser, origin, directory, report):
    events = {'page_errors': [], 'external_requests_blocked': 0}
    context, page = context_page(browser, origin, events)
    def case(identifier, function):
        report['failure_stage'] = identifier
        function()
        snapshot(page, directory, identifier, events)
        report['cases'].append({'id': identifier, 'status': 'PASS'})
    def save():
        page.get_by_role('button', name='Save a product link', exact=True).click()
        form = page.locator('#capture-form')
        for name, value in FORM_VALUES.items():
            form.locator(f'[name={name}]').fill(value)
        form.get_by_role('button', name='Resolve & save', exact=True).click()
        page.wait_for_function('(key) => JSON.parse(localStorage.getItem(key)).watches.some(w => w.title === "QA synthetic item")', arg=KEY)
        assert_saved(page)
    def reload():
        page.reload(wait_until='domcontentloaded')
        assert_saved(page)
    def duplicate():
        count = len(storage(page)['watches'])
        page.get_by_role('button', name='Save a product link', exact=True).click()
        form = page.locator('#capture-form')
        for name, value in FORM_VALUES.items():
            form.locator(f'[name={name}]').fill(value)
        form.get_by_role('button', name='Resolve & save', exact=True).click()
        page.wait_for_function('() => document.querySelector("#capture-form .form-error")?.textContent.length > 0')
        require(len(storage(page)['watches']) == count, 'duplicate must not create a second watch')
        assert_saved(page)
        page.keyboard.press('Escape')
    def edit():
        page.goto(origin + '/#saved', wait_until='domcontentloaded')
        page.get_by_role('button', name=TITLE, exact=True).click()
        page.get_by_role('button', name='Edit', exact=True).click()
        form = page.locator('#edit-watch')
        form.locator('[name=target]').fill('88.00')
        form.locator('[name=lifecycle]').select_option('paused')
        form.get_by_role('button', name='Save changes', exact=True).click()
        page.reload(wait_until='domcontentloaded')
        require(assert_saved(page, 8800)['lifecycle'] == 'paused', 'edited status must survive reload')
    def isolation():
        other_events = {'page_errors': [], 'external_requests_blocked': 0}
        other_context, other = context_page(browser, origin, other_events)
        try:
            require(matching(other) == [], 'new browser context must not inherit synthetic item')
            snapshot(other, directory, 'CONTROL-05-separate-context', other_events)
        finally:
            other_context.close()
    def delete():
        # Reload restores the product's default Active saves view; the item is
        # paused by CONTROL-04. Select the existing All items view first.
        page.get_by_role('button', name='All items', exact=True).click()
        page.get_by_role('button', name=TITLE, exact=True).click()
        page.get_by_role('button', name='Delete local item', exact=True).click()
        page.get_by_role('button', name='Delete local record', exact=True).click()
        page.reload(wait_until='domcontentloaded')
        require(matching(page) == [], 'deleted item must stay absent after reload')
    try:
        for identifier, function in [('CONTROL-01-save', save), ('CONTROL-02-reload', reload),
                                     ('CONTROL-03-duplicate', duplicate), ('CONTROL-04-edit', edit),
                                     ('CONTROL-05-isolation', isolation), ('CONTROL-06-delete', delete)]:
            case(identifier, function)
        require(not events['page_errors'], 'browser must have no unhandled page errors')
        report['status'] = 'PASS'
        report['last_completed_stage'] = report.pop('failure_stage', None)
    finally:
        snapshot(page, directory, 'control-final', events)
        context.close()


def explore(browser, origin, directory, report):
    from alumnium import Alumni
    events = {'page_errors': [], 'external_requests_blocked': 0}
    context, page = context_page(browser, origin, events)
    al = None
    try:
        report['failure_stage'] = 'AI-server-start'
        al = Alumni(page)
        def action(stage, instruction, postcondition):
            report['failure_stage'] = stage
            snapshot(page, directory, stage + '-before', events)
            # A successful library return cannot silently certify a no-op.
            result = al.do(instruction)
            snapshot(page, directory, stage + '-after', events)
            postcondition()
            report['cases'].append({'id': stage, 'status': 'PASS', 'instruction': instruction,
                                    'return_type': type(result).__name__})
        action('AI-01-open', 'Click the button named Save a product link to open the product form.',
               lambda: require(page.locator('#capture-form').is_visible(), 'AI must actually open the capture form'))
        # One visible field per task minimizes compound-plan ambiguity. No
        # Playwright fills/clicks repair a failed AI task in this lane.
        labels = {'url': 'Product URL', 'title': 'Title', 'variant': 'Exact variant', 'target': 'Target price (optional)'}
        for number, (name, value) in enumerate(FORM_VALUES.items(), 2):
            action(f'AI-0{number}-fill-{name}', f'Type exactly {value} into the field labeled {labels[name]}. Do not submit.',
                   lambda name=name, value=value: require(page.locator(f'#capture-form [name={name}]').input_value() == value,
                                                          f'AI must actually fill {name} with the requested value'))
        def saved():
            page.wait_for_function('(key) => JSON.parse(localStorage.getItem(key)).watches.some(w => w.title === "QA synthetic item")', arg=KEY, timeout=5000)
            assert_saved(page)
        action('AI-06-save', 'Click the Resolve & save button in the product form.', saved)
        report['failure_stage'] = 'AI-07-reload'
        page.reload(wait_until='domcontentloaded')
        # Independent storage proof is recorded before an AI prose assertion.
        assert_saved(page)
        snapshot(page, directory, 'AI-07-reload', events)
        report['cases'].append({'id': 'AI-07-reload', 'status': 'PASS'})
        report['failure_stage'] = 'AI-08-visible-check'
        al.check('The saved item QA synthetic item is visible on this page.')
        require(page.get_by_role('button', name=TITLE, exact=True).count() > 0, 'saved title must actually be visible')
        require(not events['page_errors'], 'browser must have no unhandled page errors')
        report['cases'].append({'id': 'AI-08-visible-check', 'status': 'PASS'})
        report['status'] = 'PASS'
        report['last_completed_stage'] = report.pop('failure_stage', None)
    finally:
        snapshot(page, directory, 'ai-final', events)
        # Detach Alumnium CDP listeners while the browser/page are still alive.
        if al is not None:
            al.quit()
        context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--control', action='store_true')
    args = parser.parse_args()
    lane = 'control' if args.control else 'ai'
    directory = ROOT / 'agent-progress' / 'ci-alumnium' / lane
    directory.mkdir(parents=True, exist_ok=True)
    report = {'lane': 'deterministic preview controls' if args.control else 'Alumnium preview exploration',
              'status': 'BLOCKED', 'scope': 'browser-local Drop preview only', 'cases': [], 'missing': []}
    server = None
    os.environ['LANGCHAIN_CODEX_LITTERBOX_UPLOAD'] = 'false'
    os.environ['ALUMNIUM_DEBUG'] = 'false'
    try:
        from playwright.sync_api import sync_playwright
        if not args.control:
            require(os.environ.get('ALUMNIUM_MODEL', '').startswith('ollama/'), 'only explicitly local Ollama models permitted')
            host = urlsplit(os.environ.get('OLLAMA_HOST', ''))
            require(host.hostname in ['127.0.0.1', 'localhost'] and host.scheme == 'http', 'Ollama host must be local HTTP')
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        origin = f'http://127.0.0.1:{port}'
        server = subprocess.Popen(['node', 'scripts/serve.mjs'], cwd=ROOT / 'prototype',
                                  env={**os.environ, 'PORT': str(port), 'BASKET_SOURCE_FETCH_ENABLED': 'false'},
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ready = False
        for _ in range(40):
            try:
                with urllib.request.urlopen(origin, timeout=1):
                    ready = True
                break
            except OSError:
                time.sleep(.15)
        require(ready, 'local preview server must answer before exploration')
        with sync_playwright() as pw:
            if not Path(pw.chromium.executable_path).is_file():
                report['missing'].append('local Chromium runtime')
            else:
                browser = pw.chromium.launch(headless=True)
                try:
                    (controls if args.control else explore)(browser, origin, directory, report)
                finally:
                    browser.close()
    except ImportError as error:
        report['missing'].append(f'QA dependency: {error.name}')
    except Exception as error:
        report['status'] = 'FAIL'
        report['failure_type'] = type(error).__name__
        report['failure_detail'] = str(error)[:700]
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=8)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=3)
        (directory / 'report.json').write_text(json.dumps(report, indent=2))
        print(json.dumps(report, indent=2), flush=True)
    return 0 if report['status'] == 'PASS' else 2 if report['status'] == 'BLOCKED' else 1


if __name__ == '__main__':
    raise SystemExit(main())
