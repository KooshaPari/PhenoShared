# Complete Implementation Checklist - All Phases

**Status**: Ready to implement NOW  
**Total Duration**: 28-36 hours over 3-4 weeks  
**Expected Outcome**: +40-50% overall accuracy, production-grade RAG

---

## 🚀 Quick Start (5 minutes)

1. Read this checklist
2. Get API keys (Cerebras, Together.ai, Voyage, Jina)
3. Start with Phase 1, Step 1A (LLM client)
4. Complete checklist items sequentially

---

## 📋 PHASE 1: QUICK WINS (Week 1) - 10-15 Hours

### Step 1A: Multi-Provider LLM Client (2-3 hours)

**Objective**: Deploy Cerebras + GPT-OSS-120B with failover

- [ ] **Prerequisite**: Get API keys
  - [ ] Cerebras: https://www.cerebras.ai/pricing
  - [ ] Together.ai: https://www.together.ai
  
- [ ] **Copy files**:
  - [ ] `backend/llm_provider.py` (360 lines - READY)
  - [ ] `backend/tests/test_llm_provider.py` (320 lines - READY)

- [ ] **Update `backend/config.py`**:
  - [ ] Add Cerebras config (10 lines)
  - [ ] Add Together.ai config (6 lines)
  - [ ] Add provider selection config (3 lines)
  - [ ] Follow `PHASE1_CODE_CHANGES.md` Section 1

- [ ] **Update `backend/main.py`**:
  - [ ] Import MultiProviderLLMClient
  - [ ] Replace lines 154-160 with new initialization
  - [ ] Add to app.state
  - [ ] Follow `PHASE1_CODE_CHANGES.md` Section 2

- [ ] **Update `.env`**:
  - [ ] Add CEREBRAS_API_KEY
  - [ ] Add TOGETHER_API_KEY
  - [ ] Set PRIMARY_LLM_PROVIDER=cerebras
  - [ ] Follow `PHASE1_CODE_CHANGES.md` Env section

- [ ] **Test locally**:
  ```bash
  pytest backend/tests/test_llm_provider.py -v
  python test_llm_manually.py
  ```

- [ ] **Verify**:
  - [ ] All tests pass
  - [ ] Cost tracking shows prices
  - [ ] Failover works (test with invalid key)

---

### Step 1B: Voyage 3.5 Embeddings (2-3 hours)

**Objective**: Replace Gemini with Voyage (+8% accuracy, -67% vector DB)

- [ ] **Prerequisite**: Get Voyage API key
  - [ ] Sign up: https://voyageai.com
  - [ ] Get `VOYAGE_API_KEY`

- [ ] **Create `backend/voyage_embeddings.py`**:
  - [ ] Copy implementation from `COMPLETE_IMPLEMENTATION_GUIDE.md` Step 1B
  - [ ] Test import: `from voyage_embeddings import EmbeddingClient`

- [ ] **Update `backend/config.py`**:
  - [ ] Add VOYAGE_API_KEY config
  - [ ] Add EMBEDDING_MODEL = "voyage-3.5"
  - [ ] Add EMBEDDING_DIMENSIONS = 1024

- [ ] **Update `backend/main.py`**:
  - [ ] Import EmbeddingClient
  - [ ] Initialize embedding_client
  - [ ] Add to app.state

- [ ] **Update `.env`**:
  - [ ] Add VOYAGE_API_KEY=pa-xxxxx

- [ ] **Re-ingest embeddings**:
  - [ ] Create `scripts/reingest_with_voyage.py`
  - [ ] Run: `python scripts/reingest_with_voyage.py`
  - [ ] Verify: Check vector DB dimension (should be 1024 now)

- [ ] **Verify**:
  - [ ] Embeddings are 1,024 dimensions
  - [ ] Vector DB size reduced by 67%
  - [ ] Chat endpoint works with new embeddings

---

### Step 1C: Voyage Rerank v2.5 (4-6 hours)

**Objective**: Replace Claude reranking with Voyage (+20-35% accuracy, same cost)

- [ ] **Create `backend/voyage_reranker.py`**:
  - [ ] Copy implementation from `COMPLETE_IMPLEMENTATION_GUIDE.md` Step 1C
  - [ ] Test import: `from voyage_reranker import VoyageReranker`

- [ ] **Update `backend/reranking.py`**:
  - [ ] Backup old file: `cp backend/reranking.py backend/reranking.py.bak`
  - [ ] Replace with Voyage-based implementation
  - [ ] Maintain function signatures for compatibility

- [ ] **Update `backend/main.py`**:
  - [ ] Import VoyageReranker
  - [ ] Initialize reranker
  - [ ] Add to app.state

- [ ] **Update code calling reranking**:
  - [ ] Search for `rerank_documents` calls
  - [ ] Update to pass reranker to function
  - [ ] Test that reranking works

- [ ] **Test**:
  ```bash
  pytest backend/tests/test_reranking.py -v
  ```

- [ ] **Verify**:
  - [ ] Reranking works with new Voyage API
  - [ ] Response quality improved
  - [ ] Cost stays same (~$0.05/query)

---

### Step 1D: Evaluation Metrics (4-6 hours)

**Objective**: Measure NDCG, MRR, Precision@K to track improvements

- [ ] **Create `backend/evaluation_metrics.py`**:
  - [ ] Copy implementation from `COMPLETE_IMPLEMENTATION_GUIDE.md` Step 1D
  - [ ] Test import: `from evaluation_metrics import MetricsCalculator, EvaluationTracker`

- [ ] **Create `backend/tests/test_evaluation_metrics.py`**:
  - [ ] Test NDCG calculation
  - [ ] Test MRR calculation
  - [ ] Test Precision/Recall calculation

- [ ] **Update `backend/main.py`**:
  - [ ] Import EvaluationTracker
  - [ ] Initialize tracker
  - [ ] Add to app.state

- [ ] **Update chat endpoint**:
  - [ ] After retrieving docs, call: `metrics = tracker.track_query(...)`
  - [ ] Add metrics to response

- [ ] **Create evaluation dataset**:
  - [ ] Document 10-20 test queries
  - [ ] Manually label relevant documents for each
  - [ ] Save as `tests/eval_dataset.json`

- [ ] **Test metrics**:
  ```bash
  pytest backend/tests/test_evaluation_metrics.py -v
  ```

- [ ] **Get baseline**:
  - [ ] Run evaluation on test queries
  - [ ] Document baseline NDCG@3, MRR scores
  - [ ] Example: NDCG: 0.65, MRR: 0.70

---

### Phase 1 Summary

- [ ] **Completion check**:
  - [ ] All tests pass: `pytest backend/tests/ -v`
  - [ ] Chat endpoint works: Test with curl
  - [ ] Cost tracking enabled
  - [ ] Metrics tracked for all queries
  - [ ] Baseline metrics documented

- [ ] **Documentation**:
  - [ ] Record baseline NDCG@3, MRR, P@3, R@3
  - [ ] Update `backend/DEPLOYMENT_LOG.md` with Phase 1 metrics
  - [ ] Commit changes: `git commit -m "Phase 1: Voyage embeddings + reranking + metrics"`

- [ ] **Expected improvement**: +25% accuracy
  - [ ] Baseline NDCG: ~0.65
  - [ ] After Phase 1: ~0.81

---

## 📋 PHASE 2: RECALL OPTIMIZATION (Week 2-3) - 12-16 Hours

### Step 2A: Hybrid Search with BM25 (8-10 hours)

**Objective**: Add keyword search to complement semantic search

- [ ] **Setup Elasticsearch**:
  - [ ] Install: Docker or local
  - [ ] Test: `curl http://localhost:9200` returns JSON
  - [ ] Verify connection in Python

- [ ] **Create `backend/bm25_search.py`**:
  - [ ] Copy from `PHASE_2_3_IMPLEMENTATION.md` Step 2A
  - [ ] Test import: `from bm25_search import BM25Searcher`
  - [ ] Test index creation

- [ ] **Create `backend/retrieval_fusion.py`**:
  - [ ] Copy from `PHASE_2_3_IMPLEMENTATION.md`
  - [ ] Test import: `from retrieval_fusion import RetrievalFusion`
  - [ ] Test RRF calculation

- [ ] **Index existing documents**:
  - [ ] Create script to extract all docs from Supabase
  - [ ] Index to Elasticsearch: `bm25.index_documents(docs)`
  - [ ] Verify: `curl 'localhost:9200/4sgm_documents/_search?pretty'`

- [ ] **Update RAG pipeline**:
  - [ ] Add `async def hybrid_search()`  in main RAG class
  - [ ] Parallel vector + BM25 search
  - [ ] RRF fusion of results
  - [ ] Optional Voyage reranking

- [ ] **Update main.py**:
  - [ ] Initialize BM25Searcher
  - [ ] Add to app.state

- [ ] **Test**:
  ```bash
  pytest backend/tests/test_bm25_search.py -v
  pytest backend/tests/test_retrieval_fusion.py -v
  ```

- [ ] **Verify**:
  - [ ] BM25 search works
  - [ ] Fusion combines results correctly
  - [ ] Recall improved (check test queries)

---

### Step 2B: Query Expansion (4-6 hours)

**Objective**: Generate semantic query variants for better recall

- [ ] **Create `backend/query_expansion.py`**:
  - [ ] Copy from `PHASE_2_3_IMPLEMENTATION.md`
  - [ ] Test import: `from query_expansion import QueryExpander`

- [ ] **Create `backend/tests/test_query_expansion.py`**:
  - [ ] Test variant generation
  - [ ] Test multi-pass search

- [ ] **Update main.py**:
  - [ ] Initialize QueryExpander with llm_client
  - [ ] Add to app.state

- [ ] **Update chat endpoint**:
  - [ ] Use query expander before search
  - [ ] Pass to `multi_pass_search()`
  - [ ] Combine results

- [ ] **Test**:
  ```bash
  pytest backend/tests/test_query_expansion.py -v
  ```

- [ ] **Verify**:
  - [ ] Variants generated
  - [ ] Multi-pass search improves recall
  - [ ] Cost +$0.001/query for variant generation

---

### Phase 2 Summary

- [ ] **Completion check**:
  - [ ] Hybrid search working
  - [ ] Query expansion working
  - [ ] All Phase 2 tests pass
  - [ ] Updated metrics show improvement

- [ ] **Measure improvement**:
  - [ ] Run evaluation on test queries
  - [ ] Compare to Phase 1 baseline
  - [ ] Expected: NDCG +15%, Recall +20%

- [ ] **Expected metrics after Phase 2**:
  - [ ] NDCG@3: ~0.90 (+38% from baseline)
  - [ ] Recall@5: ~0.85 (+55% from baseline)
  - [ ] Latency: +0.5-1.0s acceptable trade-off

- [ ] **Commit**: `git commit -m "Phase 2: Hybrid search + query expansion"`

---

## 📋 PHASE 3: ADVANCED OPTIMIZATIONS (Week 4+) - 12-16 Hours

### Step 3A: Sparse Vectors (4-6 hours)

**Objective**: Add keyword importance weighting

- [ ] **Get Jina API key**: https://jina.ai

- [ ] **Create `backend/sparse_vectors.py`**:
  - [ ] Copy from `PHASE_2_3_IMPLEMENTATION.md`
  - [ ] Test import: `from sparse_vectors import SparseVectorGenerator`

- [ ] **Integrate into search**:
  - [ ] Add sparse vector generation to document indexing
  - [ ] Add sparse vector search to hybrid pipeline
  - [ ] Combine with dense + sparse results

- [ ] **Test**:
  - [ ] Create test queries
  - [ ] Verify sparse search works
  - [ ] Check precision improvement

- [ ] **Verify**:
  - [ ] +5-10% precision improvement
  - [ ] Minimal latency impact

---

### Step 3B: Query Routing (6-8 hours)

**Objective**: Route queries intelligently - cache FAQs, fast-path lookups

- [ ] **Create `backend/query_router.py`**:
  - [ ] Copy from `PHASE_2_3_IMPLEMENTATION.md`
  - [ ] Test import: `from query_router import QueryRouter, SemanticCache`

- [ ] **Create handlers**:
  - [ ] FAQ handler: Check cache, return cached response
  - [ ] Lookup handler: Use BM25-only (fast)
  - [ ] Complex handler: Use full RAG pipeline

- [ ] **Update chat endpoint**:
  - [ ] Classify query: `router.classify_query()`
  - [ ] Route to handler
  - [ ] Cache response if FAQ

- [ ] **Test**:
  - [ ] FAQ queries return in 10ms
  - [ ] Lookup queries return in 50ms
  - [ ] Complex queries use full RAG (1-2s)

- [ ] **Verify**:
  - [ ] 50-70% of queries are FAQ/lookup
  - [ ] 10x faster response for cached queries
  - [ ] Zero additional cost for cache hits

---

### Phase 3 Summary

- [ ] **Completion check**:
  - [ ] Sparse vectors integrated
  - [ ] Query routing working
  - [ ] Semantic cache functioning
  - [ ] All tests pass

- [ ] **Final metrics**:
  - [ ] NDCG@3: ~0.95 (+46% from baseline)
  - [ ] MRR: ~0.95 (+36% from baseline)
  - [ ] Latency for FAQs: 10-50ms
  - [ ] Latency for complex: 2-3s

- [ ] **Commit**: `git commit -m "Phase 3: Sparse vectors + query routing + caching"`

---

## 🎯 DEPLOYMENT CHECKLIST

### Pre-Deployment (Staging)

- [ ] **Environment setup**:
  - [ ] All API keys in `.env.staging`
  - [ ] Elasticsearch running
  - [ ] Supabase connection verified
  - [ ] Vector DB has all documents indexed

- [ ] **Full test suite**:
  ```bash
  pytest backend/tests/ -v --cov=backend
  ```
  - [ ] All tests pass (>90% coverage)
  - [ ] No warnings or errors

- [ ] **Manual testing**:
  - [ ] Test 10+ queries from evaluation dataset
  - [ ] Verify NDCG/MRR scores
  - [ ] Check latency acceptable
  - [ ] Verify cost tracking

- [ ] **Performance baseline**:
  - [ ] Document final metrics: NDCG, MRR, P@K, R@K
  - [ ] Document latency: p50, p95, p99
  - [ ] Document costs: per-query and monthly

- [ ] **Documentation**:
  - [ ] Create `DEPLOYMENT_NOTES.md`
  - [ ] Document all changes from baseline
  - [ ] Record metrics improvements
  - [ ] List known limitations

### Staging Deployment

- [ ] **Deploy to staging**:
  ```bash
  sst deploy --stage staging
  ```

- [ ] **Monitor 24 hours**:
  - [ ] Check error rates (<0.1%)
  - [ ] Monitor latency (p95 < 3s)
  - [ ] Verify cost tracking accurate
  - [ ] Check escalation rates (3-5%)

- [ ] **Load test**:
  - [ ] 100 requests/sec for 10 minutes
  - [ ] Check latency distribution
  - [ ] Check memory/CPU usage

### Production Deployment

- [ ] **Gradual rollout**:
  - [ ] 10% traffic for 2 hours
  - [ ] 50% traffic for 4 hours
  - [ ] 100% traffic for 24+ hours monitoring

- [ ] **Monitor closely**:
  - [ ] Error rates
  - [ ] Latency distribution
  - [ ] Cost tracking
  - [ ] User escalation requests

- [ ] **Rollback plan**:
  - [ ] If errors >1%: Revert to Phase 1 stable
  - [ ] If latency p95 >5s: Optimize slow components
  - [ ] If cost >budget: Review and adjust

---

## ✅ FINAL CHECKLIST

### Implementation Complete

- [ ] Phase 1 deployed (Voyage embeddings + reranking + metrics)
- [ ] Phase 2 deployed (Hybrid search + query expansion)
- [ ] Phase 3 deployed (Sparse vectors + query routing)
- [ ] All tests passing
- [ ] Metrics documented and improved
- [ ] Costs tracked and approved

### Production Ready

- [ ] Monitoring active
- [ ] Alerting configured
- [ ] Documentation complete
- [ ] Team trained on new system
- [ ] Rollback plan in place

### Success Metrics

- [ ] NDCG@3: ≥0.90 ✅
- [ ] MRR: ≥0.90 ✅
- [ ] P@3: ≥0.85 ✅
- [ ] Latency p95: ≤3s ✅
- [ ] Error rate: <0.5% ✅
- [ ] Cost: ≤$0.10/query ✅

---

## 📚 Reference Documents

- **LLM Setup**: `PROD_LLM_CONFIG_SPEC.md`
- **Phase 1 Implementation**: `COMPLETE_IMPLEMENTATION_GUIDE.md`
- **Phase 2-3 Implementation**: `PHASE_2_3_IMPLEMENTATION.md`
- **RAG Analysis**: `ADVANCED_RAG_COMPONENTS_ANALYSIS.md`
- **Quick Reference**: `RAG_GAPS_QUICK_SUMMARY.md`

---

## 🚀 Ready to Start?

✅ All documentation complete  
✅ Code examples provided  
✅ Implementation guides written  
✅ Tests included

**Start with Phase 1, Step 1A now!**

Time estimate: 2-3 hours
Effort: Follow checklist items sequentially
Expected result: Multi-provider LLM working

Then proceed to Steps 1B, 1C, 1D to complete Phase 1.

Questions? Refer to relevant documentation files.

