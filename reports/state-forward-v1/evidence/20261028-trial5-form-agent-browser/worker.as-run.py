"""Candidate worker. Supervisor owns independent verification and cgroup cleanup."""
import argparse
import asyncio
import importlib.metadata
import json
import os
import subprocess
import time
import urllib.request
from urllib.parse import urlsplit
from pathlib import Path


def atomic(path, value):
    tmp = path.with_suffix('.pending')
    tmp.write_text(json.dumps(value,indent=2))
    tmp.replace(path)


def guard(run_dir):
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    from broker import Broker
    lease = json.loads((run_dir/'lease.json').read_text())
    b=Broker(lease['state_root'])
    try: b.check(lease['id'],lease['token'])
    finally: b.db.close()


async def checkpoint(run_dir,stage):
    guard(run_dir)
    atomic(run_dir/'checkpoint.json',{'stage':stage})
    ack=run_dir/f'ack-{stage}.json'
    deadline=time.monotonic()+90
    while not ack.exists():
        guard(run_dir)
        if time.monotonic()>deadline: raise TimeoutError('Supervisor checkpoint timeout')
        await asyncio.sleep(.1)
    if not json.loads(ack.read_text())['ok']: raise RuntimeError('Independent checkpoint rejected')
    guard(run_dir)


def cli_steps(task,stage):
    k=task['id']
    if k=='form':
        e=task['expected']
        # <input type="time" step="900"> rejects a programmatic value assignment:
        # 'fill' and 'type' both report success but leave the control EMPTY, and
        # the echoed form then shows delivery="". The control DOES accept real
        # key events, so the field is driven with 'press'.
        # Measured 2026-10-28 (clean state, one digit per press):
        #   press '1' -> ''   press '8' -> ''   press '3' -> '18:03'   press '0' -> '18:30'
        # A time input consumes the first two keystrokes while parsing the hour
        # segment, so all four digits must be pressed SEPARATELY. A single
        # 'press 1830' is a no-op and was observed to leave the field empty.
        delivery_digits = list(e['delivery'].replace(':', ''))
        return [['open',task['site']], *[['fill',f'[name="{n}"]',e[n]] for n in ['custname','custtel','custemail']],
                ['check','[name="size"][value="medium"]'],['check','[name="topping"][value="cheese"]'],
                ['check','[name="topping"][value="mushroom"]'],
                ['focus','[name="delivery"]'], *[['press',d] for d in delivery_digits],
                ['fill','[name="comments"]',e['comments']],['click','button'],['wait','--url','**/post']]
    if k=='todos':
        if stage=='added':
            return [['open',task['site']],['wait','.new-todo'], *[cmd for title in task['expected']['added'] for cmd in [['fill','.new-todo',title],['press','Enter']]]]
        if stage=='mutated':
            return [['check','.todo-list li:nth-child(1) .toggle'],['check','.todo-list li:nth-child(2) .toggle'],
                    ['hover','.todo-list li:nth-child(5)'],['click','.todo-list li:nth-child(5) .destroy']]
        return [['click','a[href="#/active"]'],['wait','--fn','document.querySelectorAll(".todo-list li").length === 2']]
    if k in ('login','login_seed','fork_logout','fork_secure'):
        if stage=='secure':
            if k.startswith('fork_'): return [['open','https://the-internet.herokuapp.com/secure'],['wait','h2']]
            return [['open','https://the-internet.herokuapp.com/login'],['fill','#username','tomsmith'],
                    ['fill','#password','SuperSecretPassword!'],['click','button[type="submit"]'],['wait','--url','**/secure']]
        if stage=='logout':return [['click','a[href="/logout"]'],['wait','--url','**/login']]
        return [['fill','#username','tomsmith'],['fill','#password','definitely-wrong-benchmark-password'],['click','button[type="submit"]'],['wait','--text','Your password is invalid!']]
    if k=='dynamic':
        return [['open',task['site']],['click','#start button'],['wait','#finish h4'],['wait','--text','Hello World!']]
    if k=='file_iframe':
        if stage=='download': return [['open',task['site']],['click',f'a[href="{task["download_href"]}"]']]
        return [['open','https://the-internet.herokuapp.com/iframe'],['wait','#mce_0_ifr'],['frame','#mce_0_ifr'],['get','text','body']]
    raise ValueError('Unknown public task')


async def failure_observation(task, stage, runtime, run_dir, observer):
    # Read only while the worker-owned browser is still alive, before finally cleanup.
    try:
        observation = await asyncio.wait_for(
            observer(task, stage, runtime['cdp_url'], run_dir), timeout=10)
        atomic(run_dir/'failure-observation.json', {
            'observer': 'independent-read-only-cdp', 'observation': observation,
            'error': None, 'phase': 'before-browser-cleanup'})
    except Exception as exc:
        atomic(run_dir/'failure-observation.json', {
            'observer': 'independent-read-only-cdp', 'observation': None,
            'error': f'{type(exc).__name__}: {exc}',
            'phase': 'before-browser-cleanup'})


def enforce_authorized_scope(task, argv):
    """Fail closed unless the command is inside the granted one-task authority.

    The 2026-10-28 operator authorization permits ONE task on ONE public
    host, with site actions allowed, and no account, login, or capture.
    This is a narrower, positively-checked scope than the blanket
    allowlist it replaces: every argv is matched against the exact
    commands the granted task requires.
    """
    allowed_hosts = {'form': 'httpbin.org'}
    allowed_commands = {
        'form': {'open', 'fill', 'check', 'click', 'wait', 'focus', 'press'},
    }
    # 'press' is permitted only for the exact key sequence the granted task
    # needs. A time input consumes the first two keystrokes while parsing the
    # hour segment, so the four digits are pressed ONE PER COMMAND. A bare
    # 'press Enter' would submit the form early, so every press key is checked.
    allowed_press_keys = {
        'form': {'1', '8', '3', '0'},
    }
    ident = task['id']
    if ident not in allowed_hosts:
        raise RuntimeError(f'Task {ident} is outside the granted one-task authority')
    host = urlsplit(task['site']).hostname
    if host != allowed_hosts[ident]:
        raise RuntimeError(f'Host {host} is outside the granted authority')
    verb = argv[0]
    if verb not in allowed_commands[ident]:
        raise RuntimeError(f'Command {verb} is outside the granted authority for {ident}')
    if verb == 'open':
        target = urlsplit(argv[1]).hostname
        if target != allowed_hosts[ident]:
            raise RuntimeError(f'Navigation to {target} is outside the granted authority')
    if verb == 'press':
        key = argv[1] if len(argv) > 1 else ''
        if key not in allowed_press_keys[ident]:
            raise RuntimeError(f'Key press {key!r} is outside the granted authority for {ident}')
    if verb in ('get', 'screenshot', 'capture'):
        raise RuntimeError('Capture is outside the granted authority')


async def act(candidate,config,task,stage,runtime,run_dir):
    prompt=next(s['goal'] for s in task['stages'] if s['id']==stage).replace('{download_name}',task.get('download_name',''))
    prompt+=' Use only the supplied public demo sites and browser interaction. Never synthesize verification evidence or modify storage/DOM via code. Do not use a cloud browser or any real account. Stop at this checkpoint.'
    if candidate['id']=='agent-browser':
        outputs=[]
        for argv in cli_steps(task,stage):
            guard(run_dir)
            enforce_authorized_scope(task, argv)
            cmd=[candidate['binary'],'--session','public-'+run_dir.name,'--cdp',runtime['ws_url'],
                 '--pin-tab','--executable-path',config['browser_executable'],'--json',*argv]
            cli_env=dict(os.environ);cli_env['AGENT_BROWSER_SOCKET_DIR']=runtime['cli_socket_dir'];cli_env.pop('AGENT_BROWSER_NAMESPACE',None)
            proc=await asyncio.create_subprocess_exec(*cmd,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE,env=cli_env)
            process={'cli_pid':proc.pid,'children':[]}
            try:
                children=Path(f'/proc/{proc.pid}/task/{proc.pid}/children').read_text().split()
                for child in children:
                    process['children'].append({'pid':int(child),'comm':Path(f'/proc/{child}/comm').read_text().strip()})
            except OSError as exc: process['error']=type(exc).__name__
            atomic(run_dir/'adapter-process-live.json',process)
            out,err=await asyncio.wait_for(proc.communicate(),timeout=60)
            text=out.decode(errors='replace')
            atomic(run_dir/'adapter-process.json',{'cli_pid':proc.pid,'cli_binary':Path(candidate['binary']).name,'completed':True})
            with (run_dir/'cli-events.jsonl').open('a') as f:
                f.write(json.dumps({'stage':stage,'argv':argv,'returncode':proc.returncode,'stdout':text,'stderr':err.decode(errors='replace')})+'\n')
            if proc.returncode:
                from verifier import observe
                await failure_observation(task, stage, runtime, run_dir, observe)
                raise RuntimeError(f'agent-browser command failed: {argv[0]}')
            try: outputs.append(json.loads(text))
            except ValueError: outputs.append(text)
        if stage=='iframe': atomic(run_dir/'iframe-answer.json',outputs[-1])
        return {'mode':'deterministic CLI replay','commands':len(outputs)}
    model=config['model']
    key=os.environ[model['api_key_env']]
    if candidate['id']=='browser-use':
        from browser_use import Agent, Browser, ChatOpenAI
        installed=importlib.metadata.version('browser-use')
        if installed != candidate['version']: raise RuntimeError(f'Browser Use pin mismatch: {installed}')
        llm=ChatOpenAI(model=model['name'],base_url=model['base_url'],api_key=key,temperature=model['temperature'],max_completion_tokens=model['max_tokens'])
        browser=Browser(cdp_url=runtime['cdp_url'],keep_alive=True,use_cloud=False,
                        downloads_path=str(run_dir/'downloads'),allowed_domains=['httpbin.org','todomvc.com','the-internet.herokuapp.com'])
        agent=Agent(task=prompt,llm=llm,browser=browser,use_vision=model['supports_vision'],max_actions_per_step=4)
        history=await agent.run(max_steps=config['step_limit'])
        answer=history.final_result()
        actions=[a.model_dump(mode='json',exclude_none=True) for entry in history.history
                 if entry.model_output for a in entry.model_output.action]
        atomic(run_dir/f'actions-{stage}.json',actions)
        if stage=='iframe':atomic(run_dir/'iframe-answer.json',answer)
        # Agent reports are saved for diagnosis only; they do not establish success.
        return {'mode':'autonomous agent','answer':answer,'model':model['name']}
    if candidate['id']=='skyvern':
        from skyvern import Skyvern
        from skyvern.schemas.llm import LLMConfig
        installed=importlib.metadata.version('skyvern')
        if installed != candidate['version']:raise RuntimeError(f'Skyvern pin mismatch: {installed}')
        llm=LLMConfig(model_name='openai/'+model['name'],required_env_vars=[],supports_vision=model['supports_vision'],
                      add_assistant_prefix=False,temperature=model['temperature'],max_tokens=model['max_tokens'],
                      litellm_params={'api_key':key,'api_base':model['base_url']})
        # Embedded in-process backend: no cloud endpoint, shared server, or external DB.
        skyvern=Skyvern.local(llm_config=llm,use_in_memory_db=True,settings={'BROWSER_TYPE':'cdp-connect',
            'BROWSER_REMOTE_DEBUGGING_URL':runtime['cdp_url'],'MAX_STEPS_PER_RUN':config['step_limit'],
            'DOWNLOAD_PATH':str(run_dir/'downloads')})
        response=await skyvern.run_task(prompt=prompt,browser_address=runtime['cdp_url'],
            max_steps=config['step_limit'],wait_for_completion=True,timeout=task['timeout_s'],
            data_extraction_schema={'type':'object','properties':{'iframe_text':{'type':'string'}},'required':['iframe_text']} if stage=='iframe' else None)
        data=response.model_dump(mode='json')
        if stage=='iframe':atomic(run_dir/'iframe-answer.json',data)
        # Close the embedded transport after each phase, preserving externally owned Chrome.
        if getattr(skyvern,'_embedded_client',None): await skyvern._embedded_client.aclose()
        return {'mode':'embedded local autonomous agent','response':data,'model':model['name']}
    raise ValueError('Unknown candidate')


def retain_attach_result(run_dir, returncode, stdout, stderr):
    result={'returncode':returncode,'stdout':stdout.decode(errors='replace'),
            'stderr':stderr.decode(errors='replace')}
    atomic(run_dir/'attach-preflight.json',result)
    if returncode:
        detail=result['stderr'] or result['stdout'] or 'No diagnostic output'
        raise RuntimeError(f'Pinned attach-only preflight failed ({returncode}): {detail}')


async def attach_pinned_target(candidate, runtime, run_dir, socket_dir):
    from target_correlation import select_pinned_target
    env=dict(os.environ);env['AGENT_BROWSER_SOCKET_DIR']=str(socket_dir)
    env.pop('AGENT_BROWSER_NAMESPACE',None)
    session='public-'+run_dir.name
    command=[candidate['binary'],'--session',session,'--cdp',runtime['ws_url'],
             '--pin-tab','--executable-path',runtime['browser_executable'],'--json','open']
    proc=await asyncio.create_subprocess_exec(*command,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE,env=env)
    out,err=await asyncio.wait_for(proc.communicate(),timeout=30)
    retain_attach_result(run_dir,proc.returncode,out,err)
    binding=json.loads((socket_dir/(session+'.target')).read_text())
    if binding.get('pinned') is not True:raise RuntimeError('Binding not pinned')
    with urllib.request.urlopen(runtime['cdp_url']+'/json/list',timeout=3) as response:pages=json.load(response)
    page=select_pinned_target(pages,binding.get('targetId'))
    runtime['target_id']=page['id'];runtime['cli_socket_dir']=str(socket_dir)
    atomic(run_dir/'target-correlation.json',{'target_id':page['id'],'pinned':True,'session':session})
    atomic(run_dir/'runtime.json',runtime)


def start_network_observer(runtime, run_dir):
    import threading
    from urllib.parse import urlsplit
    import websocket
    with urllib.request.urlopen(runtime['cdp_url']+'/json/list',timeout=3) as response:
        pages=json.load(response)
    from target_correlation import select_pinned_target
    page=select_pinned_target(pages,runtime.get('target_id'))
    ws=websocket.create_connection(page['webSocketDebuggerUrl'],timeout=3,suppress_origin=True)
    ws.send(json.dumps({'id':1,'method':'Network.enable'}))
    ws.settimeout(None)
    def collect():
        documents={}
        while True:
            try: event=json.loads(ws.recv())
            except Exception: return
            method=event.get('method');params=event.get('params',{});request_id=params.get('requestId')
            if method=='Network.requestWillBeSent' and params.get('type')=='Document':
                url=params.get('request',{}).get('url','')
                if urlsplit(url).hostname=='the-internet.herokuapp.com':documents[request_id]=url
            if request_id not in documents:continue
            record={'method':method,'url':documents[request_id],'timestamp':params.get('timestamp')}
            if method=='Network.responseReceived':
                record['status']=params.get('response',{}).get('status')
            elif method=='Network.loadingFailed':
                record.update(error_text=params.get('errorText'),blocked_reason=params.get('blockedReason'),canceled=params.get('canceled'))
            else:continue
            with (run_dir/'document-network.jsonl').open('a') as output:output.write(json.dumps(record)+'\n')
    threading.Thread(target=collect,daemon=True).start()
    return ws


async def run(args):
    run_dir=Path(args.run_dir).resolve()
    config=json.loads((run_dir/'worker-config.json').read_text())
    candidate=config['candidate'];task=json.loads((run_dir/'task.json').read_text())
    if os.getuid()==0:raise RuntimeError('Use an unprivileged user; browser sandbox remains enabled')
    profile=Path(json.loads((run_dir/'lease.json').read_text())['path'])
    browser_log=(run_dir/'chrome.log').open('wb')
    chrome=None;download_ws=None;network_ws=None;endpoint_dir=None
    try:
        browser_env=dict(os.environ)
        from bus_endpoint import bounded_bus_endpoint
        endpoint_dir=Path('/run/user')/str(os.getuid())/('bq-'+run_dir.name)
        endpoint_dir.mkdir(mode=0o700,exist_ok=False)
        browser_env['DBUS_SESSION_BUS_ADDRESS']=bounded_bus_endpoint(endpoint_dir.parent,run_dir.name)
        atomic(run_dir/'browser-bus-policy.json',{'browser_override_present':True,'worker_bus_environment_unchanged':True,'endpoint_is_run_private':True})
        chrome=subprocess.Popen([config['browser_executable'],'--headless=new','--remote-debugging-port=0',
            '--remote-debugging-address=127.0.0.1',f'--user-data-dir={profile}','--no-first-run',
            '--no-default-browser-check','--restore-last-session','about:blank'],stdout=browser_log,stderr=browser_log,env=browser_env)
        # CDP readiness budget. Chrome writes DevToolsActivePort in ~0.2-0.6s on an
        # idle host, but a loaded host (16 cores saturated by a concurrent build)
        # can push it past 30s. The prior fixed 30s budget failed here for that
        # reason alone; the budget is now configurable and defaults to 180s.
        # The task's own wall timeout still bounds the run.
        cdp_budget_s = float(config.get('cdp_readiness_timeout_s', 180))
        deadline=time.monotonic()+cdp_budget_s
        while True:
            guard(run_dir)
            if chrome.poll() is not None:raise RuntimeError('Chromium exited; inspect chrome.log')
            portfile=profile/'DevToolsActivePort'
            try:
                port=int(portfile.read_text().splitlines()[0]);url=f'http://127.0.0.1:{port}'
                with urllib.request.urlopen(url+'/json/version',timeout=1) as res:meta=json.load(res)
                break
            except (OSError,ValueError,IndexError):
                if time.monotonic()>deadline:raise TimeoutError(f'Chrome CDP readiness after {cdp_budget_s}s')
                await asyncio.sleep(.1)
        runtime={'cdp_url':url,'ws_url':meta['webSocketDebuggerUrl'],'worker_pid':os.getpid(),'chrome_pid':chrome.pid,
                 'browser_version':meta.get('Browser'),'sandbox_disabled':False,
                 'browser_executable':config['browser_executable']}
        # Chromium binds download behavior to a CDP session. Retain this connection
        # throughout the worker instead of configuring it in a short-lived verifier.
        import websocket
        download_ws=websocket.create_connection(runtime['ws_url'],timeout=5,suppress_origin=True)
        download_ws.send(json.dumps({'id':1,'method':'Browser.setDownloadBehavior','params':{
            'behavior':'allowAndName','downloadPath':str(run_dir/'downloads'),'eventsEnabled':True}}))
        while True:
            reply=json.loads(download_ws.recv())
            if reply.get('id')==1:
                if 'error' in reply:raise RuntimeError('Chromium download configuration rejected')
                break
        atomic(run_dir/'runtime.json',runtime)
        await checkpoint(run_dir,'setup')
        await attach_pinned_target(candidate,runtime,run_dir,endpoint_dir)
        network_ws=start_network_observer(runtime,run_dir)
        for stage in task['stages']:
            guard(run_dir)
            result=await act(candidate,config,task,stage['id'],runtime,run_dir)
            atomic(run_dir/f'candidate-{stage["id"]}.json',result)
            await checkpoint(run_dir,stage['id'])
        atomic(run_dir/'worker-result.json',{'challenge':{'encountered':None,'resolved':None,'assisted':False},
              'cleanup_confirmed':False,'task_phases_finished':True})
    finally:
        if network_ws:
            network_ws.close()
        if chrome:
            # Request a clean browser shutdown before copying any authenticated demo generation.
            try:
                if download_ws:
                    download_ws.send(json.dumps({'id':2,'method':'Browser.close'}));download_ws.close()
                else:
                    raise RuntimeError('No retained CDP connection for clean browser shutdown')
                chrome.wait(timeout=10)
                atomic(run_dir/'browser-clean-shutdown.json',{'confirmed':True})
            except Exception:
                chrome.terminate()
                try:chrome.wait(timeout=5)
                except subprocess.TimeoutExpired:chrome.kill();chrome.wait()
                atomic(run_dir/'browser-clean-shutdown.json',{'confirmed':False})
        browser_log.close()
        if endpoint_dir:
            try: endpoint_dir.rmdir()
            except OSError: pass  # Preserve private session binding until controller cleanup.


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--run-dir',required=True)
    asyncio.run(run(parser.parse_args()))
