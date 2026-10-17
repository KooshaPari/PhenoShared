import { createCipheriv, createDecipheriv, randomBytes, createHmac } from 'node:crypto';
// Inject a provisioned key. No generated/default production key or disk secret.
// This local AES-GCM adapter is not a KMS/rotation/backup qualification.
export function encryptionAdapter(key,keyId='core-v1') {
  if(!Buffer.isBuffer(key)||key.length!==32||!/^[A-Za-z0-9_-]{1,64}$/.test(keyId))throw new Error('Invalid encryption configuration');
  const material=Buffer.from(key);
  return {
    keyId,
    fingerprint(value,context){return createHmac('sha256',material).update('wallet-command-v1\0'+context+'\0'+value).digest('hex');},
    seal(value,context){
      const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',material,nonce);
      cipher.setAAD(Buffer.from(context));
      const ciphertext=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
      return Buffer.from(JSON.stringify({v:1,keyId,nonce:nonce.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')}));
    },
    open(envelope,context){
      const value=JSON.parse(Buffer.from(envelope).toString('utf8'));
      if(value.v!==1||value.keyId!==keyId)throw new Error('Unsupported encryption envelope');
      const nonce=Buffer.from(value.nonce,'base64'),tag=Buffer.from(value.tag,'base64');
      if(nonce.length!==12||tag.length!==16)throw new Error('Invalid encryption envelope');
      const decipher=createDecipheriv('aes-256-gcm',material,nonce,{authTagLength:16});
      decipher.setAAD(Buffer.from(context));decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(Buffer.from(value.ciphertext,'base64')),decipher.final()]).toString('utf8');
    }
  };
}
