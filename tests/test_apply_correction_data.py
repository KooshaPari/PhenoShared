"""Read-only DATA tests for the six apply_* correction scripts.

The six scripts mutate reports/state-forward-v1/dossier.json, and two of them
do it at import time. This module therefore NEVER imports or executes them.
Instead it recovers each script's module-level literals with `ast` and compares
them against the real dossier.json, which is opened read-only.

Three properties are covered.

1. Payload shape. Every script carries its correction payload in a recognisable
   place (a CORRECTIONS / *_SOURCE / *_NOTE dict, or inline cell literals),
   the keys and labels are non-empty strings, and every cell payload names a
   verdict, a source and a note.

2. Citability. A correction that carries no date cannot be cited, so every
   payload must be dated by an inline timestamp, by a dated source locator, or
   by a script-level timestamp constant that the script writes into the
   artifact.

3. No PASS contradicted by its own note. A cell whose verdict is PASS while its
   own note says the claim is "not established" / "not supported" /
   "uncertain" is the exact defect apply_a1a2_verdict_correction_20261028.py
   exists to fix. Such a cell must be downgraded by that script or explicitly
   discussed in the corpus - never silently accepted.

The live dossier is also used to confirm that the preconditions each script
asserts still describe the document it would mutate, so a script cannot
silently no-op because the document shifted underneath it.

Nothing in this file writes to the dossier, to a script, or to any other
artifact. It is strictly a reader.
"""

import ast
import datetime
import functools
import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / 'scripts'
DOSSIER_PATH = ROOT / 'reports/state-forward-v1/dossier.json'

A1A2 = 'apply_a1a2_verdict_correction_20261028.py'
AUTHORITY = 'apply_authority_resolution_20261028.py'
POST_MERGE = 'apply_post_merge_packaging_correction.py'
PUBLICATION = 'apply_publication_correction.py'
REPEATABILITY = 'apply_repeatability_findings_20261028.py'
W01_W02 = 'apply_w01_w02_findings_20261028.py'

SCRIPT_NAMES = (
    A1A2, AUTHORITY, POST_MERGE, PUBLICATION, REPEATABILITY, W01_W02,
)

#: Scripts that mutate the dossier at import time, and must never be imported.
MODULE_LEVEL_MUTATORS = (POST_MERGE, PUBLICATION)

COCKPIT_ROW_IDS = (
    'W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10',
    'W11', 'W12', 'W13', 'W14', 'W15', 'W16',
    'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A1', 'A2',
)

DIMENSIONS = ('Implementation', 'Usability', 'Validation', 'Assurance')
VERDICTS = ('PASS', 'FAIL', 'UNKNOWN', 'EXTERNALLY_BLOCKED', 'PARTIAL')

ISO_DATE_RE = re.compile(r'\d{4}-\d{2}-\d{2}')
COMPACT_DATE_RE = re.compile(r'\d{8}')
ISO_DATETIME_RE = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}')

#: Phrases that, inside a PASS payload's own note, contradict the PASS.
CONTRADICTION_PHRASES = (
    'not established',
    'not supported',
    'uncertain',
    'not evidenced',
)

CARRIER_NAME_RE = re.compile(
    r'(CORRECTIONS|[A-Z0-9_]*_SOURCE|[A-Z0-9_]*_NOTE|[A-Z0-9_]*_W[0-9]{2})$'
)
SOURCE_ROW_RE = re.compile(r'^([A-Z][0-9]+)_SOURCE$')
SOURCE_NAME_RE = re.compile(
    r'([A-Z0-9_]*(RECEIPT|EVIDENCE|GRANT|INVENTORY|REPRO))$'
)
TIMESTAMP_NAME_RE = re.compile(r'^(NOW|CORRECTED_AT)$')
SOURCE_KEY_RE = re.compile(
    r"\[\s*['\"]source['\"]\s*\]\s*=\s*([A-Za-z_][A-Za-z0-9_]*)"
)


# --------------------------------------------------------------------------
# source access (read-only)
# --------------------------------------------------------------------------
@functools.cache
def _source(name):
    return (SCRIPTS_DIR / name).read_text(encoding='utf-8')


@functools.cache
def _tree(name):
    return ast.parse(_source(name))


@functools.cache
def _dossier():
    with DOSSIER_PATH.open('r', encoding='utf-8') as handle:
        return json.load(handle)


def _rows(doc):
    return {row['id']: row for row in doc['owner_cockpit']['rows']}


def _cells(doc, row_id):
    return _rows(doc)[row_id]['cells']


def _assigns(tree):
    """Module-level NAME -> assignment node."""
    out = {}
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    out[target.id] = node.value
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            out[node.target.id] = node.value
    return out


def _parse_iso_datetime(value):
    """Parse an ISO-8601 timestamp, tolerating a trailing 'Z' on Python 3.9."""
    match = re.match(
        r'^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$',
        value,
    )
    assert match, value
    date, clock, zone = match.groups()
    if zone == 'Z':
        zone = '+00:00'
    elif ':' not in zone:
        zone = zone[:3] + ':' + zone[3:]
    return datetime.datetime.fromisoformat(f'{date}T{clock}{zone}')


def _module_str(name, var):
    """A named module-level string constant, or None."""
    node = _assigns(_tree(name)).get(var)
    if node is None:
        return None
    value = _literal(node, _assigns(_tree(name)))
    return value if isinstance(value, str) else None


# --------------------------------------------------------------------------
# literal recovery
# --------------------------------------------------------------------------
def _literal(node, assigns, depth=0):
    """Recover a module-level literal, or None when it is not recoverable."""
    if node is None or depth > 6:
        return None
    if isinstance(node, ast.Constant):
        return node.value
    if isinstance(node, ast.Name):
        target = assigns.get(node.id)
        if target is None:
            return None
        return _literal(target, assigns, depth + 1)
    if isinstance(node, ast.BinOp):
        left = _literal(node.left, assigns, depth + 1)
        right = _literal(node.right, assigns, depth + 1)
        if isinstance(node.op, ast.Add) and isinstance(left, str) and isinstance(right, str):
            return left + right
        if isinstance(node.op, ast.Mod) and isinstance(left, str):
            try:
                return left % right
            except (TypeError, ValueError):
                return None
        return None
    if isinstance(node, ast.JoinedStr):
        parts = []
        for value in node.values:
            if isinstance(value, ast.Constant):
                parts.append(str(value.value))
            elif isinstance(value, ast.FormattedValue):
                got = _literal(value.value, assigns, depth + 1)
                if got is None:
                    return None
                parts.append(str(got))
            else:
                return None
        return ''.join(parts)
    if isinstance(node, ast.Dict):
        out = {}
        for key, value in zip(node.keys, node.values):
            if key is None:
                return None
            literal_key = _literal(key, assigns, depth + 1)
            literal_value = _literal(value, assigns, depth + 1)
            if literal_key is None or literal_value is None:
                return None
            out[literal_key] = literal_value
        return out
    if isinstance(node, (ast.List, ast.Tuple)):
        items = []
        for element in node.elts:
            got = _literal(element, assigns, depth + 1)
            if got is None:
                return None
            items.append(got)
        return items if isinstance(node, ast.List) else tuple(items)
    if isinstance(node, ast.Call):
        func = node.func
        if isinstance(func, ast.Attribute) and func.attr == 'format':
            template = _literal(func.value, assigns, depth + 1)
            if not isinstance(template, str):
                return None
            kwargs = {}
            for keyword in node.keywords:
                got = _literal(keyword.value, assigns, depth + 1)
                if got is None:
                    return None
                kwargs[keyword.arg] = got
            try:
                return template.format(**kwargs)
            except (IndexError, KeyError):
                return None
        if isinstance(func, ast.Name) and func.id == 'str' and len(node.args) == 1:
            return _literal(node.args[0], assigns, depth + 1)
    return None


def _check_name(node):
    """The literal closeout-check name a `check_index(...)` call selects."""
    if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
            and node.func.id == 'check_index' and node.args
            and isinstance(node.args[0], ast.Constant)
            and isinstance(node.args[0].value, str)):
        return node.args[0].value
    return None


def _slice_key(node, assigns):
    """A subscript key: a literal, or the name of a closeout check."""
    if isinstance(node, ast.Constant) and isinstance(node.value, (str, int)):
        return node.value
    if isinstance(node, ast.Name):
        assigned = assigns.get(node.id)
        if assigned is not None:
            name = _check_name(assigned)
            if name is not None:
                return name
    return None


def _target_path(target, assigns, depth=0):
    """Resolve an assignment target to a path into the dossier document."""
    if depth > 6:
        return None
    if isinstance(target, ast.Name):
        if target.id == 'd':
            return ()
        if target.id == 'rows':
            return ('__rows__',)
        assigned = assigns.get(target.id)
        if assigned is None:
            return None
        name = _check_name(assigned)
        if name is not None:
            return ('__check__', name)
        return _target_path(assigned, assigns, depth + 1)
    if isinstance(target, ast.Subscript):
        base = _target_path(target.value, assigns, depth + 1)
        if base is None:
            return None
        key = _slice_key(target.slice, assigns)
        if key is None:
            return None
        if base == ('__rows__',):
            return ('__rows__', key)
        return base + (key,)
    if isinstance(target, ast.Call):
        func = target.func
        if (isinstance(func, ast.Attribute) and func.attr == 'get'
                and target.args and isinstance(target.args[0], ast.Constant)):
            base = _target_path(func.value, assigns, depth + 1)
            if base is None:
                return None
            return base + (target.args[0].value,)
    return None


def _module_payloads(name):
    """{path tuple: literal value} for every recoverable module-level assignment.

    Statements are walked in source order and the name bindings are updated as
    they are seen, so a name that is rebound (for example `idx`) resolves to
    the binding that was live at that point in the script.
    """
    tree = _tree(name)
    assigns = {}
    out = {}
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    assigns[target.id] = node.value
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            assigns[node.target.id] = node.value
        if not isinstance(node, ast.Assign):
            continue
        path = _target_path(node.targets[0], assigns)
        value = _literal(node.value, assigns)
        if path is None or value is None:
            continue
        out[path] = value
    return out


def _carriers(name):
    """Named payload carriers: module-level dicts/lists matching the naming rule."""
    tree = _tree(name)
    assigns = _assigns(tree)
    out = {}
    for key, node in assigns.items():
        if not CARRIER_NAME_RE.match(key):
            continue
        value = _literal(node, assigns)
        if isinstance(value, (dict, list)):
            out[key] = value
    return out


def _source_constants(name):
    """Named source locators declared by a script."""
    tree = _tree(name)
    assigns = _assigns(tree)
    out = {}
    for key, node in assigns.items():
        if not SOURCE_NAME_RE.match(key):
            continue
        value = _literal(node, assigns)
        if isinstance(value, str):
            out[key] = value
    return out


def _timestamp_constants(name):
    """Named timestamp constants declared by a script."""
    tree = _tree(name)
    assigns = _assigns(tree)
    out = {}
    for key, node in assigns.items():
        if not TIMESTAMP_NAME_RE.match(key):
            continue
        value = _literal(node, assigns)
        if isinstance(value, str):
            out[key] = value
    return out


def _inline_cells(name):
    """Cell payloads assigned inline into a cockpit row: {(row_id, dim): cell}."""
    out = {}
    for path, value in _module_payloads(name).items():
        if (len(path) == 4 and path[0] == '__rows__' and path[2] == 'cells'
                and isinstance(value, dict) and 'verdict' in value):
            out[(path[1], path[3])] = value
    return out


def _source_map_cells(name):
    """Cell payloads held in a `<ROW>_SOURCE` carrier: {(row_id, dim): cell}."""
    out = {}
    for carrier, value in _carriers(name).items():
        match = SOURCE_ROW_RE.match(carrier)
        if not match or not isinstance(value, dict):
            continue
        row_id = match.group(1)
        for dimension, cell in value.items():
            if isinstance(cell, dict) and 'verdict' in cell:
                out[(row_id, dimension)] = cell
    return out


def _cell_payloads(name):
    """Every full cell payload a script writes: {(row_id, dim): cell}."""
    out = {}
    out.update(_source_map_cells(name))
    out.update(_inline_cells(name))
    return out


def _correction_payloads(name):
    """Correction specs held in a CORRECTIONS carrier: {(row_id, dim): spec}."""
    out = {}
    for carrier, value in _carriers(name).items():
        if carrier != 'CORRECTIONS' or not isinstance(value, dict):
            continue
        for key, spec in value.items():
            if isinstance(key, tuple) and len(key) == 2:
                out[(key[0], key[1])] = spec
    return out


def _note_map_payloads(name):
    """Note-only carriers: {dimension: note text}."""
    out = {}
    for carrier, value in _carriers(name).items():
        if not isinstance(value, dict) or not value:
            continue
        if all(isinstance(item, str) for item in value.values()):
            out[carrier] = value
    return out


def _module_asserts(name):
    """The module-level preconditions a script asserts before mutating."""
    return [node for node in _tree(name).body if isinstance(node, ast.Assert)]


def _assert_text(node):
    return ast.unparse(node.test)


def _assert_holds(node, doc):
    expression = ast.Expression(body=node.test)
    ast.copy_location(expression, node.test)
    code = compile(expression, '<precondition>', 'eval')
    return bool(eval(code, {'d': doc, 'len': len}))


def _first_mutation_line(name):
    """Line number of the first mutation the script performs, or None."""
    tree = _tree(name)
    lines = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            if (isinstance(func, ast.Name) and func.id in ('sub', 'set_note')) or (
                    isinstance(func, ast.Attribute) and func.attr == 'write_text'):
                lines.append(node.lineno)
    return min(lines) if lines else None


def _changed_guard(name):
    """The literal row set a script guards with a `changed != [...]` comparison."""
    for node in ast.walk(_tree(name)):
        if not isinstance(node, ast.Compare):
            continue
        text = ast.unparse(node)
        if 'changed' not in text:
            continue
        if not any(isinstance(op, ast.NotEq) for op in node.ops):
            continue
        try:
            right = ast.literal_eval(node.comparators[-1])
        except (ValueError, SyntaxError):
            continue
        if isinstance(right, (list, tuple)):
            return list(right)
    return None


def _contradictions(text):
    if not isinstance(text, str):
        return []
    low = text.lower()
    hits = [phrase for phrase in CONTRADICTION_PHRASES if phrase in low]
    if 'UNKNOWN' in text:
        hits.append('UNKNOWN')
    return hits


def _is_dated(text):
    if not isinstance(text, str):
        return False
    return bool(ISO_DATE_RE.search(text) or COMPACT_DATE_RE.search(text))


CORPUS_DOCSTRINGS = {
    name: (ast.get_docstring(_tree(name)) or '') for name in SCRIPT_NAMES
}


def _discussed(row_id, dimension):
    """True when a corpus docstring explicitly discusses this cell."""
    for doc in CORPUS_DOCSTRINGS.values():
        pattern = (re.escape(row_id) + r'.{0,200}?' + re.escape(dimension))
        if re.search(pattern, doc, re.IGNORECASE | re.DOTALL):
            return True
    return False


# --------------------------------------------------------------------------
# payload shape
# --------------------------------------------------------------------------
class TestPayloadShape:
    def test_all_six_scripts_parse(self):
        for name in SCRIPT_NAMES:
            assert (SCRIPTS_DIR / name).is_file(), name
            assert _tree(name).body, name

    def test_no_apply_script_was_imported(self):
        for name in SCRIPT_NAMES:
            assert name[:-3] not in sys.modules, name

    def test_module_level_mutators_have_no_main_guard(self):
        for name in MODULE_LEVEL_MUTATORS:
            assert "if __name__" not in _source(name), name

    def test_guarded_scripts_have_a_main_guard(self):
        for name in SCRIPT_NAMES:
            if name not in MODULE_LEVEL_MUTATORS:
                assert "if __name__" in _source(name), name

    def test_each_script_declares_a_payload_carrier(self):
        for name in SCRIPT_NAMES:
            carriers = _carriers(name)
            assert carriers or _inline_cells(name), name

    def test_carrier_keys_are_non_empty_strings(self):
        for name in SCRIPT_NAMES:
            for carrier, value in _carriers(name).items():
                keys = list(value) if isinstance(value, dict) else value
                for key in keys:
                    if isinstance(key, tuple):
                        parts = key
                    else:
                        parts = (key,)
                    for part in parts:
                        assert isinstance(part, str) and part.strip(), (
                            name, carrier, key)

    def test_a1a2_corrections_are_row_dimension_pairs(self):
        corrections = _carriers(A1A2)['CORRECTIONS']
        assert sorted(corrections) == [('A1', 'Usability'), ('A2', 'Assurance')]
        for row_id, dimension in corrections:
            assert row_id in COCKPIT_ROW_IDS
            assert dimension in DIMENSIONS

    def test_every_cell_payload_names_verdict_source_and_note(self):
        for name in SCRIPT_NAMES:
            for key, cell in _cell_payloads(name).items():
                assert 'verdict' in cell, (name, key)
                assert cell['verdict'] in VERDICTS, (name, key, cell['verdict'])
                assert cell.get('note'), (name, key)
                assert cell.get('source'), (name, key)

    def test_every_correction_spec_names_a_verdict_and_an_addendum(self):
        for name in SCRIPT_NAMES:
            for key, spec in _correction_payloads(name).items():
                assert 'verdict' in spec, (name, key)
                assert spec['verdict'] in VERDICTS, (name, key)
                assert spec.get('note_addendum'), (name, key)

    def test_cell_notes_are_substantive(self):
        for name in SCRIPT_NAMES:
            for key, cell in _cell_payloads(name).items():
                assert len(cell.get('note', '')) >= 60, (name, key)

    def test_cell_sources_name_a_real_report(self):
        for name in SCRIPT_NAMES:
            for key, cell in _cell_payloads(name).items():
                source = cell['source']
                assert source.strip(), (name, key)
                assert '.json' in source or '.md' in source, (name, key, source)

    def test_scripts_only_write_the_dossier(self):
        for name in SCRIPT_NAMES:
            for target in re.findall(r"(\w+)\.write_text\(", _source(name)):
                assert target == 'DOSSIER', (name, target)

    def test_every_script_points_at_the_same_dossier(self):
        for name in SCRIPT_NAMES:
            assert 'reports/state-forward-v1/dossier.json' in _source(name), name


# --------------------------------------------------------------------------
# citability
# --------------------------------------------------------------------------
class TestCitability:
    def test_each_script_declares_a_dated_citation_anchor(self):
        for name in SCRIPT_NAMES:
            anchors = list(_timestamp_constants(name).values())
            anchors += [v for v in _source_constants(name).values() if _is_dated(v)]
            assert anchors, name

    def test_timestamp_constants_are_iso_8601(self):
        for name in SCRIPT_NAMES:
            for key, value in _timestamp_constants(name).items():
                assert ISO_DATETIME_RE.match(value), (name, key, value)
                parsed = _parse_iso_datetime(value)
                assert parsed.tzinfo is not None, (name, key)

    def test_source_constants_are_dated_or_point_at_a_dated_artifact(self):
        """A source locator is citable if its own path is dated, or if the
        artifact it names records when the observation was made."""
        for name in SCRIPT_NAMES:
            for key, value in _source_constants(name).items():
                if _is_dated(value):
                    continue
                artifact = ROOT / value
                assert artifact.is_file(), (name, key, value)
                body = artifact.read_text(encoding='utf-8')
                assert ISO_DATE_RE.search(body), (
                    'source %s=%s names neither a dated path nor a dated artifact'
                    % (key, value))

    def test_undated_source_constants_are_dated_by_their_artifact(self):
        """Pin the known undated locator so a rename cannot silently drop it."""
        for name in SCRIPT_NAMES:
            for key, value in _source_constants(name).items():
                if _is_dated(value):
                    continue
                artifact = ROOT / value
                observed = json.loads(artifact.read_text(encoding='utf-8'))
                assert 'observed_at' in observed, (name, key, value)
                assert ISO_DATETIME_RE.match(observed['observed_at']), (
                    name, key, observed['observed_at'])

    def test_every_cell_payload_is_dated(self):
        for name in SCRIPT_NAMES:
            dated_sources = {
                v for v in _source_constants(name).values() if _is_dated(v)
            }
            for key, cell in _cell_payloads(name).items():
                note = cell.get('note', '')
                source = cell.get('source', '')
                dated = (
                    _is_dated(note)
                    or _is_dated(source)
                    or any(cited in source for cited in dated_sources)
                )
                assert dated, (name, key)

    def test_every_correction_spec_is_dated(self):
        for name in SCRIPT_NAMES:
            for key, spec in _correction_payloads(name).items():
                assert _is_dated(spec['note_addendum']), (name, key)

    def test_note_only_payloads_are_dated_through_their_source(self):
        for name in SCRIPT_NAMES:
            note_only = _note_map_payloads(name)
            if not note_only:
                continue
            assigned = SOURCE_KEY_RE.findall(_source(name))
            constants = _source_constants(name)
            dated = {v for v in constants.values() if _is_dated(v)}
            assert assigned, name
            assert any(name_of in constants and constants[name_of] in dated
                       for name_of in assigned), name

    def test_a1a2_addendum_uses_the_correction_timestamp(self):
        stamp = _timestamp_constants(A1A2)['CORRECTED_AT']
        for key, spec in _correction_payloads(A1A2).items():
            addendum = spec['note_addendum']
            assert 'CORRECTED' in addendum, key
            assert stamp in addendum, (key, stamp)

    def test_a1a2_writes_the_timestamp_into_the_cell(self):
        stamp = _timestamp_constants(A1A2)['CORRECTED_AT']
        assert "cell['corrected_at'] = CORRECTED_AT" in _source(A1A2)
        assert stamp == '2026-10-28T09:20:00Z'

    def test_publication_and_post_merge_timestamp_their_observation(self):
        assert _timestamp_constants(PUBLICATION)['NOW'] == '2026-10-25T01:45:00+00:00'
        assert _timestamp_constants(POST_MERGE)['NOW'] == '2026-10-22T03:05:00+00:00'


# --------------------------------------------------------------------------
# no PASS contradicted by its own note
# --------------------------------------------------------------------------
class TestNoSelfContradictingPass:
    def _contradicting_passes(self):
        found = []
        for name in SCRIPT_NAMES:
            for key, cell in _cell_payloads(name).items():
                if cell.get('verdict') != 'PASS':
                    continue
                hits = _contradictions(cell.get('note', ''))
                if hits:
                    found.append((name, key, hits))
        return found

    def test_the_contradiction_detector_finds_the_known_defect(self):
        found = self._contradicting_passes()
        assert found, 'expected the A1/A2 PASS-vs-note contradiction to be detectable'
        keys = {key for _, key, _ in found}
        assert ('A1', 'Usability') in keys, keys
        assert ('A2', 'Validation') in keys, keys

    def test_no_contradicting_pass_is_silently_accepted(self):
        corrections = _correction_payloads(A1A2)
        for script, key, hits in self._contradicting_passes():
            downgraded = key in corrections
            discussed = _discussed(key[0], key[1])
            assert downgraded or discussed, (
                'PASS at %s.%s contradicts its own note (%s) and is neither '
                'downgraded by apply_a1a2 nor discussed in the corpus'
                % (key[0], key[1], ', '.join(hits))
            )

    def test_contradicted_cells_are_downgraded_by_apply_a1a2(self):
        corrections = _correction_payloads(A1A2)
        for script, key, hits in self._contradicting_passes():
            if key == ('A1', 'Usability'):
                assert key in corrections, (script, key, hits)
                assert corrections[key]['verdict'] == 'UNKNOWN'

    def test_a1a2_correction_targets_are_downgrades(self):
        for key, spec in _correction_payloads(A1A2).items():
            assert spec['verdict'] == 'UNKNOWN', key

    def test_a1a2_docstring_names_both_corrected_cells(self):
        doc = CORPUS_DOCSTRINGS[A1A2]
        assert 'A1 Usability' in doc
        assert 'A2 Assurance' in doc

    def test_a1a2_docstring_justifies_the_retained_passes(self):
        doc = CORPUS_DOCSTRINGS[A1A2]
        assert re.search(r'A2.{0,200}?Validation', doc, re.DOTALL)
        assert 'they stand' in doc

    def test_live_dossier_has_no_undiscussed_contradicting_pass(self):
        doc = _dossier()
        for row_id, row in _rows(doc).items():
            for dimension, cell in row['cells'].items():
                if cell.get('verdict') != 'PASS':
                    continue
                hits = _contradictions(cell.get('note', ''))
                if not hits:
                    continue
                assert _discussed(row_id, dimension), (
                    'live %s.%s PASS contradicts its own note (%s)'
                    % (row_id, dimension, ', '.join(hits))
                )


# --------------------------------------------------------------------------
# live-dossier preconditions
# --------------------------------------------------------------------------
class TestLiveDossierPreconditions:
    def test_dossier_has_the_expected_top_level_shape(self):
        doc = _dossier()
        for key in ('claims', 'closeout_checks', 'events', 'links', 'owner_cockpit',
                    'sections', 'unfinished_obligations'):
            assert key in doc, key
        assert doc['sections'][16]['id'] == '16'
        assert doc['unfinished_obligations'][29]['id'] == 'O30'
        assert doc['unfinished_obligations'][32]['id'] == 'O33'
        assert doc['owner_cockpit']['rows'][20]['id'] == 'D5'

    def test_module_level_asserts_precede_the_first_mutation(self):
        for name in MODULE_LEVEL_MUTATORS:
            asserts = _module_asserts(name)
            assert asserts, name
            first_mutation = _first_mutation_line(name)
            assert first_mutation is not None, name
            assert max(node.lineno for node in asserts) < first_mutation, name

    def test_non_event_preconditions_still_hold(self):
        doc = _dossier()
        for name in MODULE_LEVEL_MUTATORS:
            for node in _module_asserts(name):
                text = _assert_text(node)
                if 'events' in text:
                    continue
                assert _assert_holds(node, doc), (name, text)

    def test_only_event_position_preconditions_may_fail(self):
        """Events legitimately grow, so only event preconditions may be stale."""
        doc = _dossier()
        for name in MODULE_LEVEL_MUTATORS:
            for node in _module_asserts(name):
                if _assert_holds(node, doc):
                    continue
                assert 'events' in _assert_text(node), (name, _assert_text(node))

    def test_a_stale_precondition_stops_the_script_before_any_write(self):
        """A failing precondition must raise, not let the script no-op."""
        for name in MODULE_LEVEL_MUTATORS:
            lines = _source(name).splitlines()
            assert_lines = [i for i, line in enumerate(lines, 1)
                            if line.strip().startswith('assert ')]
            write_lines = [i for i, line in enumerate(lines, 1)
                           if '.write_text(' in line]
            assert assert_lines and write_lines, name
            assert max(assert_lines) < min(write_lines), name

    def test_scripts_without_module_asserts_guard_their_row_set(self):
        expected = {
            AUTHORITY: ['A1', 'A2'],
            REPEATABILITY: ['W03', 'W10'],
            W01_W02: ['W01', 'W02'],
        }
        for name, rows in expected.items():
            assert _changed_guard(name) == rows, name

    def test_a1a2_guards_the_exact_set_of_cells_it_corrects(self):
        source = _source(A1A2)
        assert 'expected = sorted(' in source
        assert 'if sorted(changed) != expected:' in source

    def test_a1a2_is_idempotent(self):
        assert 'already corrected, idempotent' in _source(A1A2)

    def test_guarded_scripts_assert_their_verdicts_stay_unknown(self):
        for name in (REPEATABILITY, W01_W02):
            source = _source(name)
            assert "cell['verdict'] != 'UNKNOWN'" in source, name
            assert 'verdict changed unexpectedly' in source, name


# --------------------------------------------------------------------------
# applied state: static payloads vs the live dossier
# --------------------------------------------------------------------------
class TestAppliedState:
    def test_a1a2_corrections_are_present_in_the_live_dossier(self):
        stamp = _timestamp_constants(A1A2)['CORRECTED_AT']
        for key, spec in _correction_payloads(A1A2).items():
            cell = _cells(_dossier(), key[0])[key[1]]
            assert cell['verdict'] == 'UNKNOWN', key
            assert cell.get('corrected_at') == stamp, key
            assert cell.get('corrected_from') == 'PASS', key
            assert cell['note'].endswith(spec['note_addendum']), key

    def test_a1a2_left_the_other_a1_a2_cells_untouched(self):
        corrections = _correction_payloads(A1A2)
        doc = _dossier()
        for row_id in ('A1', 'A2'):
            for dimension, cell in _cells(doc, row_id).items():
                if (row_id, dimension) in corrections:
                    continue
                assert 'corrected_at' not in cell, (row_id, dimension)

    def test_authority_resolution_cells_match_the_live_dossier(self):
        doc = _dossier()
        corrections = _correction_payloads(A1A2)
        for key, cell in _source_map_cells(AUTHORITY).items():
            live = _cells(doc, key[0])[key[1]]
            if key in corrections:
                assert live['note'].startswith(cell['note']), key
                assert live['verdict'] == 'UNKNOWN', key
            else:
                assert live['note'] == cell['note'], key
                assert live['verdict'] == cell['verdict'], key
            assert live['source'] == cell['source'], key

    def test_authority_resolution_cleared_the_authority_blocks(self):
        assert _dossier()['owner_cockpit']['authority_blocks'] == []

    def test_repeatability_cells_match_the_live_dossier(self):
        doc = _dossier()
        notes = _carriers(REPEATABILITY)['W03_W10']
        receipt = _source_constants(REPEATABILITY)['RECEIPT']
        for row_id, note in notes.items():
            for dimension, cell in _cells(doc, row_id).items():
                assert cell['note'] == note, (row_id, dimension)
                assert cell['source'] == receipt, (row_id, dimension)
                assert cell['verdict'] == 'UNKNOWN', (row_id, dimension)

    def test_w01_w02_cells_match_the_live_dossier(self):
        doc = _dossier()
        note = _carriers(W01_W02)['W01_W02']['Implementation']
        inventory = _source_constants(W01_W02)['INVENTORY']
        for row_id in ('W01', 'W02'):
            for dimension, cell in _cells(doc, row_id).items():
                assert cell['note'] == note, (row_id, dimension)
                assert cell['source'] == inventory, (row_id, dimension)
                assert cell['verdict'] == 'UNKNOWN', (row_id, dimension)

    @pytest.mark.xfail(strict=False, reason=(
        'DEFECT: apply_w01_w02_findings_20261028.py maps every dimension to '
        'W01_NOTE, so W02 receives W01\'s component-inventory note and the '
        'licence/BOM findings in W02_NOTE are never written.'))
    def test_w01_w02_gives_each_row_its_own_note(self):
        doc = _dossier()
        carriers = _carriers(W01_W02)
        w01 = carriers['W01_W02']['Implementation']
        w02 = _module_str(W01_W02, 'W02_NOTE')
        assert _cells(doc, 'W02')['Implementation']['note'] == w02
        assert w01 != w02

    @pytest.mark.xfail(strict=False, reason=(
        'DEFECT: W02_NOTE is assigned but never read, so the W02 licence/BOM '
        'findings are dead text in the script.'))
    def test_w02_note_constant_is_reachable(self):
        assert _source(W01_W02).count('W02_NOTE') > 1, 'W02_NOTE is never read'

    def test_publication_is_later_than_post_merge(self):
        pub_now = _timestamp_constants(PUBLICATION)['NOW']
        merge_now = _timestamp_constants(POST_MERGE)['NOW']
        assert pub_now > merge_now

    def test_publication_d5_cells_are_the_live_ones(self):
        doc = _dossier()
        for key, cell in _inline_cells(PUBLICATION).items():
            live = _cells(doc, key[0])[key[1]]
            assert live['verdict'] == cell['verdict'], key
            assert live['note'] == cell['note'], key

    def test_post_merge_d5_cells_are_the_live_ones(self):
        overwritten = set(_inline_cells(PUBLICATION))
        doc = _dossier()
        for key, cell in _inline_cells(POST_MERGE).items():
            if key in overwritten:
                continue
            live = _cells(doc, key[0])[key[1]]
            assert live['verdict'] == cell['verdict'], key
            assert live['note'] == cell['note'], key

    def test_section16_paragraphs_carry_the_publication_text(self):
        payloads = _module_payloads(PUBLICATION)
        assert ('sections', 16, 'paragraphs') not in payloads
        paragraphs = '\n'.join(_dossier()['sections'][16]['paragraphs'])
        assert _module_str(PUBLICATION, 'new16') in paragraphs
        assert _module_str(POST_MERGE, 'new16') not in paragraphs

    def test_o30_present_behavior_carries_the_publication_text(self):
        obligation = _dossier()['unfinished_obligations'][29]
        assert obligation['id'] == 'O30'
        assert _module_str(PUBLICATION, 'new_o30_present') in obligation['present_behavior']
        assert _module_str(POST_MERGE, 'new_o30_present') not in obligation['present_behavior']

    def test_publication_links_and_event_are_present(self):
        doc = _dossier()
        labels = [link['label'] for link in doc['links']]
        assert 'Registry packaging publication verification receipt (v1.2.9)' in labels
        assert 'Registry kit packaging repair PR 694 (MERGED at observation)' in labels
        event_ids = [event['event_id'] for event in doc['events']]
        assert 'browser-sfd-20261025T0145Z-E10' in event_ids
        event = doc['events'][event_ids.index('browser-sfd-20261025T0145Z-E10')]
        assert event['observation']['observed_at'] == _timestamp_constants(
            PUBLICATION)['NOW']
        assert event['ingested_at'] == _timestamp_constants(PUBLICATION)['NOW']

    def test_closeout_check_reasons_carry_the_latest_text(self):
        """The publication script (2026-10-25) post-dates post-merge (2026-10-22),
        so the publication text is the one that must be live."""
        payloads = _module_payloads(PUBLICATION)
        path = ('closeout_checks', 'packaging_repair_is_not_product_completion',
                'reason')
        assert path in payloads, sorted(payloads)
        checks = {check['name']: check
                  for check in _dossier()['closeout_checks']}
        live = checks['packaging_repair_is_not_product_completion']['reason']
        assert live == payloads[path]
        assert 'published-release status is a live external fact' in live
