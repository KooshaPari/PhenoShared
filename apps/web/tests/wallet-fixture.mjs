import {testEnvironment} from '../../../services/core/tests/support.mjs';
import {runWalletReminders} from '../../../services/worker/wallet.mjs';
import {enqueueEpisode} from '../../../services/worker/alerts.mjs';
export async function walletEnvironment(){
 const env=await testEnvironment({actors:['alice','bob','anonymous'],clock:new Date().toISOString(),sources:[{id:'wallet-source',retailer:'Synthetic Wallet Retailer'}],watches:[],wallet:[]},undefined,{workers:true});
 const walletAdapter={transaction:fn=>env.workerAdapter.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_wallet_worker');return fn(tx);})};
 return {...env,async queueReminder(walletId){return runWalletReminders(walletAdapter,{ownerId:env.id('alice'),walletId,now:new Date().toISOString().slice(0,10)+'T12:00:00Z',enqueue:enqueueEpisode});}};
}
export function dueExpiry(){return new Date(Date.now()+2*86400000).toISOString().slice(0,10);}
