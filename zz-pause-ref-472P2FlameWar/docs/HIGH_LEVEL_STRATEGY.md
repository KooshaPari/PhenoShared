# High-Level Implementation Strategy
## LLM-Based Social Media Flame War Mediation System

**Document Version:** 1.0
**Last Updated:** October 2025
**Authors:** Koosha Pari, James

Handles: @kooshapari (ML/Mediation), @jrpii (Data/Infra)


---

## Executive Summary

This document outlines the high-level implementation strategy for building an LLM-based flame war mediation system for Reddit. The system will automatically detect online conflicts, analyze emotional states, and generate AI-powered mediation interventions to de-escalate hostile exchanges.

### Key Objectives
1. **Detect flame wars** with >75% accuracy using LLM-based classification
2. **Analyze emotions** using valence-arousal model (Russell's Circumplex)
3. **Generate mediation** using OpenRouter API (Gemini 2.5 Pro/GPT-4)
4. **Evaluate effectiveness** through LLM-as-judge and user simulators
5. **Deliver in 30 days** with modular, scalable architecture

---

## 1. Strategic Approach

### 1.1 Core Philosophy

**Modular & Pythonic Design**
- Component-based architecture with clear interfaces
- Type hints and dataclasses throughout
- Async-first for I/O operations
- Configuration-driven for flexibility

**Research-Oriented Development**
- Emphasis on evaluation and metrics
- Experimentation framework built-in
- Reproducible results with versioning
- Academic output quality

**Pragmatic ML Engineering**
- Start simple, iterate quickly
- Use pre-trained models where possible
- Fine-tune only when necessary
- Optimize for developer velocity first, then performance

### 1.2 Technology Stack Decisions

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| **Language** | Python 3.10+ | Rich ML/NLP ecosystem, team expertise |
| **LLM API** | OpenRouter (Gemini 2.5 Pro) | Cost-effective ($0.50/1M input tokens), unified interface |
| **Reddit API** | PRAW (async) | Official Python wrapper, well-documented |
| **ML Framework** | PyTorch + Transformers | Industry standard, Hugging Face integration |
| **API Framework** | FastAPI | Modern, async, auto-documentation |
| **Database** | PostgreSQL + Redis | Relational data + caching |
| **Orchestration** | Prefect/Airflow | Workflow management for ML pipelines |
| **Experimentation** | Weights & Biases | Experiment tracking, model versioning |

### 1.3 Development Methodology

**Agile with 2-Week Sprints**
- Sprint 1 (Days 1-7): Foundation & Data
- Sprint 2 (Days 8-14): Detection & Emotion
- Sprint 3 (Days 15-21): Mediation
- Sprint 4 (Days 22-30): Evaluation & Delivery

**Test-Driven Development**
- Write tests alongside implementation
- Target >70% code coverage
- Integration tests for critical paths
- Mock external dependencies

**Continuous Integration/Deployment**
- GitHub Actions for CI/CD
- Automated testing on PRs
- Staging environment for validation
- Production deployment on release

---

## 2. System Architecture Overview

### 2.1 High-Level Components

```
┌─────────────────────────────────────────────────────────────┐
│                    FLAME WAR MEDIATION SYSTEM                │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────┐
        │          1. DATA COLLECTION LAYER           │
        │  ┌──────────────────────────────────────┐   │
        │  │  Reddit API (PRAW)                   │   │
        │  │  - Thread Crawler                    │   │
        │  │  - Comment Extractor                 │   │
        │  │  - Metadata Enrichment               │   │
        │  └──────────────────────────────────────┘   │
        │  ┌──────────────────────────────────────┐   │
        │  │  Data Processing                     │   │
        │  │  - Cleaning & Anonymization          │   │
        │  │  - Quality Validation                │   │
        │  │  - Feature Engineering               │   │
        │  └──────────────────────────────────────┘   │
        └─────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────┐
        │          2. ANALYSIS & DETECTION LAYER      │
        │  ┌──────────────────────────────────────┐   │
        │  │  Flame War Detector (LLM-based)      │   │
        │  │  - Zero/Few-shot Classification      │   │
        │  │  - Confidence Scoring                │   │
        │  │  - Toxicity Analysis                 │   │
        │  └──────────────────────────────────────┘   │
        │  ┌──────────────────────────────────────┐   │
        │  │  Emotion Classifier                  │   │
        │  │  - Valence-Arousal Model             │   │
        │  │  - Trajectory Tracking               │   │
        │  │  - Escalation Detection              │   │
        │  └──────────────────────────────────────┘   │
        └─────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────┐
        │          3. MEDIATION GENERATION LAYER      │
        │  ┌──────────────────────────────────────┐   │
        │  │  Mediation Strategy Engine           │   │
        │  │  - Judgment Tasks (diagnosis)        │   │
        │  │  - Steering Tasks (interventions)    │   │
        │  │  - Context-Aware Prompting           │   │
        │  └──────────────────────────────────────┘   │
        │  ┌──────────────────────────────────────┐   │
        │  │  LLM Integration (OpenRouter)        │   │
        │  │  - Gemini 2.5 Pro (primary)          │   │
        │  │  - GPT-4 / Claude (fallback)         │   │
        │  │  - Response Caching                  │   │
        │  └──────────────────────────────────────┘   │
        └─────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────┐
        │          4. EVALUATION LAYER                │
        │  ┌──────────────────────────────────────┐   │
        │  │  LLM-as-a-Judge                      │   │
        │  │  - Multi-model Ensemble              │   │
        │  │  - Empathy/Effectiveness Scoring     │   │
        │  └──────────────────────────────────────┘   │
        │  ┌──────────────────────────────────────┐   │
        │  │  User Simulator                      │   │
        │  │  - Persona Generation                │   │
        │  │  - Interaction Simulation            │   │
        │  └──────────────────────────────────────┘   │
        └─────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────┐
        │          5. API & INTERFACE LAYER           │
        │  ┌──────────────────────────────────────┐   │
        │  │  FastAPI REST Endpoints              │   │
        │  │  - /detect-flame-war                 │   │
        │  │  - /classify-emotion                 │   │
        │  │  - /generate-mediation               │   │
        │  └──────────────────────────────────────┘   │
        │  ┌──────────────────────────────────────┐   │
        │  │  Streamlit Dashboard                 │   │
        │  │  - Results Visualization             │   │
        │  │  - Interactive Exploration           │   │
        │  └──────────────────────────────────────┘   │
        └─────────────────────────────────────────────┘
```

### 2.2 Data Flow Architecture

```
INPUT → DATA COLLECTION → DETECTION → EMOTION → MEDIATION → EVALUATION → OUTPUT
  │           │              │          │           │            │          │
Reddit    Crawler &      LLM-based   Valence-   Strategy    LLM-Judge   Dashboard
Threads   Processing    Classifier   Arousal    Engine      & Metrics   & API
                                      Model
```

### 2.3 Component Responsibilities

**Data Collection (James)**
- Reddit API integration (PRAW)
- Thread crawling with recursion
- Data cleaning and anonymization
- Database persistence (PostgreSQL)
- Quality assurance pipeline

**ML/AI Pipeline (Koosha)**
- Flame war detection (OpenRouter LLM)
- Emotion classification (fine-tuned or pre-trained)
- Mediation generation (prompt engineering)
- Evaluation framework (LLM-judge + simulators)

**Integration (Both)**
- FastAPI REST endpoints
- Async task orchestration
- Monitoring and logging
- Deployment infrastructure

---

## 3. Implementation Phases

### Phase 1: Foundation (Days 1-7)

**Objective:** Establish data pipeline and infrastructure

**Key Deliverables:**
- Python project structure with dependencies
- Reddit API integration working
- Thread crawler operational
- Database schema implemented
- Initial dataset collected (200+ threads)

**Success Criteria:**
- Can crawl threads from 3+ subreddits
- Data stored in PostgreSQL with proper schema
- PII removed and usernames anonymized
- Quality metrics dashboard operational

**Technical Approach:**
1. Set up monorepo with clear module boundaries
2. Implement async PRAW wrapper with retry logic
3. Build recursive crawler with checkpointing
4. Design normalized database schema
5. Create data validation pipeline

**Risk Mitigation:**
- Reddit API rate limits → Implement caching, throttling
- Data quality issues → Robust validation, quality metrics
- Infrastructure complexity → Start with SQLite, migrate to PostgreSQL

---

### Phase 2: Detection & Emotion (Days 8-16)

**Objective:** Build flame war detection and emotion classification

**Key Deliverables:**
- OpenRouter API integration (Gemini 2.5 Pro)
- LLM-based flame war detector (>75% accuracy)
- Toxicity classifier integration
- Labeled dataset (100+ samples)
- Emotion classification system (valence-arousal)

**Success Criteria:**
- Flame war detection F1 score >0.75
- Emotion classifier correlates with human judgment (r>0.7)
- Processing time <2s per thread
- API costs <$50 for development phase

**Technical Approach:**
1. **Flame War Detection:**
   - Design zero-shot prompts with examples
   - Implement confidence calibration
   - Combine LLM + toxicity scores (ensemble)
   - Iterative prompt engineering (test 10+ variations)

2. **Emotion Classification:**
   - Option A: Fine-tune Llama 3.1 8B with LoRA on GoEmotions
   - Option B: Use emotion-english-distilroberta-base
   - Map discrete emotions → valence-arousal space
   - Track emotional trajectories over time

**Risk Mitigation:**
- LLM inconsistency → Use temperature=0, ensemble multiple calls
- Emotion model low accuracy → Fallback to pre-trained, ensemble
- High API costs → Aggressive caching, use smaller models for filtering

---

### Phase 3: Mediation System (Days 17-23)

**Objective:** Build core mediation strategy engine

**Key Deliverables:**
- Mediation framework research synthesis
- Judgment tasks (diagnosis, severity, root cause)
- Steering tasks (reframing, common ground, perspective-taking)
- Integrated detection → emotion → mediation pipeline
- FastAPI endpoints for all components

**Success Criteria:**
- Mediation outputs rated >4/5 by LLM-judges
- Context window optimized (<50% of 128k limit)
- API latency <3s for full pipeline
- Prompt library with 20+ templates

**Technical Approach:**
1. **Research Phase:**
   - Study conflict resolution frameworks (Rogers, transformative mediation)
   - Analyze "Robots in the Middle" paper findings
   - Design intervention taxonomy

2. **Judgment Tasks:**
   - Conflict type classification (factual, moral, personal)
   - Severity scoring (1-10 scale with justification)
   - Participant role identification (aggressor, victim, bystander)
   - Root cause analysis (values, beliefs, misunderstanding)

3. **Steering Tasks:**
   - Reframing prompts ("This sounds like you're concerned about X")
   - Common ground extraction ("You both value Y")
   - Perspective-taking questions ("What might they be feeling?")
   - De-escalation suggestions (tone down, add qualifiers)

4. **Context Optimization:**
   - Intelligent truncation (keep recent + high-emotion moments)
   - Summarize older parts of thread
   - Prioritize based on relevance scoring

**Risk Mitigation:**
- Mediation quality varies → Multi-model ensemble, prompt iteration
- Context too large → Implement summarization, smart truncation
- Latency issues → Parallel processing, streaming responses

---

### Phase 4: Evaluation & Delivery (Days 24-30)

**Objective:** Comprehensive evaluation and final delivery

**Key Deliverables:**
- LLM-as-a-Judge evaluation system
- User simulator for interaction testing
- Comparative analysis (strategies, models, baselines)
- Interactive Streamlit dashboard
- Complete documentation and presentation

**Success Criteria:**
- Evaluation results show statistical significance (p<0.05)
- Dashboard allows interactive exploration of results
- Documentation covers architecture, API, experiments
- Presentation demonstrates end-to-end system

**Technical Approach:**
1. **LLM-as-a-Judge:**
   - Design rubric (empathy, effectiveness, neutrality, constructiveness)
   - Multi-model ensemble (GPT-4, Claude, Gemini)
   - Structured output (JSON with scores + justifications)
   - Inter-judge agreement analysis

2. **User Simulator:**
   - Generate diverse personas (demographics, values, styles)
   - Implement response generation to mediation
   - Multi-turn conversation simulation
   - Track convergence/divergence metrics

3. **Comparative Analysis:**
   - Baseline: No intervention (natural progression)
   - Control: Simple rule-based mediation
   - Treatment groups: Different LLM strategies
   - Statistical tests: t-tests, ANOVA, effect sizes

4. **Dashboard:**
   - Real-time metrics display
   - Thread exploration with emotion trajectories
   - Before/after mediation comparisons
   - Filter by subreddit, conflict type, severity

**Risk Mitigation:**
- Evaluation subjectivity → Multiple judges, human validation sample
- Statistical power → Ensure adequate sample sizes (power analysis)
- Dashboard complexity → Start minimal, iterate based on feedback

---

## 4. Architectural Patterns

### 4.1 Design Patterns Used

**Factory Pattern** - LLM Client Creation
```python
class LLMClientFactory:
    @staticmethod
    def create(provider: str) -> BaseLLMClient:
        if provider == "openrouter":
            return OpenRouterClient()
        elif provider == "anthropic":
            return AnthropicClient()
        # ...
```

**Strategy Pattern** - Mediation Strategies
```python
class MediationStrategy(Protocol):
    def generate(self, context: ThreadContext) -> MediationResponse:
        ...

class JudgmentStrategy(MediationStrategy): ...
class SteeringStrategy(MediationStrategy): ...
```

**Repository Pattern** - Data Access
```python
class ThreadRepository:
    def get_by_id(self, thread_id: str) -> Thread: ...
    def save(self, thread: Thread) -> None: ...
    def find_flame_wars(self, filters: dict) -> List[Thread]: ...
```

**Observer Pattern** - Event-Driven Processing
```python
class FlameWarDetected(Event): ...
class EmotionClassified(Event): ...

EventBus.subscribe(FlameWarDetected, mediation_handler)
```

### 4.2 Async Architecture

**Async Data Collection:**
```python
async def crawl_subreddit(subreddit: str, limit: int):
    async with AsyncPRAW() as reddit:
        async for submission in reddit.subreddit(subreddit).hot(limit=limit):
            comments = await crawl_comments(submission)
            await save_to_db(submission, comments)
```

**Concurrent Processing:**
```python
async def process_batch(threads: List[Thread]):
    tasks = [
        detect_flame_war(thread),
        classify_emotions(thread),
        extract_metadata(thread)
    ]
    results = await asyncio.gather(*tasks)
    return results
```

### 4.3 Error Handling Strategy

**Retry Logic with Exponential Backoff:**
```python
@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=4, max=60),
    retry=retry_if_exception_type(RateLimitError)
)
async def call_llm_api(prompt: str):
    return await llm_client.generate(prompt)
```

**Graceful Degradation:**
```python
async def detect_flame_war(thread: Thread) -> FlameWarDetection:
    try:
        # Primary: LLM-based detection
        return await llm_detector.detect(thread)
    except APIError:
        # Fallback: Heuristic-based detection
        logger.warning("LLM API failed, using fallback")
        return heuristic_detector.detect(thread)
```

---

## 5. Data Strategy

### 5.1 Data Collection Approach

**Subreddit Selection:**
- **High-Conflict:** r/politics, r/worldnews, r/atheism
- **Moderate-Conflict:** r/changemyview, r/unpopularopinion
- **Control:** r/wholesomememes, r/casualconversation

**Sampling Strategy:**
- Hot posts (trending discussions)
- Controversial posts (high flame war potential)
- New posts (temporal diversity)
- 200+ threads total, 1000+ comments

**Quality Criteria:**
- Thread depth ≥ 3 levels
- At least 5 comments
- Not bot-generated
- English language only

### 5.2 Data Processing Pipeline

```
Raw Reddit Data
      ↓
[1] Extraction
    - Comments, metadata, relationships
      ↓
[2] Cleaning
    - Remove PII, anonymize users
    - Parse markdown, normalize text
    - Filter bots and spam
      ↓
[3] Enrichment
    - Calculate thread metrics (depth, velocity)
    - Extract temporal features
    - Compute engagement scores
      ↓
[4] Validation
    - Schema validation
    - Completeness checks
    - Quality scoring
      ↓
[5] Storage
    - PostgreSQL (structured data)
    - Parquet (analytical queries)
    - Redis (caching)
```

### 5.3 Database Schema Design

**Core Tables:**
- `threads` - Thread metadata
- `comments` - Individual comments
- `users` - Anonymized user profiles
- `relationships` - Parent-child comment links
- `labels` - Flame war labels, emotions
- `mediations` - Generated mediation outputs

**Indexing Strategy:**
- B-tree on `thread_id`, `comment_id`
- GIN index on `content` (full-text search)
- Composite index on `(subreddit, created_at)`

---

## 6. ML/AI Strategy

### 6.1 Model Selection Framework

**Decision Tree:**
```
Need custom behavior?
├─ No → Use OpenRouter API (Gemini 2.5 Pro)
│       - Cost-effective
│       - High quality
│       - No infrastructure needed
│
└─ Yes → Consider fine-tuning
    ├─ Have large dataset (>10k examples)?
    │   └─ Yes → Fine-tune Llama 3.1 8B with LoRA
    │
    └─ No → Few-shot prompting with base model
```

### 6.2 Prompt Engineering Strategy

**Iterative Prompt Development:**
1. Start with zero-shot (no examples)
2. Add 3-5 few-shot examples if needed
3. Test 10+ prompt variations
4. Measure consistency (run 3x, check variance)
5. Version prompts in config files

**Prompt Template Structure:**
```python
FLAME_WAR_DETECTION_PROMPT = """
You are an expert content moderator analyzing online discussions.

TASK: Determine if the following Reddit thread contains a flame war.

DEFINITION: A flame war is a heated online argument characterized by:
- Personal attacks or ad hominem arguments
- Escalating hostility between participants
- Emotional, inflammatory language
- Derailment from the original topic

THREAD:
{thread_content}

Analyze the thread and provide:
1. Classification: FLAME_WAR or NOT_FLAME_WAR
2. Confidence: 0.0 to 1.0
3. Justification: Brief explanation

Format your response as JSON:
{
  "classification": "FLAME_WAR",
  "confidence": 0.85,
  "justification": "Multiple personal attacks between users A and B..."
}
"""
```

### 6.3 Fine-Tuning Strategy (Optional)

**When to Fine-Tune:**
- Pre-trained models insufficient
- Need domain-specific behavior
- Have sufficient data (>1000 examples)
- Can afford GPU resources

**Approach: LoRA (Low-Rank Adaptation)**
- Base model: Llama 3.1 8B or Mistral 7B
- LoRA rank: 8-16, alpha: 16-32
- 4-bit quantization (QLoRA)
- Train on single GPU (RTX 3090/4090)
- 3-5 epochs, learning rate: 2e-4

**Dataset Preparation:**
```python
# Instruction-tuning format
{
    "instruction": "Classify the emotion in this comment using valence and arousal scores.",
    "input": "I can't believe you actually think that...",
    "output": {
        "valence": -0.6,
        "arousal": 0.7,
        "emotion": "angry"
    }
}
```

---

## 7. Evaluation Strategy

### 7.1 Multi-Level Evaluation

**Level 1: Component-Level Metrics**
- Flame war detection: Accuracy, F1, precision, recall
- Emotion classification: MAE for valence/arousal, correlation with human
- Mediation quality: LLM-judge scores, inter-judge agreement

**Level 2: System-Level Metrics**
- End-to-end latency (target: <3s)
- API costs per thread (target: <$0.10)
- Error rate (target: <5%)

**Level 3: Impact Metrics**
- Toxicity reduction (pre/post mediation)
- De-escalation rate (% threads that cool down)
- User behavior change (simulated)

### 7.2 LLM-as-a-Judge Framework

**Multi-Model Ensemble:**
```python
judges = [
    GPT4Judge(criteria=["empathy", "effectiveness"]),
    ClaudeJudge(criteria=["neutrality", "constructiveness"]),
    GeminiJudge(criteria=["empathy", "effectiveness", "neutrality"])
]

scores = await asyncio.gather(*[
    judge.evaluate(mediation) for judge in judges
])

final_score = aggregate_scores(scores, method="weighted_mean")
```

**Evaluation Rubric:**
| Criterion | 1 (Poor) | 3 (Average) | 5 (Excellent) |
|-----------|----------|-------------|---------------|
| Empathy | No validation | Acknowledges feelings | Deep understanding |
| Effectiveness | Likely to escalate | Neutral impact | Likely to de-escalate |
| Neutrality | Clearly biased | Mostly balanced | Perfectly impartial |
| Constructiveness | No solutions | Generic suggestions | Actionable recommendations |

### 7.3 User Simulator Design

**Persona Generation:**
```python
@dataclass
class Persona:
    demographics: Demographics  # age, background
    values: List[str]  # political, religious, etc.
    communication_style: Style  # aggressive, diplomatic, emotional
    conflict_triggers: List[str]  # topics that provoke strong reaction
    openness: float  # 0-1, willingness to change mind
```

**Simulation Loop:**
```python
async def simulate_mediation(thread: Thread, mediator: Mediator):
    persona_a = PersonaGenerator.create_from_comment(thread.participant_a)
    persona_b = PersonaGenerator.create_from_comment(thread.participant_b)

    for turn in range(10):  # max 10 turns
        mediation = await mediator.generate(thread)
        response_a = await persona_a.respond_to(mediation)
        response_b = await persona_b.respond_to(mediation)

        if is_resolved(response_a, response_b):
            return SimulationResult(success=True, turns=turn)

    return SimulationResult(success=False, turns=10)
```

---

## 8. Deployment Strategy

### 8.1 Infrastructure

**Development Environment:**
- Local: Docker Compose (PostgreSQL, Redis, API)
- Testing: GitHub Actions CI/CD
- Staging: Heroku/Railway (low-cost PaaS)

**Production (if applicable):**
- Compute: AWS EC2 / GCP Compute Engine
- Database: Managed PostgreSQL (RDS/Cloud SQL)
- Caching: Managed Redis (ElastiCache/MemoryStore)
- Monitoring: Datadog / Grafana

### 8.2 Containerization

**Dockerfile Structure:**
```dockerfile
FROM python:3.10-slim

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY src/ /app/src/
WORKDIR /app

# Run application
CMD ["uvicorn", "src.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**Docker Compose:**
```yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    depends_on: [db, redis]
    environment:
      - DATABASE_URL=postgresql://...
      - REDIS_URL=redis://...

  db:
    image: postgres:15
    volumes: ["pgdata:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine
```

### 8.3 CI/CD Pipeline

**GitHub Actions Workflow:**
```yaml
name: CI/CD

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Set up Python
        uses: actions/setup-python@v4
        with: {python-version: '3.10'}
      - name: Install dependencies
        run: pip install -r requirements.txt
      - name: Run tests
        run: pytest tests/ --cov=src --cov-report=xml
      - name: Upload coverage
        uses: codecov/codecov-action@v3

  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to staging
        run: # deployment commands
```

---

## 9. Risk Management

### 9.1 Technical Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Reddit API rate limits | High | Medium | Caching, throttling, multiple API keys |
| LLM API costs exceed budget | Medium | High | Token budgets, caching, smaller models for filtering |
| Model performance inconsistent | Medium | Medium | Ensemble methods, temperature=0, validation |
| Data quality issues | Medium | Medium | Robust validation, quality metrics, manual review |
| Integration complexity | Low | Medium | Modular design, clear interfaces, thorough testing |

### 9.2 Project Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Scope creep | Medium | High | Focus on base pipeline, defer stretch goals |
| Team coordination issues | Low | Medium | Daily standups, clear ownership, GitHub Projects |
| Timeline delays | Medium | High | Buffer time in schedule, parallel work streams |
| Infrastructure unavailable | Low | High | Fallback to local development, cloud alternatives |

### 9.3 Mitigation Strategies

**Cost Control:**
- Set daily/weekly API spending limits
- Monitor token usage in real-time
- Use caching aggressively (Redis with TTL)
- Implement rate limiting on API calls

**Quality Assurance:**
- Automated tests run on every commit
- Manual review of critical components
- Peer code review process
- Regular stakeholder demos

**Timeline Management:**
- Focus on MVP first (base pipeline)
- Defer stretch goals if behind schedule
- Parallel work streams (James + Koosha)
- Weekly sprint reviews to adjust

---

## 10. Success Metrics

### 10.1 Technical Metrics

**Data Collection:**
- ✅ 200+ threads collected
- ✅ <5% data quality issues
- ✅ <2s average crawl time per thread

**Detection:**
- ✅ Flame war detection F1 > 0.75
- ✅ False positive rate < 15%
- ✅ Processing time < 2s per thread

**Emotion Classification:**
- ✅ Valence/arousal correlation with human > 0.7
- ✅ Emotional trajectory tracks escalation

**Mediation:**
- ✅ LLM-judge score > 4/5 on average
- ✅ Context window < 50% of limit
- ✅ API latency < 3s

**Evaluation:**
- ✅ Statistical significance (p < 0.05)
- ✅ Effect size (Cohen's d > 0.5)
- ✅ Inter-judge agreement (Fleiss' κ > 0.6)

### 10.2 Research Metrics

**Primary Research Questions:**
1. Can LLMs accurately detect flame wars? → Target: >75% F1
2. Does emotion classification improve mediation? → A/B test, p<0.05
3. Which strategy works best (judgment vs. steering)? → Comparative analysis
4. How effective is mediation vs. baseline? → Toxicity reduction >30%

**Deliverables:**
- ✅ Research findings report
- ✅ Dataset documentation
- ✅ Interactive dashboard
- ✅ Presentation and demo
- ✅ (Optional) Academic paper draft

---

## 11. Next Steps

### Immediate Actions (Day 1)
1. ✅ Initialize project repository
2. ✅ Set up development environment
3. ✅ Configure API credentials (Reddit, OpenRouter)
4. 🔲 Create project structure (`src/`, `tests/`, `config/`)
5. 🔲 Install core dependencies

### Week 1 Milestones
- Day 3: Reddit crawler operational
- Day 5: Database schema implemented
- Day 7: Initial dataset collected (200+ threads)

### Sprint Planning
- **Sprint 1 (Days 1-7):** Foundation & Data → Review on Day 7
- **Sprint 2 (Days 8-14):** Detection & Emotion → Review on Day 14
- **Sprint 3 (Days 15-21):** Mediation → Review on Day 21
- **Sprint 4 (Days 22-30):** Evaluation & Delivery → Final demo on Day 30

---

## 12. Appendix

### 12.1 Key References

**Academic Papers:**
- "Robots in the Middle: Evaluating LLMs in Dispute Resolution" (2024)
- "LLMs as Mediators: Can They Diagnose Conflicts Accurately?" (2024)
- Russell's Circumplex Model of Affect

**Documentation:**
- PRAW: https://praw.readthedocs.io/
- OpenRouter: https://openrouter.ai/docs
- FastAPI: https://fastapi.tiangolo.com/
- Transformers: https://huggingface.co/docs/transformers

### 12.2 Team Contacts

- **Koosha (ML/AI Lead):** koosha@example.com
- **James (Data Lead):** james@example.com
- **Project Board:** https://github.com/users/KooshaPari/projects/7

### 12.3 Repository Structure

```
P2/
├── src/
│   ├── data/           # Data collection & processing
│   ├── models/         # ML models (detection, emotion)
│   ├── mediation/      # Mediation strategies
│   ├── evaluation/     # Evaluation framework
│   └── api/            # FastAPI endpoints
├── tests/              # Test suite
├── config/             # Configuration files
├── scripts/            # Utility scripts
├── notebooks/          # Jupyter notebooks for exploration
├── docs/               # Documentation
└── data/               # Raw and processed data
```

---

**Document Status:** ✅ Complete
**Next Document:** Low-Level Implementation Plan
**Review Date:** Day 1 of implementation
