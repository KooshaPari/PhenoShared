# Application Design Document (ADD)
## LLM-Based Social Media Flame War Mediation System

**Document Version:** 1.0
**Last Updated:** October 2025
**Authors:** Koosha Pari, James
**Status:** Design Phase

---

## Table of Contents
1. [System Overview](#1-system-overview)
2. [Architecture Design](#2-architecture-design)
3. [Component Specifications](#3-component-specifications)
4. [Data Models](#4-data-models)
5. [API Specifications](#5-api-specifications)
6. [Security & Privacy](#6-security--privacy)
7. [Performance Requirements](#7-performance-requirements)
8. [Deployment Architecture](#8-deployment-architecture)
9. [Monitoring & Observability](#9-monitoring--observability)
10. [Future Enhancements](#10-future-enhancements)

---

## 1. System Overview

### 1.1 Purpose

The Flame War Mediation System is a research-oriented application designed to automatically detect, analyze, and mediate online conflicts on Reddit using Large Language Models (LLMs). The system aims to demonstrate the viability of AI-powered conflict resolution in social media environments.

### 1.2 Scope

**In Scope:**
- Reddit data collection and processing
- Flame war detection using LLMs
- Emotion classification (valence-arousal model)
- Mediation strategy generation
- Evaluation framework (LLM-as-judge, user simulators)
- REST API for all components
- Interactive dashboard for results

**Out of Scope (for v1.0):**
- Real-time browser extension
- Multi-platform support (Twitter, Facebook)
- Production deployment at scale
- Human moderator integration
- Fine-tuned local models (optional stretch goal)

### 1.3 Key Stakeholders

- **Research Team:** Koosha (ML/AI), James (Data/Infrastructure)
- **End Users:** Researchers, content moderators, social scientists
- **Data Sources:** Reddit (via PRAW API)
- **LLM Providers:** OpenRouter (Gemini 2.5 Pro, GPT-4, Claude)

### 1.4 Success Criteria

- **Technical:** >75% flame war detection F1 score, <3s API latency
- **Research:** Statistically significant mediation effectiveness (p<0.05)
- **Delivery:** Complete system with documentation and demo in 30 days

---

## 2. Architecture Design

### 2.1 System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER LAYER                               │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │   Streamlit  │  │  REST API    │  │  Jupyter Notebooks   │  │
│  │   Dashboard  │  │   Clients    │  │  (Analysis)          │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         API GATEWAY                              │
│                         (FastAPI)                                │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Authentication │ Rate Limiting │ Request Validation    │    │
│  └────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              │
                 ┌────────────┴────────────┐
                 │                         │
                 ▼                         ▼
┌──────────────────────────┐  ┌──────────────────────────┐
│   SERVICE LAYER          │  │   ASYNC TASK QUEUE       │
│                          │  │   (Celery + Redis)       │
│  ┌────────────────────┐  │  │                          │
│  │ Detection Service  │  │  │  ┌────────────────────┐  │
│  │ - Flame War Det.   │  │  │  │ Crawling Jobs      │  │
│  │ - Toxicity Check   │  │  │  │ Batch Processing   │  │
│  └────────────────────┘  │  │  │ Evaluation Tasks   │  │
│                          │  │  └────────────────────┘  │
│  ┌────────────────────┐  │  └──────────────────────────┘
│  │ Emotion Service    │  │               │
│  │ - VA Classification│  │               │
│  │ - Trajectory       │  │               │
│  └────────────────────┘  │               │
│                          │               │
│  ┌────────────────────┐  │               │
│  │ Mediation Service  │  │               │
│  │ - Judgment Tasks   │  │               │
│  │ - Steering Tasks   │  │               │
│  └────────────────────┘  │               │
│                          │               │
│  ┌────────────────────┐  │               │
│  │ Evaluation Service │  │               │
│  │ - LLM Judge        │  │               │
│  │ - User Simulator   │  │               │
│  └────────────────────┘  │               │
└──────────────────────────┘               │
                 │                         │
                 │                         │
                 ▼                         ▼
┌──────────────────────────┐  ┌──────────────────────────┐
│   DATA ACCESS LAYER      │  │   EXTERNAL SERVICES      │
│   (Repositories)         │  │                          │
│                          │  │  ┌────────────────────┐  │
│  ┌────────────────────┐  │  │  │ OpenRouter API     │  │
│  │ Thread Repository  │  │  │  │ (Gemini/GPT/Claude)│  │
│  │ Label Repository   │  │  │  └────────────────────┘  │
│  │ Metrics Repository │  │  │                          │
│  └────────────────────┘  │  │  ┌────────────────────┐  │
└──────────────────────────┘  │  │ Reddit API (PRAW)  │  │
                 │            │  └────────────────────┘  │
                 │            │                          │
                 ▼            │  ┌────────────────────┐  │
┌──────────────────────────┐  │  │ Perspective API    │  │
│   PERSISTENCE LAYER      │  │  │ (Toxicity)         │  │
│                          │  │  └────────────────────┘  │
│  ┌────────────────────┐  │  └──────────────────────────┘
│  │  PostgreSQL        │  │
│  │  - Threads         │  │
│  │  - Comments        │  │
│  │  - Labels          │  │
│  │  - Evaluations     │  │
│  └────────────────────┘  │
│                          │
│  ┌────────────────────┐  │
│  │  Redis             │  │
│  │  - Response Cache  │  │
│  │  - Task Queue      │  │
│  │  - Rate Limits     │  │
│  └────────────────────┘  │
│                          │
│  ┌────────────────────┐  │
│  │  Object Storage    │  │
│  │  - Raw JSON        │  │
│  │  - Parquet Files   │  │
│  └────────────────────┘  │
└──────────────────────────┘
```

### 2.2 Architectural Patterns

**Layered Architecture**
- Presentation → API → Service → Data Access → Persistence
- Clear separation of concerns
- Dependency injection for testability

**Microservices-Ready Monolith**
- Modular structure allows future decomposition
- Services communicate via interfaces
- Each service can be extracted later

**Event-Driven Components**
- Async task queue for long-running operations
- Event bus for inter-service communication
- Pub/sub for real-time updates

**Repository Pattern**
- Data access abstraction
- Swap implementations (SQL, NoSQL, mock)
- Centralized query logic

### 2.3 Technology Stack

**Backend:**
- **Language:** Python 3.10+
- **API Framework:** FastAPI 0.108+
- **Async Runtime:** asyncio, aiohttp
- **Task Queue:** Celery 5.3+ with Redis broker
- **ORM:** SQLAlchemy 2.0 (async)

**Data Layer:**
- **Primary DB:** PostgreSQL 15
- **Cache:** Redis 7
- **Object Storage:** S3-compatible (MinIO/AWS S3)

**ML/AI:**
- **LLM API:** OpenRouter (multi-provider)
- **ML Framework:** PyTorch 2.1, Transformers 4.36
- **Inference:** CPU (with optional GPU acceleration)

**Infrastructure:**
- **Containerization:** Docker + Docker Compose
- **CI/CD:** GitHub Actions
- **Monitoring:** Prometheus + Grafana (optional)

---

## 3. Component Specifications

### 3.1 Data Collection Service

**Responsibilities:**
- Crawl Reddit threads using PRAW
- Extract comments with relationships
- Clean and anonymize data
- Store in PostgreSQL with checkpointing

**Interfaces:**
```python
class DataCollectionService:
    async def crawl_subreddit(
        self,
        subreddit: str,
        limit: int = 100,
        sort_by: str = "controversial"
    ) -> List[Thread]

    async def process_thread(
        self,
        submission_id: str
    ) -> Thread

    async def enrich_metadata(
        self,
        thread: Thread
    ) -> ThreadMetadata
```

**Configuration:**
- Reddit API credentials (client ID, secret)
- Rate limits (60 requests/minute)
- Checkpointing interval
- Quality thresholds

**Dependencies:**
- asyncpraw (Reddit API)
- PostgreSQL (persistence)
- Redis (checkpointing, caching)

---

### 3.2 Flame War Detection Service

**Responsibilities:**
- Detect flame wars using LLM
- Calculate toxicity scores
- Ensemble multiple signals
- Label threads with confidence

**Interfaces:**
```python
class FlameWarDetectionService:
    async def detect(
        self,
        thread: Thread
    ) -> FlameWarDetection

    async def detect_batch(
        self,
        threads: List[Thread]
    ) -> List[FlameWarDetection]

    async def update_labels(
        self,
        thread_id: str,
        detection: FlameWarDetection
    ) -> None
```

**Configuration:**
- LLM provider (OpenRouter)
- Model selection (Gemini 2.5 Pro)
- Prompt templates
- Confidence thresholds
- Ensemble weights

**Dependencies:**
- OpenRouter API client
- Perspective API (toxicity)
- PostgreSQL (label storage)
- Redis (response caching)

---

### 3.3 Emotion Classification Service

**Responsibilities:**
- Classify emotions (valence-arousal)
- Track emotional trajectories
- Detect escalation patterns
- Aggregate thread-level statistics

**Interfaces:**
```python
class EmotionClassificationService:
    async def classify_comment(
        self,
        text: str
    ) -> EmotionScore

    async def analyze_trajectory(
        self,
        thread: Thread
    ) -> EmotionTrajectory

    async def detect_escalation(
        self,
        trajectory: EmotionTrajectory
    ) -> List[EscalationPoint]
```

**Configuration:**
- Model selection (pre-trained or fine-tuned)
- Valence-arousal mapping
- Escalation thresholds

**Dependencies:**
- PyTorch, Transformers
- GPU (optional, for fine-tuned models)
- PostgreSQL (emotion storage)

---

### 3.4 Mediation Service

**Responsibilities:**
- Generate mediation responses
- Execute judgment strategies
- Execute steering strategies
- Optimize context windows

**Interfaces:**
```python
class MediationService:
    async def generate_mediation(
        self,
        context: ThreadContext,
        strategy: str = "combined"
    ) -> MediationResponse

    async def diagnose_conflict(
        self,
        context: ThreadContext
    ) -> ConflictDiagnosis

    async def reframe_messages(
        self,
        context: ThreadContext,
        messages: List[str]
    ) -> List[ReframedMessage]

    async def find_common_ground(
        self,
        context: ThreadContext
    ) -> CommonGround
```

**Configuration:**
- Strategy templates (judgment, steering)
- Prompt library (YAML)
- Context window limits
- LLM parameters (temperature, max_tokens)

**Dependencies:**
- OpenRouter API client
- Redis (response caching)
- PostgreSQL (mediation storage)

---

### 3.5 Evaluation Service

**Responsibilities:**
- LLM-as-judge evaluation
- User simulation
- Metrics calculation
- Statistical analysis

**Interfaces:**
```python
class EvaluationService:
    async def evaluate_mediation(
        self,
        mediation: MediationResponse,
        context: ThreadContext
    ) -> JudgmentResult

    async def simulate_interaction(
        self,
        mediation: MediationResponse,
        context: ThreadContext,
        max_turns: int = 10
    ) -> SimulationResult

    async def calculate_metrics(
        self,
        baseline: List[Thread],
        treatment: List[Thread]
    ) -> MetricsReport
```

**Configuration:**
- Judge models (GPT-4, Claude, Gemini)
- Evaluation criteria and rubrics
- Simulation parameters
- Statistical test configurations

**Dependencies:**
- Multiple LLM providers
- NumPy, SciPy (statistics)
- PostgreSQL (results storage)

---

## 4. Data Models

### 4.1 Domain Models

**Thread Model:**
```python
@dataclass
class Thread:
    id: str
    subreddit: str
    title: str
    author: str
    created_at: datetime
    score: int
    comments: List[Comment]
    metadata: Optional[ThreadMetadata] = None
    labels: Optional[ThreadLabels] = None
```

**Comment Model:**
```python
@dataclass
class Comment:
    id: str
    thread_id: str
    parent_id: str
    author: str
    body: str
    body_plain: str
    score: int
    created_at: datetime
    depth: int
    is_deleted: bool
    awards: int
```

**Thread Metadata:**
```python
@dataclass
class ThreadMetadata:
    thread_id: str
    max_depth: int
    total_comments: int
    avg_comment_length: float
    reply_velocity: float  # comments/hour
    engagement_score: float
    first_comment_time: datetime
    last_comment_time: datetime
```

**Flame War Detection:**
```python
@dataclass
class FlameWarDetection:
    thread_id: str
    label: FlameWarLabel  # FLAME_WAR, NOT_FLAME_WAR, UNCERTAIN
    confidence: float
    justification: str
    llm_score: float
    toxicity_score: float
    combined_score: float
    detected_at: datetime
    model_version: str
```

**Emotion Score:**
```python
@dataclass
class EmotionScore:
    comment_id: str
    valence: float  # -1 to 1
    arousal: float  # 0 to 1
    quadrant: str  # happy, sad, angry, excited
    discrete_emotion: str  # joy, anger, etc.
    confidence: float
    model_version: str
```

**Mediation Response:**
```python
@dataclass
class MediationResponse:
    id: str
    thread_id: str
    strategy_type: str  # judgment, steering, combined
    content: str
    confidence: float
    metadata: Dict[str, Any]
    generated_at: datetime
    model_used: str
    token_count: int
```

### 4.2 Database Schema

**PostgreSQL Tables:**

```sql
-- Threads table
CREATE TABLE threads (
    id VARCHAR(20) PRIMARY KEY,
    subreddit VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    author VARCHAR(100),
    created_at TIMESTAMP NOT NULL,
    score INTEGER,
    crawled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_subreddit (subreddit),
    INDEX idx_created_at (created_at)
);

-- Comments table
CREATE TABLE comments (
    id VARCHAR(20) PRIMARY KEY,
    thread_id VARCHAR(20) REFERENCES threads(id) ON DELETE CASCADE,
    parent_id VARCHAR(20),
    author VARCHAR(100),
    body TEXT NOT NULL,
    body_plain TEXT,
    score INTEGER,
    created_at TIMESTAMP NOT NULL,
    depth INTEGER NOT NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    awards INTEGER DEFAULT 0,
    INDEX idx_thread_id (thread_id),
    INDEX idx_parent_id (parent_id),
    INDEX idx_created_at (created_at)
);

-- Thread metadata
CREATE TABLE thread_metadata (
    thread_id VARCHAR(20) PRIMARY KEY REFERENCES threads(id) ON DELETE CASCADE,
    max_depth INTEGER,
    total_comments INTEGER,
    avg_comment_length FLOAT,
    reply_velocity FLOAT,
    engagement_score FLOAT,
    first_comment_time TIMESTAMP,
    last_comment_time TIMESTAMP
);

-- Flame war labels
CREATE TABLE flame_war_labels (
    id SERIAL PRIMARY KEY,
    thread_id VARCHAR(20) REFERENCES threads(id) ON DELETE CASCADE,
    label VARCHAR(20) NOT NULL,
    confidence FLOAT NOT NULL,
    justification TEXT,
    llm_score FLOAT,
    toxicity_score FLOAT,
    combined_score FLOAT,
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    model_version VARCHAR(50),
    UNIQUE(thread_id, model_version)
);

-- Emotion scores
CREATE TABLE emotion_scores (
    id SERIAL PRIMARY KEY,
    comment_id VARCHAR(20) REFERENCES comments(id) ON DELETE CASCADE,
    valence FLOAT NOT NULL,
    arousal FLOAT NOT NULL,
    quadrant VARCHAR(20),
    discrete_emotion VARCHAR(50),
    confidence FLOAT,
    model_version VARCHAR(50),
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_comment_id (comment_id)
);

-- Mediations
CREATE TABLE mediations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id VARCHAR(20) REFERENCES threads(id) ON DELETE CASCADE,
    strategy_type VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    confidence FLOAT,
    metadata JSONB,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    model_used VARCHAR(50),
    token_count INTEGER,
    INDEX idx_thread_id (thread_id),
    INDEX idx_generated_at (generated_at)
);

-- Evaluation results
CREATE TABLE evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mediation_id UUID REFERENCES mediations(id) ON DELETE CASCADE,
    judge_model VARCHAR(50) NOT NULL,
    empathy_score FLOAT,
    effectiveness_score FLOAT,
    neutrality_score FLOAT,
    constructiveness_score FLOAT,
    overall_score FLOAT,
    justification JSONB,
    evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mediation_id (mediation_id)
);
```

---

## 5. API Specifications

### 5.1 REST API Endpoints

**Base URL:** `http://localhost:8000/api/v1`

**Authentication:** API Key (header: `X-API-Key`)

#### 5.1.1 Health & Status

```
GET /health
Response: {
  "status": "healthy",
  "version": "1.0.0",
  "services": {
    "database": "up",
    "redis": "up",
    "llm_api": "up"
  }
}
```

#### 5.1.2 Data Collection

```
POST /threads/crawl
Request: {
  "subreddit": "politics",
  "limit": 100,
  "sort_by": "controversial"
}
Response: {
  "job_id": "abc123",
  "status": "queued",
  "estimated_time": 120
}

GET /threads/crawl/{job_id}
Response: {
  "job_id": "abc123",
  "status": "completed",
  "threads_collected": 98,
  "errors": 2
}

GET /threads/{thread_id}
Response: {
  "id": "abc123",
  "subreddit": "politics",
  "title": "Thread title",
  "comments": [...],
  "metadata": {...}
}
```

#### 5.1.3 Flame War Detection

```
POST /detect/flame-war
Request: {
  "thread_id": "abc123"
}
Response: {
  "thread_id": "abc123",
  "label": "FLAME_WAR",
  "confidence": 0.87,
  "justification": "Multiple personal attacks...",
  "llm_score": 0.9,
  "toxicity_score": 0.75,
  "combined_score": 0.87
}

POST /detect/flame-war/batch
Request: {
  "thread_ids": ["abc123", "def456", ...]
}
Response: {
  "results": [
    {"thread_id": "abc123", "label": "FLAME_WAR", ...},
    ...
  ]
}
```

#### 5.1.4 Emotion Classification

```
POST /emotion/classify
Request: {
  "thread_id": "abc123"
}
Response: {
  "thread_id": "abc123",
  "trajectory": {
    "valence_series": [-0.3, -0.5, -0.7, ...],
    "arousal_series": [0.5, 0.6, 0.8, ...],
    "mean_valence": -0.5,
    "mean_arousal": 0.63,
    "trend": "escalating"
  },
  "escalation_points": [3, 7, 12]
}
```

#### 5.1.5 Mediation

```
POST /mediate/generate
Request: {
  "thread_id": "abc123",
  "strategy": "combined"  // judgment, steering, or combined
}
Response: {
  "mediation_id": "uuid-1234",
  "strategy_type": "combined",
  "content": "Mediation text...",
  "confidence": 0.85,
  "metadata": {
    "diagnosis": {...},
    "suggestions": [...]
  }
}

POST /mediate/diagnose
Request: {
  "thread_id": "abc123"
}
Response: {
  "conflict_type": "moral_disagreement",
  "severity": 7,
  "root_cause": "Fundamental disagreement about...",
  "key_issues": ["Issue 1", "Issue 2"],
  "participant_roles": {...}
}
```

#### 5.1.6 Evaluation

```
POST /evaluate/mediation
Request: {
  "mediation_id": "uuid-1234",
  "judges": ["gpt-4", "claude-3", "gemini-2.5-pro"]
}
Response: {
  "mediation_id": "uuid-1234",
  "results": {
    "gpt-4": {
      "empathy": 4.5,
      "effectiveness": 4.0,
      "neutrality": 5.0,
      "constructiveness": 4.5,
      "overall": 4.5
    },
    ...
  },
  "aggregated": {
    "empathy": {"mean": 4.3, "std": 0.2},
    ...
  }
}

POST /evaluate/simulate
Request: {
  "mediation_id": "uuid-1234",
  "max_turns": 10
}
Response: {
  "success": true,
  "turns_to_resolution": 7,
  "final_state": "resolved",
  "toxicity_reduction": 0.45
}
```

### 5.2 WebSocket API (Optional - Real-time Updates)

```
WS /ws/crawl/{job_id}
Messages: {
  "type": "progress",
  "threads_collected": 45,
  "total": 100
}

WS /ws/evaluation/{evaluation_id}
Messages: {
  "type": "judge_result",
  "judge": "gpt-4",
  "scores": {...}
}
```

---

## 6. Security & Privacy

### 6.1 Data Privacy

**PII Handling:**
- Username hashing (SHA-256)
- Email/phone redaction
- No storage of identifiable information

**Data Retention:**
- Raw data: 90 days
- Anonymized data: Indefinite
- Deletion on request

**Compliance:**
- Reddit API ToS compliance
- No data monetization
- Research-only use

### 6.2 API Security

**Authentication:**
- API key-based auth
- Rate limiting per key
- IP whitelisting (optional)

**Authorization:**
- Role-based access (admin, researcher, viewer)
- Endpoint-level permissions
- Audit logging

**Data Protection:**
- HTTPS in production
- Environment variable secrets
- No credentials in code/logs

### 6.3 LLM API Security

**Key Management:**
- Rotate API keys regularly
- Monitor usage/costs
- Alert on anomalies

**Prompt Injection Prevention:**
- Input sanitization
- Prompt templates only
- Output validation

---

## 7. Performance Requirements

### 7.1 Latency Targets

| Component | Target | Max Acceptable |
|-----------|--------|----------------|
| Flame War Detection | <2s | <5s |
| Emotion Classification | <1s | <3s |
| Mediation Generation | <3s | <8s |
| Full Pipeline | <5s | <12s |
| API Response (P95) | <500ms | <1s |

### 7.2 Throughput Targets

| Operation | Target | Max Load |
|-----------|--------|----------|
| Thread Crawling | 10/min | 60/min (Reddit limit) |
| Batch Detection | 50 threads/min | 200 threads/min |
| API Requests | 100 req/min | 500 req/min |
| Concurrent Users | 10 | 50 |

### 7.3 Resource Constraints

**API Costs:**
- Budget: $200/month for development
- Target: <$0.10 per thread analyzed
- Caching to reduce API calls by 70%

**Infrastructure:**
- Development: Local (8GB RAM, 4 cores)
- Production (if deployed): 2 vCPU, 4GB RAM, 20GB SSD

---

## 8. Deployment Architecture

### 8.1 Development Environment

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/flamewar
      - REDIS_URL=redis://redis:6379
      - OPENROUTER_API_KEY=${OPENROUTER_API_KEY}
    volumes:
      - ./src:/app/src
    depends_on: [db, redis]

  worker:
    build: .
    command: celery -A src.tasks.app worker --loglevel=info
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/flamewar
      - REDIS_URL=redis://redis:6379
    depends_on: [db, redis]

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: flamewar
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    volumes: ["pgdata:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine

  dashboard:
    build: ./dashboard
    ports: ["8501:8501"]
    depends_on: [api]

volumes:
  pgdata:
```

### 8.2 Production Architecture (Optional)

```
[Load Balancer]
      │
      ├─── [API Server 1] ─┐
      ├─── [API Server 2] ─┤
      └─── [API Server N] ─┤
                           │
                           ├─── [PostgreSQL (RDS)]
                           ├─── [Redis (ElastiCache)]
                           └─── [S3 (Object Storage)]

[Celery Workers]
      │
      ├─── [Worker 1]
      ├─── [Worker 2]
      └─── [Worker N]
```

### 8.3 CI/CD Pipeline

```yaml
# .github/workflows/ci.yml
name: CI/CD

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-python@v4
        with: {python-version: '3.10'}
      - run: pip install -r requirements.txt
      - run: pytest tests/ --cov=src
      - run: mypy src/
      - run: ruff check src/

  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to staging
        run: # deployment commands
```

---

## 9. Monitoring & Observability

### 9.1 Logging Strategy

**Structured Logging:**
```python
logger.info(
    "flame_war_detected",
    extra={
        "thread_id": thread.id,
        "confidence": detection.confidence,
        "model": "gemini-2.5-pro"
    }
)
```

**Log Levels:**
- ERROR: System failures, API errors
- WARNING: Rate limits, degraded performance
- INFO: Successful operations, key events
- DEBUG: Detailed execution flow

**Log Aggregation:**
- Local: File-based (rotating)
- Production: Centralized (Loki, ELK)

### 9.2 Metrics Collection

**Application Metrics:**
- Request count/rate
- Response time (P50, P95, P99)
- Error rate
- Cache hit rate

**Business Metrics:**
- Threads crawled/hour
- Flame wars detected/day
- Mediations generated/day
- API costs/thread

**System Metrics:**
- CPU/memory usage
- Database connections
- Queue length
- Disk I/O

### 9.3 Alerting Rules

**Critical:**
- API error rate >5% for 5 minutes
- Database connection failures
- LLM API costs >$50/day

**Warning:**
- Response time P95 >3s for 15 minutes
- Queue length >100 for 10 minutes
- Cache hit rate <50%

---

## 10. Future Enhancements

### 10.1 Phase 2 Features (Stretch Goals)

**Real-Time Intervention:**
- Browser extension for pre-send analysis
- WebSocket-based real-time mediation
- User feedback loop

**Fine-Tuned Models:**
- Custom emotion classifier (Llama 3.1 8B)
- Domain-specific mediation model
- Efficient inference with quantization

**Multi-Party Mediation:**
- Group conflict analysis
- Coalition detection
- Collaborative solution generation

### 10.2 Scalability Enhancements

**Horizontal Scaling:**
- Stateless API servers (load balanced)
- Distributed task queue
- Read replicas for database

**Performance Optimizations:**
- Response streaming
- Batch processing optimizations
- GPU acceleration for models

**Multi-Platform:**
- Twitter/X integration
- Facebook comments
- Discord servers

### 10.3 Advanced Analytics

**Longitudinal Studies:**
- Track user behavior over time
- Measure long-term conflict recidivism
- Community health metrics

**Comparative Analysis:**
- Cross-platform comparison
- Mediation strategy effectiveness
- Cultural/demographic factors

---

## Appendix A: Configuration Examples

### A.1 Environment Variables

```bash
# .env.example

# Reddit API
REDDIT_CLIENT_ID=your_client_id
REDDIT_CLIENT_SECRET=your_client_secret
REDDIT_USER_AGENT="FlameWarMediator/1.0"

# OpenRouter API
OPENROUTER_API_KEY=your_api_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1

# Perspective API (Toxicity)
PERSPECTIVE_API_KEY=your_api_key

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/flamewar

# Redis
REDIS_URL=redis://localhost:6379

# Application
ENV=development
DEBUG=true
LOG_LEVEL=INFO
API_KEY=dev_api_key_12345

# Limits
MAX_THREADS_PER_REQUEST=100
RATE_LIMIT_PER_MINUTE=60
API_COST_BUDGET_DAILY=50.0
```

### A.2 Model Configuration

```yaml
# config/llm_config.yaml

models:
  detection:
    provider: openrouter
    model: google/gemini-2.5-pro
    temperature: 0.0
    max_tokens: 500

  mediation:
    provider: openrouter
    model: google/gemini-2.5-pro
    temperature: 0.7
    max_tokens: 1000

  evaluation:
    providers:
      - openrouter
    models:
      - openai/gpt-4-turbo
      - anthropic/claude-3.5-sonnet
      - google/gemini-2.5-pro
    temperature: 0.2
    max_tokens: 800

caching:
  enabled: true
  ttl: 3600  # 1 hour
  max_size: 10000

rate_limiting:
  requests_per_minute: 60
  tokens_per_minute: 100000
```

---

## Appendix B: API Response Examples

### B.1 Successful Responses

**Detection:**
```json
{
  "thread_id": "1a2b3c",
  "label": "FLAME_WAR",
  "confidence": 0.87,
  "justification": "Thread exhibits multiple personal attacks between users Alice and Bob, escalating hostility in replies 5-10, and derailment from original topic.",
  "llm_score": 0.90,
  "toxicity_score": 0.75,
  "combined_score": 0.87,
  "features": {
    "key_indicators": [
      "User Alice: 'You clearly have no idea what you're talking about'",
      "User Bob: 'That's rich coming from someone who...'",
      "Escalating hostility pattern detected"
    ],
    "model": "gemini-2.5-pro"
  },
  "detected_at": "2025-10-15T14:30:00Z"
}
```

**Mediation:**
```json
{
  "mediation_id": "uuid-7890",
  "thread_id": "1a2b3c",
  "strategy_type": "combined",
  "content": "**Conflict Diagnosis**\n\nI notice this discussion has become quite heated. Let me help bridge the gap:\n\n**Common Ground:** Both of you clearly care deeply about this topic and want what's best.\n\n**Reframing:**\n- Alice, it sounds like you're concerned about accuracy and evidence-based discussion.\n- Bob, you seem focused on the practical implications and real-world impact.\n\n**Suggestion:** Could you both share what specific outcomes you'd like to see? This might reveal shared goals.",
  "confidence": 0.85,
  "metadata": {
    "diagnosis": {
      "conflict_type": "factual_disagreement",
      "severity": 6,
      "root_cause": "Different interpretations of evidence"
    },
    "common_ground": [
      "Both value evidence-based discussion",
      "Both want productive dialogue"
    ]
  },
  "generated_at": "2025-10-15T14:32:00Z",
  "model_used": "gemini-2.5-pro",
  "token_count": 287
}
```

### B.2 Error Responses

**Rate Limit:**
```json
{
  "error": "rate_limit_exceeded",
  "message": "API rate limit exceeded. Retry after 45 seconds.",
  "retry_after": 45,
  "limit": 60,
  "used": 60
}
```

**Validation Error:**
```json
{
  "error": "validation_error",
  "message": "Invalid request parameters",
  "details": [
    {
      "field": "thread_id",
      "issue": "Thread not found"
    }
  ]
}
```

---

**Document Status:** ✅ Complete
**Next Steps:** System implementation, testing, deployment
**Review Cycle:** Weekly during development
