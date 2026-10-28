import { createHash, randomUUID } from 'node:crypto';
export const tokenHash = token => createHash('sha256').update(token).digest('hex');
export function fail(status, code, message, details={}) {
  return {status, body:{code,message,request_id:randomUUID(),retryable:status===503,details}};
}
