#!/usr/bin/env python3
"""Freeze Q5 + Q10 without network access or implied live qualification.

Exposure is a separately reviewed field, not inferred from access success. The
sampler verifies recorded constraints; it cannot certify an evaluator's assertion
that a merchant was unseen. See PROTOCOL.md for the exposure and alias review.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
from pathlib import Path
from urllib.parse import urlsplit


def sample(rows: list[dict[str, str]], curated_ids: list[str], seed: int,
           random_count: int = 10) -> dict:
    """Return a reproducible manifest; reject missing exposure/identity evidence."""
    if len(curated_ids) != 5 or len(set(curated_ids)) != 5:
        raise ValueError('Provide exactly five unique curated IDs')
    if type(random_count) is not int or random_count < 0:
        raise ValueError('random_count must be a nonnegative integer')
    if type(seed) is not int:
        raise ValueError('seed must be an integer')
    ids = [r.get('candidate_id', '') for r in rows]
    if not all(ids) or len(set(ids)) != len(ids):
        raise ValueError('Frame IDs must be nonempty and unique')
    hosts, groups = set(), set()
    for row in rows:
        if row.get('eligible') not in ('true', 'false'):
            raise ValueError('eligible must be true or false')
        if row.get('development_seen') not in ('true', 'false'):
            raise ValueError('development_seen must be explicitly reviewed true or false')
        if not row.get('exposure_evidence', '').strip():
            raise ValueError('Exposure review evidence is required even for an unseen candidate')
        group = row.get('storefront_group', '').strip().casefold()
        if not group or group in groups:
            raise ValueError('Storefront groups must be nonempty and unique; consolidate reviewed aliases')
        groups.add(group)
        uri = urlsplit(row.get('storefront_uri', ''))
        if uri.scheme not in ('https', 'http') or not uri.hostname or uri.username or uri.password:
            raise ValueError('Invalid storefront URI')
        host = uri.hostname.rstrip('.').casefold().removeprefix('www.')
        if host in hosts:
            raise ValueError('Duplicate storefront host; resolve seller scope within one candidate')
        hosts.add(host)
        if not row.get('seller_scope') or not row.get('stratum'):
            raise ValueError('Seller scope and stratum are required')
        if row['eligible'] == 'false' and not row.get('exclusion_reason'):
            raise ValueError('Excluded candidate requires a preregistered reason')
    lookup = {r['candidate_id']: r for r in rows}
    if any(i not in lookup or lookup[i]['eligible'] != 'true' for i in curated_ids):
        raise ValueError('Curated ID missing or ineligible')
    pools: dict[str, list[dict[str, str]]] = {}
    for row in sorted(rows, key=lambda x: x['candidate_id']):
        if (row['eligible'] == 'true' and row['candidate_id'] not in curated_ids
                and row['development_seen'] == 'false'):
            pools.setdefault(row['stratum'], []).append(row)
    if sum(map(len, pools.values())) < random_count:
        raise ValueError('Insufficient eligible, independently reviewed unseen frame')
    rng = random.Random(seed)
    strata = sorted(pools)
    rng.shuffle(strata)
    for stratum in strata:
        rng.shuffle(pools[stratum])
    picked = []
    while len(picked) < random_count:
        for stratum in strata:
            if pools[stratum] and len(picked) < random_count:
                picked.append(pools[stratum].pop())
    normalized = json.dumps(sorted(rows, key=lambda x: x['candidate_id']),
                            sort_keys=True, separators=(',', ':'))
    return {
        'protocol': 'SH-SPEC-001/Rev1.1/Q5+Q10',
        'seed': seed,
        'algorithm': 'sorted reviewed-unseen frame; seeded shuffle; balanced round-robin by preregistered stratum',
        'normalized_frame_sha256': hashlib.sha256(normalized.encode()).hexdigest(),
        'curated': [lookup[i] for i in curated_ids],
        'random': picked,
        'random_count': random_count,
        'development_excluded_ids': sorted(r['candidate_id'] for r in rows
                                           if r['development_seen'] == 'true'
                                           and r['candidate_id'] not in curated_ids),
        'exposure_boundary': 'Evaluator must include all F7/FS2, curated and other development exposure; aliases and seller groups are reviewed before the draw.',
        'outcomes': None,
        'status': 'sample_only_not_run',
        'failure_rule': 'Keep blocked/unavailable stores in the outcome table; no post-outcome replacement.'
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frame', type=Path)
    parser.add_argument('--curated', required=True, help='Five comma-separated IDs')
    parser.add_argument('--seed', required=True, type=int)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    with args.frame.open(newline='', encoding='utf-8') as stream:
        rows = list(csv.DictReader(stream))
    result = sample(rows, [x.strip() for x in args.curated.split(',')], args.seed)
    result['raw_frame_sha256'] = hashlib.sha256(args.frame.read_bytes()).hexdigest()
    args.output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(f'Frozen {len(result["curated"])} curated + {len(result["random"])} random stores. No live tests performed.')


if __name__ == '__main__':
    main()
