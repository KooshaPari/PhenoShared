export interface CaptureHandoff {version:1;url:string;title:string;variant:string;source:'extension'}
export function parseHandoff(hash:string):CaptureHandoff|null {
 if(!hash.startsWith('#capture='))return null;
 if(hash.length>7000)throw new Error('Capture exceeds the input budget.');
 let x:unknown;try{x=JSON.parse(decodeURIComponent(hash.slice(9)));}catch{throw new Error('Invalid capture payload.');}
 if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Invalid capture.');
 const p=x as Record<string,unknown>;
 if(Object.keys(p).some(k=>!['version','url','title','variant','source'].includes(k))||p.version!==1||p.source!=='extension'||typeof p.url!=='string'||p.url.length>4096||typeof p.title!=='string'||p.title.length>160||typeof p.variant!=='string'||p.variant.length>200)throw new Error('Unsupported capture fields.');
 const u=new URL(p.url);if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443')||['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.hostname.endsWith('.local'))throw new Error('Unsupported capture destination.');
 return p as unknown as CaptureHandoff;
}
