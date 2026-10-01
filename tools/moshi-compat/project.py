"""Synthetic, isolated Codex rollout projection; never registers a real agent."""
import json
import os
from pathlib import Path
import uuid
import unicodedata

NAMESPACE = uuid.UUID('f7ac5079-dad5-486c-8379-d6eac1b89385')
TIMESTAMP = '2026-09-27T00:00:00.000Z'
SCHEMA_COMMIT = '32f578485143354d1c321840a3e990aabdbaca9c'


def project(harness, conversation='synthetic-demo'):
    if harness not in ('Jcode', 'Forge'):
        raise ValueError('Only synthetic Jcode/Forge fixtures are supported')
    identity = str(uuid.uuid5(NAMESPACE, f'{harness}:{conversation}'))
    label = f'{harness} [virtual Codex]'
    def row(kind, payload):
        return {'timestamp': TIMESTAMP, 'type': kind, 'payload': payload}
    rows = [row('session_meta', {
        'id': identity, 'session_id': identity, 'timestamp': TIMESTAMP,
        'cwd': '/synthetic/harnessdesk', 'originator': 'harnessdesk_virtual_fixture',
        'cli_version': 'experimental', 'source': 'cli',
        'model_provider': 'synthetic', 'base_instructions': {'text': label},
    })]
    for role, text in [('user', 'Synthetic fixture: say hello.'),
                       ('assistant', f'{label}: Hello from the synthetic transcript.')]:
        rows.append(row('response_item', {'type': 'message', 'role': role,
                    'content': [{'type': 'input_text' if role == 'user' else 'output_text',
                                 'text': text}]}))
    return {'sessionId': identity, 'label': label, 'harness': harness,
            'parserSource': 'codex', 'synthetic': True,
            'actionsEnabled': False, 'schemaCommit': SCHEMA_COMMIT}, rows


def protected_roots():
    roots = [Path.home() / '.codex']
    if os.environ.get('CODEX_HOME'):
        roots.append(Path(os.environ['CODEX_HOME']).expanduser())
    return tuple(path.resolve() for path in roots)


def overlapping_roots(left, right):
    # Conservative on case-sensitive volumes too: no case/Unicode alias may
    # weaken the protected-root boundary on default case-insensitive APFS.
    def components(path):
        return tuple(unicodedata.normalize('NFD', part).casefold()
                     for part in path.resolve().parts)
    left_parts, right_parts = components(left), components(right)
    common = min(len(left_parts), len(right_parts))
    return left_parts[:common] == right_parts[:common]


def write_fixture(root, harness='Jcode'):
    root = Path(root)
    resolved = root.resolve()
    if any(overlapping_roots(resolved, path) for path in protected_roots()):
        raise ValueError('Refusing genuine Codex state location')
    if root.exists() or root.is_symlink():
        raise ValueError('Fixture root must be new and empty')
    manifest, rows = project(harness)
    root.mkdir(parents=True, mode=0o700)
    sessions = root / 'sessions' / '2026' / '09' / '27'
    sessions.mkdir(parents=True)
    rollout = sessions / f'rollout-2026-09-27T00-00-00-{manifest["sessionId"]}.jsonl'
    rollout.write_text(''.join(json.dumps(row) + '\n' for row in rows))
    (root / 'VIRTUAL-FIXTURE.json').write_text(json.dumps(manifest, indent=2) + '\n')
    return manifest, rollout
