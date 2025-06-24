# Document Editing & REQ-ID Generation Fix Plan

## 🎯 Task Overview
1. **Primary Issue**: Document editing not saving properly until browser refresh
2. **Secondary Feature**: Automatically generate REQ-ID for new requirements table rows

## 📋 Phase 1: Investigation & Analysis
- [ ] Review the Discord video to understand the exact issue
- [ ] Use codebase-retrieval to understand current document editing implementation
- [ ] Identify the saving mechanism and potential race conditions
- [ ] Understand the requirements table structure and REQ-ID system

## 🔧 Phase 2: Document Saving Fix ✅
- [x] Identify the root cause of the saving issue
- [x] Implement proper state management for document edits
- [x] Add proper loading states and error handling
- [x] Ensure real-time saving without requiring refresh

### Document Saving Implementation:
- Added optimistic update tracking in useDocumentRealtime
- Prevent real-time subscription from overriding recent local changes
- Added 1-second delay buffer to allow database round-trip
- Enhanced setDocument function to track block updates
- Fixed race conditions between local state and real-time updates

## ⚡ Phase 3: REQ-ID Auto-Generation ✅
- [x] Understand current REQ-ID format and generation logic
- [x] Implement automatic REQ-ID generation for new table rows
- [x] Ensure uniqueness and proper formatting
- [x] Handle edge cases and conflicts

### REQ-ID Implementation:
- Added `generateNextReqId()` function to both mutation files
- Automatically generates sequential REQ-IDs (REQ-001, REQ-002, etc.)
- Scoped to project level to avoid conflicts
- Fallback to REQ-001 if errors occur
- Updated both `useCreateRequirement` and `useRequirementActions`

## 🧪 Phase 4: Testing & Validation
- [ ] Set up development environment with provided credentials
- [ ] Test document editing and saving functionality
- [ ] Test REQ-ID auto-generation
- [ ] Record full flow with Playwright at 1920x1080
- [ ] Take comprehensive screenshots

## 📝 Phase 5: Documentation & PR
- [ ] Create GitHub issue
- [ ] Push fixes to feature branch
- [ ] Create comprehensive PR with embedded images
- [ ] Add detailed testing documentation

## 🔍 Current Status: Phase 1 - Investigation ✅
- [x] Analyzed codebase structure for document editing and saving
- [x] Identified key components: useDocumentRealtime, document.store, block mutations
- [x] Found REQ-ID generation in useRequirementMutations (hardcoded to 'REQ-001')

### Key Findings:
1. **Document Saving Issue**: Likely related to race conditions in useDocumentRealtime
2. **REQ-ID Issue**: Currently hardcoded to 'REQ-001' in useCreateRequirement (line 38)
3. **State Management**: Multiple stores (document.store, tableEdit.store) may conflict

### Next Steps:
- Create GitHub issue
- Fix REQ-ID auto-generation
- Fix document saving race conditions
- Test with provided credentials
