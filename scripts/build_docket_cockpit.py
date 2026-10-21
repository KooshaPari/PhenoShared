"""Owner four-dimensional projection; formal SFD schema is unchanged."""
import collections
import json

GLYPHS = {'PASS': 'P', 'FAIL': 'F', 'NOT_RUN': '-', 'UNKNOWN': '?',
          'STALE': 'S', 'BLOCKED': 'B', 'NOT_APPLICABLE': 'N', '?': '?'}


def render_cockpit(dossier, base):
    view = dict(dossier['owner_cockpit'])
    counts = {dim: collections.Counter() for dim in view['dimensions']}
    lines = ['Owner-held intent x dimension tree',
             'P PASS; F FAIL; - NOT_RUN; ? UNKNOWN; S STALE; B BLOCKED; N NOT_APPLICABLE',
             'Generated: ' + view['generated_at_utc'],
             'Full mature goals and bounded witnesses never transfer credit.', '']
    rowblocks = []
    for row in view['rows']:
        block = [row['id'] + ' ' + row['intent']]
        for dim in view['dimensions']:
            cell = row['cells'][dim]
            verdict = cell['verdict']
            assert verdict in GLYPHS
            if verdict not in ('UNKNOWN', '?'):
                assert cell['source'], (row['id'], dim)
            counts[dim][verdict] += 1
            citation = ' [' + row['id'] + ':' + dim[:1] + ']' if cell['source'] else ''
            block.append('  +-- ' + dim + ': ' + GLYPHS[verdict] + citation)
        rowblocks.append(block)
        lines += block + ['']
    view['verdict_counts'] = {k: dict(v) for k, v in counts.items()}
    (base / 'verdict-tree.json').write_text(json.dumps(view, indent=2) + '\n')
    md = ['# Owner-held four-dimension verdict tree', '', '```text'] + lines + ['```', '', '## Evidence cells', '']
    for row in view['rows']:
        for dim, cell in row['cells'].items():
            if cell['source']:
                md.append('- ' + row['id'] + ':' + dim[:1] + ': ' + cell['source'] + ' - ' + (cell['note'] or ''))
    md += ['', '## Counts by dimension (never percentages)', '', '```json', json.dumps(view['verdict_counts'], indent=2), '```', '', '## Cheapest unknowns', '']
    md += ['- ' + x['cell'] + ': ' + x['action'] for x in view['cheapest_unknowns']]
    md += ['', '## Authority blocks', ''] + ['- ' + x for x in view['authority_blocks']]
    (base / 'VERDICT-TREE.md').write_text('\n'.join(md) + '\n')
    sections = []
    for number, start in enumerate(range(0, len(rowblocks), 8), 19):
        blocks = rowblocks[start:start + 8]
        sections.append({'id': str(number), 'title': str(number) + ' / Four-dimension owner tree',
                         'paragraphs': ['P PASS; F FAIL; - NOT_RUN; ? UNKNOWN; S STALE; B BLOCKED; N NOT_APPLICABLE. Cell citations resolve in section23 and VERDICT-TREE.md. Full mature goals remain UNKNOWN; bounded witnesses do not confer whole-product credit.'],
                         'diagram': '\n\n'.join('\n'.join(b) for b in blocks)})
    citations = []
    for row in view['rows']:
        # A row's cells may cite overlapping source sets. The citation column
        # lists the union, so a path cited by several cells appears once.
        tokens = []
        for cell in row['cells'].values():
            for token in (cell['source'] or '').split(';'):
                token = token.strip()
                if token and token not in tokens:
                    tokens.append(token)
        if tokens:
            citations.append([row['id'] + ':I/U/V/A', '; '.join(sorted(tokens)), next(c['note'] for c in row['cells'].values() if c['source'])])
    sections.append({'id': '23', 'title': '23 / Owner tree counts, witnesses and authority',
                     'paragraphs': ['Generated from dossier.json owner_cockpit at ' + view['generated_at_utc'],
                                    'Every cited cell points to its row source below; UNKNOWN cells grant no credit. Counts are observations, never completion percentages.'] +
                                   ['Cheapest unknown ' + x['cell'] + ': ' + x['action'] for x in view['cheapest_unknowns']] + view['authority_blocks'],
                     'tables': [{'columns': ['Dimension', 'Verdict counts'], 'rows': [[k, json.dumps(dict(v), sort_keys=True)] for k, v in counts.items()], 'widths': [1, 4]},
                                {'columns': ['Cell keys', 'Source', 'Scope / limit'], 'rows': citations, 'widths': [1, 2.7, 3]}]})
    return sections
