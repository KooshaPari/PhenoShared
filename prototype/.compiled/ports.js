"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PreviewOnlySink = exports.DisabledLiveSource = exports.MemoryWorkspaceRepository = exports.BrowserWorkspaceRepository = void 0;
const domain_1 = require("./domain");
const state_1 = require("./state");
class BrowserWorkspaceRepository {
    load() { const raw = localStorage.getItem(state_1.STORAGE_KEY); return raw === null ? null : (0, state_1.validateState)(JSON.parse(raw)); }
    save(s) { localStorage.setItem(state_1.STORAGE_KEY, JSON.stringify(s)); }
    clear() { localStorage.removeItem(state_1.STORAGE_KEY); }
}
exports.BrowserWorkspaceRepository = BrowserWorkspaceRepository;
class MemoryWorkspaceRepository {
    state = null;
    load() { return this.state ? structuredClone(this.state) : null; }
    save(s) { this.state = structuredClone(s); }
    clear() { this.state = null; }
}
exports.MemoryWorkspaceRepository = MemoryWorkspaceRepository;
class DisabledLiveSource {
    kind = 'live';
    qualified = false;
    async acquire(_url) { throw new domain_1.ContractError('Live acquisition is disabled in this deployment profile.'); }
}
exports.DisabledLiveSource = DisabledLiveSource;
class PreviewOnlySink {
    mode = 'preview';
    async send() { throw new domain_1.ContractError('This prototype renders previews; it never sends email.'); }
}
exports.PreviewOnlySink = PreviewOnlySink;
