export function parseMinor(text, maximum=Number.MAX_SAFE_INTEGER) {
 const value=text.trim();if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw new Error('Enter a known value with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),minor=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(minor)||minor<0||minor>maximum)throw new Error('The entered value is outside the supported range.');
 return minor;
}
export function reminderDays(text){
 if(!text.trim())return [];
 const tokens=text.split(',').map(x=>x.trim());if(tokens.length>10||tokens.some(x=>!/^\d+$/.test(x)))throw new Error('Use at most 10 comma-separated reminder days.');
 const days=tokens.map(Number);if(days.some(x=>!Number.isInteger(x)||x<0||x>365)||new Set(days).size!==days.length)throw new Error('Reminder days must be unique whole numbers from 0 to 365.');
 return days;
}
export function expiryValue(draft,original){
 if(draft.precision==='unknown')return {precision:'unknown',instant:null,date:null,timezone:null,timezone_assumed:false};
 if(draft.precision==='instant'&&original?.expiry.precision==='instant')return original.expiry;
 if(draft.precision!=='date'||!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||!Number.isFinite(Date.parse(draft.date))||new Date(draft.date).toISOString().slice(0,10)!==draft.date)throw new Error('Choose a valid expiry date.');
 try{new Intl.DateTimeFormat('en-US',{timeZone:draft.timezone});}catch{throw new Error('Choose a valid named expiry timezone.');}
 return {precision:'date',instant:null,date:draft.date,timezone:draft.timezone,timezone_assumed:false};
}
export function walletDraft(item){
 return {retailer:item?.retailer_id||'',kind:item?.kind||'promotional_credit',primary:item?.primary_value||'amount',value:item?.amount?(item.amount.amount_minor/100).toFixed(2):'',percent:item?.percent_bps?(item.percent_bps/100).toString():'',status:item?.status||'active',origin:item?.value_origin||'unknown',days:(item?.reminder_days||[]).join(', '),muted:item?.muted||false,precision:item?.expiry.precision||'unknown',date:item?.expiry.date||'',timezone:item?.expiry.timezone||'',notes:item?.terms.redemption_notes||''};
}
function percentValue(text){const value=parseMinor(text,10000);if(value<1)throw new Error('Percentage must be greater than zero and at most 100.');return value;}
export function walletBody(draft,original){
 if([...draft.notes].length>5000)throw new Error('Redemption notes must be 5,000 characters or fewer. Your draft is still here.');
 const common={status:draft.status,value_origin:draft.origin,reminder_days:reminderDays(draft.days),muted:draft.muted,expiry:expiryValue(draft,original),terms:{...(original?.terms||{original_text:'',minimum_spend:null,exclusions:[],stackability:'unknown',channel:'unknown'}),redemption_notes:draft.notes}};
 if(original)return {...common,expected_version:original.version,...(original.primary_value==='amount'?{amount:{amount_minor:parseMinor(draft.value),currency:original.amount.currency}}:{}),...(original.primary_value==='percent'?{percent_bps:percentValue(draft.percent)}:{})};
 if(!draft.retailer)throw new Error('Choose the retailer for this item.');
 const primary=draft.kind==='percentage_coupon'?'percent':'amount';
 return {...common,retailer_id:draft.retailer,kind:draft.kind,primary_value:primary,amount:primary==='amount'?{amount_minor:parseMinor(draft.value),currency:'USD'}:null,percent_bps:primary==='percent'?percentValue(draft.percent):null,code:null,source:'user_entered'};
}

