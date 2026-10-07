/* Pure transport contract; shared tests run without any browser permissions. */
(function(root){'use strict';
function originOf(raw){const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443')||u.pathname!=='/'||u.search||u.hash||!u.hostname.includes('.')||u.hostname.endsWith('.local'))throw Error('Use only the HTTPS origin of your deployed app, with no path, credentials or query.');return u.origin;}
function productURL(raw){const u=new URL(raw);if(raw.length>4096||u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443'))throw Error('A public HTTPS product URL is required.');if(/^(localhost|127\.|\[::1\])/.test(u.hostname)||u.hostname.endsWith('.local'))throw Error('Private destinations are not capture targets.');for(const key of [...u.searchParams.keys()])if(/token|session|auth|password|secret|email|address|coupon|code|key|signature/i.test(key))u.searchParams.delete(key);u.hash='';return u.href;}
function payload(fields){const x={version:1,url:productURL(fields.url),title:String(fields.title||'').trim().slice(0,160),variant:String(fields.variant||'').trim().slice(0,200),source:'extension'};if(!x.title)throw Error('Add a title before sending.');return x;}
function handoff(origin,fields){const u=originOf(origin)+'/#capture='+encodeURIComponent(JSON.stringify(payload(fields)));if(u.length>7000)throw Error('Capture is too large.');return u;}
const api={originOf,productURL,payload,handoff};if(typeof module!=='undefined')module.exports=api;else root.ShoppingHomeCapture=api;
})(globalThis);
