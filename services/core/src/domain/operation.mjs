// A stored state is not evidence of resource effects. Only the current
// containment command's blocked state has an implemented explanation.
export function operationProjection(row) {
  const containment=['delete_watch','delete_wallet'].includes(row.type) && row.state==='blocked';
  return {id:row.id,status:row.state,
    reason:containment?'Deletion requested. The item is hidden; permanent removal is pending.':null,
    created_at:new Date(row.created_at).toISOString()};
}
