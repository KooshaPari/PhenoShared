import {type AppState,ContractError} from './domain';
import {STORAGE_KEY,validateState} from './state';
/** Infrastructure boundary. The demo has no account-backed implementation of this interface. */
export interface WorkspaceRepository {load():AppState|null;save(state:AppState):void;clear():void;}
export class BrowserWorkspaceRepository implements WorkspaceRepository {
 load():AppState|null {const raw=localStorage.getItem(STORAGE_KEY);return raw===null?null:validateState(JSON.parse(raw));}
 save(s:AppState):void {localStorage.setItem(STORAGE_KEY,JSON.stringify(s));}
 clear():void {localStorage.removeItem(STORAGE_KEY);}
}
export class MemoryWorkspaceRepository implements WorkspaceRepository {
 private state:AppState|null=null;
 load():AppState|null{return this.state?structuredClone(this.state):null;}
 save(s:AppState):void{this.state=structuredClone(s);}
 clear():void{this.state=null;}
}
export interface SourceCapability {kind:'fixture'|'live'; qualified:boolean;acquire(url:string):Promise<unknown>;}
export class DisabledLiveSource implements SourceCapability {
 readonly kind='live' as const;readonly qualified=false;
 async acquire(_url:string):Promise<never>{throw new ContractError('Live acquisition is disabled in this deployment profile.');}
}
export interface NotificationSink {mode:'preview'|'delivery';send():Promise<void>;}
export class PreviewOnlySink implements NotificationSink {
 readonly mode='preview' as const;
 async send():Promise<never>{throw new ContractError('This prototype renders previews; it never sends email.');}
}
