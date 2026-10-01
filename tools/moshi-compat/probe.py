"""Bounded installed-binary experiment, sandboxed away from genuine state."""
import json
import os
from pathlib import Path
import socket
import base64
import struct
import time
import subprocess
import tempfile
from project import write_fixture, project, protected_roots

BINARY = '/opt/homebrew/bin/moshi-hook'


def websocket_probe(port, session, rollout=None, source="codex"):
    with socket.create_connection(('127.0.0.1', port), timeout=2) as stream:
        key = base64.b64encode(b'synthetic-probe!').decode()
        request = (f'GET /v1/transcripts?source={source}&session={session} HTTP/1.1\r\n'
                   f'Host: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                   f'Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n')
        stream.sendall(request.encode())
        reader = stream.makefile('rb')
        status = reader.readline().decode().strip()
        while reader.readline() not in (b'\r\n', b''):
            pass
        if ' 101 ' not in status:
            return {'httpStatus': status}
        initial = read_frame(reader)
        result = {'httpStatus': status, 'frame': initial}
        if rollout is not None:
            row = {'timestamp': '2026-09-27T00:00:01.000Z', 'type': 'response_item',
                   'payload': {'type': 'message', 'role': 'assistant',
                               'content': [{'type': 'output_text', 'text': 'Synthetic appended update.'}]}}
            with rollout.open('a') as output:
                output.write(json.dumps(row) + '\n')
            result['append'] = read_frame(reader)
        return result


def read_frame(reader):
    header = reader.read(2)
    if len(header) != 2:
        return {}
    length = header[1] & 127
    if length == 126:
        length = struct.unpack('!H', reader.read(2))[0]
    elif length == 127:
        length = struct.unpack('!Q', reader.read(8))[0]
    if length > 1024 * 1024:
        raise ValueError('oversized frame')
    return json.loads(reader.read(length))



def main():
    report = {'synthetic': True, 'actionsEnabled': False,
              'parserRecognition': 'UNKNOWN', 'paneRegistration': 'UNKNOWN',
              'visibleHeaderLabel': 'UNKNOWN', 'liveStateTouched': False}
    protected = protected_roots()
    report['binaryVersion'] = subprocess.check_output([BINARY, '--version'], text=True).strip()
    with tempfile.TemporaryDirectory(prefix='harnessdesk-moshi-') as directory:
        root = Path(directory).resolve()
        manifest, rollout = write_fixture(root / 'virtual-codex')
        report['virtualSession'] = manifest
        env = {key: value for key, value in os.environ.items()
               if key in ('PATH', 'TMPDIR', 'USER', 'LOGNAME')}
        for key, suffix in [('MOSHI_CONFIG_DIR', 'config'),
                            ('MOSHI_HOOK_CONFIG_DIR', 'config'),
                            ('MOSHI_STATE_DIR', 'state'),
                            ('XDG_CONFIG_HOME', 'xdg-config'),
                            ('XDG_STATE_HOME', 'xdg-state')]:
            env[key] = str(root / suffix)
            (root / suffix).mkdir(exist_ok=True)
        env.update(CODEX_HOME=str(root / 'virtual-codex'),
                   MOSHI_SOCKET_PATH=str(root / 'hook.sock'),
                   MOSHI_HOOK_SKIP_FIRST_RUN='1')
        sandbox = Path('/usr/bin/sandbox-exec')
        profile = root / 'isolation.sb'
        # Deny all network and all writes except the experiment root.
        # Permit loopback explicitly only when a gateway proof is attempted.
        profile.write_text('(version 1)\n(allow default)\n(deny network*)\n'
                           '(deny file-write*)\n'
                           f'(allow file-write* (subpath {json.dumps(str(root))}))\n'
                           f'(deny file-read* (subpath {json.dumps(str(Path.home() / ".codex"))}))\n'
                           f'(deny file-read* (subpath {json.dumps(str(Path.home() / "Library/Application Support/Moshi"))}))\n')
        with profile.open('a') as policy:
            for path in protected:
                policy.write(f'(deny file-read* (subpath {json.dumps(str(path))}))\n')
        if not sandbox.exists():
            report['gateFailure'] = 'No enforceable sandbox available; daemon not started'
        else:
            command = [str(sandbox), '-f', str(profile), BINARY, 'set',
                       'always-on-discovery', 'off']
            probe = subprocess.run(command, env=env, text=True, capture_output=True, timeout=10)
            report['isolationProbeExit'] = probe.returncode
            report['isolationProbeError'] = probe.stderr.strip().replace(str(root), '<isolated-root>')
            report['isolatedConfigCreated'] = any((root / 'config').rglob('config.toml'))
            with tempfile.TemporaryDirectory(prefix='harnessdesk-sandbox-control-') as outside:
                target = Path(outside).resolve() / 'forbidden-write'
                denied = subprocess.run([str(sandbox), '-f', str(profile), '/usr/bin/touch', str(target)],
                                        env=env, capture_output=True, timeout=5)
                report['sandboxNegativeControl'] = {'writeDenied': denied.returncode != 0,
                                                    'outsideFileAbsent': not target.exists()}
            if probe.returncode or not all(report['sandboxNegativeControl'].values()):
                report['gateFailure'] = 'Isolation preflight failed; daemon not started'
            else:
                for setting, value in [('usage-collection', 'off'), ('scan-ports', 'none')]:
                    subprocess.run([str(sandbox), '-f', str(profile), BINARY, 'set', setting, value],
                                   env=env, capture_output=True, timeout=10, check=True)
                profile.write_text(profile.read_text() +
                    '(allow network* (local ip "localhost:*"))\n'
                    '(allow network-outbound (remote ip "localhost:*"))\n'
                    '(allow network* (local unix-socket))\n')
                with socket.socket() as reservation:
                    reservation.bind(('127.0.0.1', 0))
                    port = reservation.getsockname()[1]
                process = subprocess.Popen([str(sandbox), '-f', str(profile), BINARY, 'serve',
                    '--gateway-listen', f'127.0.0.1:{port}', '--base-url', 'http://127.0.0.1:9'],
                    env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                try:
                    deadline = time.monotonic() + 5
                    while time.monotonic() < deadline and process.poll() is None:
                        try:
                            with socket.create_connection(('127.0.0.1', port), timeout=.2):
                                break
                        except OSError:
                            time.sleep(.1)
                    report['gatewayProbe'] = websocket_probe(port, manifest['sessionId'], rollout)
                    report['replayProbe'] = websocket_probe(port, manifest['sessionId'])
                    report['wrongNamespaceProbe'] = websocket_probe(port, project('Forge')[0]['sessionId'])
                    with rollout.open('a') as corrupt:
                        corrupt.write('{malformed synthetic record\n')
                    report['corruptRecordProbe'] = websocket_probe(port, manifest['sessionId'])
                    with rollout.open('a') as recovered:
                        recovered.write(json.dumps({'timestamp': '2026-09-27T00:00:02.000Z',
                            'type': 'response_item', 'payload': {'type': 'message', 'role': 'assistant',
                            'content': [{'type': 'output_text', 'text': 'Synthetic recovery after corrupt row.'}]}}) + '\n')
                    report['recoveryProbe'] = websocket_probe(port, manifest['sessionId'])
                    report['customSourceProbe'] = websocket_probe(port, manifest['sessionId'], source='jcode')
                    report['gatewayTranscriptRead'] = ('BACKLOG_OBSERVED' if
                        report['gatewayProbe'].get('frame', {}).get('type') == 'backlog' else 'UNKNOWN')
                    report['gateFailure'] = 'Pane registration and visible header identity remain unproven'
                except (OSError, ValueError) as error:
                    report['gateFailure'] = f'Isolated gateway probe failed: {error}'
                finally:
                    if process.poll() is None:
                        process.terminate()
                    try:
                        _, error = process.communicate(timeout=3)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        _, error = process.communicate()
                    report['daemonExit'] = process.returncode
                    report['daemonObservations'] = [line.split('msg=', 1)[-1].replace(str(root), '<isolated-root>') for line in error.splitlines() if any(marker in line for marker in ('no HostID', 'usage collection disabled', 'gateway: listening', 'socket listening'))]
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
