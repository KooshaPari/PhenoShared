def select_pinned_target(pages, target_id):
    if not target_id:
        raise ValueError('Pinned CLI target identity absent')
    matches=[p for p in pages if p.get('id')==target_id and p.get('type')=='page']
    if len(matches)!=1:
        raise ValueError('Pinned target absent or ambiguous')
    return matches[0]
