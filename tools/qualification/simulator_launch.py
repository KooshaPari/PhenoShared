"""Dedicated hosted simulator lifecycle receipt; no visual or screen APIs."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time


def run(*args, timeout=60):
    result = subprocess.run(args, text=True, capture_output=True, timeout=timeout)
    if result.stderr:
        print(result.stderr, file=sys.stderr, flush=True)
    result.check_returncode()
    return result.stdout.strip()


def supported_iphone(runtime, types):
    supported = {d['identifier'] for d in runtime.get('supportedDeviceTypes', [])}
    candidates = sorted(d['identifier'] for d in types
                        if d['identifier'].startswith('com.apple.CoreSimulator.SimDeviceType.iPhone-')
                        and d['identifier'] in supported)
    if not candidates:
        raise RuntimeError('Runtime exposes no explicitly supported iPhone type')
    selected = candidates[-1]
    assert selected in supported and '.iPhone-' in selected
    return selected


def main():
    app = Path(sys.argv[1]).resolve(strict=True)
    bundle = 'dev.kooshapari.harnessdesk.ios'
    runtimes = json.loads(run('xcrun', 'simctl', 'list', 'runtimes', '--json'))['runtimes']
    available = [r for r in runtimes if r.get('isAvailable') and
                 r['identifier'].startswith('com.apple.CoreSimulator.SimRuntime.iOS-')]
    if not available:
        raise RuntimeError('No available iOS simulator runtime; no download attempted')
    runtime = max(available, key=lambda r: tuple(int(n) for n in r['version'].split('.')))
    types = json.loads(run('xcrun', 'simctl', 'list', 'devicetypes', '--json'))['devicetypes']
    iphone = supported_iphone(runtime, types)
    print(json.dumps({'selectedRuntime': runtime['identifier'], 'selectedDeviceType': iphone}), flush=True)
    device = run('xcrun', 'simctl', 'create', 'HarnessDesk-isolated-qualification',
                 iphone, runtime['identifier'])
    receipt = {'runtime': runtime['identifier'], 'device': device, 'bundle': bundle,
               'source': run('git', 'rev-parse', 'HEAD'), 'observationSeconds': 15,
               'visualAcceptance': False}
    try:
        run('xcrun', 'simctl', 'boot', device)
        run('xcrun', 'simctl', 'bootstatus', device, '-b', timeout=240)
        run('xcrun', 'simctl', 'install', device, str(app), timeout=120)
        launch = run('xcrun', 'simctl', 'launch', device, bundle, timeout=60)
        match = re.fullmatch(re.escape(bundle) + r': (\d+)', launch)
        if not match:
            raise RuntimeError(f'Unexpected launch response: {launch}')
        pid = match.group(1)
        first = run('/bin/ps', '-p', pid, '-o', 'command=')
        if '.app/HarnessDesk' not in first or device not in first:
            raise RuntimeError('Launch PID does not belong to dedicated simulator app')
        receipt.update(pid=int(pid), processCommand=first)
        time.sleep(15)
        second = run('/bin/ps', '-p', pid, '-o', 'command=')
        if first != second:
            raise RuntimeError('App process identity changed during observation')
        receipt['survived'] = True
        print(json.dumps(receipt, indent=2), flush=True)
        summary = os.environ.get('GITHUB_STEP_SUMMARY')
        if summary:
            with open(summary, 'a') as output:
                output.write('Dedicated simulator app survived15seconds. Process-only evidence; '
                             'no visual/UI, APNs or physical-device acceptance.\n')
    finally:
        for args in [('terminate', device, bundle), ('shutdown', device), ('delete', device)]:
            result = subprocess.run(['xcrun', 'simctl', *args], text=True,
                                    capture_output=True, timeout=60)
            print(f'cleanup {args[0]} exit={result.returncode}', flush=True)


if __name__ == '__main__':
    main()
