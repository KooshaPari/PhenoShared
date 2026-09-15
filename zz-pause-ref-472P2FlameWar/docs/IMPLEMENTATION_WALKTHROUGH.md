# Implementation Walkthrough
## LLM-Based Social Media Flame War Mediation System

**Document Version:** 1.0
**Last Updated:** October 2025
**Authors:** Koosha Pari, James

---

## Executive Summary

This document provides a complete implementation walkthrough for the Flame War Mediation System, consolidating all design documents into a practical, step-by-step implementation guide.

### Quick Navigation
- **[High-Level Strategy](HIGH_LEVEL_STRATEGY.md)** - System architecture, technology decisions, phases
- **[Low-Level Implementation](LOW_LEVEL_IMPLEMENTATION.md)** - Code-level details, module specifications
- **[Application Design Document](APPLICATION_DESIGN_DOCUMENT.md)** - Complete system design, API specs, data models

---

## 1. Pre-Implementation Checklist

### Week 0: Preparation (Before Day 1)

**✅ Development Environment:**
- [ ] Python 3.10+ installed
- [ ] Docker Desktop installed
- [ ] VS Code or PyCharm set up
- [ ] Git configured
- [ ] PostgreSQL client (pgAdmin/DBeaver)

**✅ API Credentials:**
- [ ] Reddit API credentials obtained (https://www.reddit.com/prefs/apps)
  - Client ID
  - Client Secret
  - User agent string
- [ ] OpenRouter API key (https://openrouter.ai/keys)
- [ ] Google Perspective API key (optional, for toxicity)

**✅ Project Setup:**
- [ ] GitHub repository created
- [ ] Project board configured (https://github.com/users/KooshaPari/projects/7)
- [ ] Team access granted
- [ ] Initial README.md created

**✅ Knowledge Prerequisites:**
- [ ] Reviewed PRAW documentation
- [ ] Reviewed OpenRouter API docs
- [ ] Reviewed FastAPI basics
- [ ] Reviewed async Python patterns

---

## 2. Day-by-Day Implementation Guide

### 📅 Days 1-2: Project Initialization

**Goal:** Working development environment with all dependencies

**Steps:**

1. **Initialize Project Structure** (30 min)
   ```bash
   # Create directory structure
   mkdir -p P2/{src,tests,config,data,docs,scripts,notebooks}
   cd P2

   # Initialize git
   git init
   git remote add origin <your-repo-url>

   # Create .gitignore
   cat > .gitignore << 'EOF'
   __pycache__/
   *.pyc
   .env
   .venv/
   venv/
   *.db
   data/raw/*
   data/processed/*
   .DS_Store
   .pytest_cache/
   EOF
   ```

2. **Set Up Python Environment** (30 min)
   ```bash
   # Create virtual environment
   python3 -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate

   # Create pyproject.toml
   cat > pyproject.toml << 'EOF'
   [tool.poetry]
   name = "flame-war-mediator"
   version = "0.1.0"
   description = "LLM-based social media conflict mediation"
   authors = ["Koosha <you@example.com>", "James <james@example.com>"]

   [tool.poetry.dependencies]
   python = "^3.10"
   fastapi = "^0.108.0"
   uvicorn = "^0.25.0"
   praw = "^7.7.1"
   asyncpraw = "^7.7.1"
   openai = "^1.54.0"  # For OpenRouter
   transformers = "^4.36.0"
   torch = "^2.1.0"
   sqlalchemy = "^2.0.0"
   psycopg2-binary = "^2.9.0"
   redis = "^5.0.0"
   celery = "^5.3.0"
   pandas = "^2.1.0"
   numpy = "^1.26.0"
   pydantic = "^2.5.0"
   pydantic-settings = "^2.1.0"
   python-dotenv = "^1.0.0"

   [tool.poetry.dev-dependencies]
   pytest = "^7.4.0"
   pytest-asyncio = "^0.21.0"
   pytest-cov = "^4.1.0"
   ruff = "^0.1.0"
   mypy = "^1.7.0"

   [build-system]
   requires = ["poetry-core"]
   build-backend = "poetry.core.masonry.api"
   EOF

   # Install dependencies
   pip install poetry
   poetry install
   ```

3. **Configure Environment Variables** (15 min)
   ```bash
   # Create .env file
   cat > .env << 'EOF'
   # Reddit API
   REDDIT_CLIENT_ID=your_client_id_here
   REDDIT_CLIENT_SECRET=your_client_secret_here
   REDDIT_USER_AGENT="FlameWarMediator/1.0 by YourUsername"

   # OpenRouter API
   OPENROUTER_API_KEY=your_openrouter_key_here
   OPENROUTER_BASE_URL=https://openrouter.ai/api/v1

   # Database
   DATABASE_URL=postgresql://user:password@localhost:5432/flamewar

   # Redis
   REDIS_URL=redis://localhost:6379

   # Application
   ENV=development
   DEBUG=true
   LOG_LEVEL=INFO
   EOF

   # Create .env.example (without secrets)
   cp .env .env.example
   # Edit .env.example to remove actual secrets
   ```

4. **Set Up Docker Environment** (45 min)
   ```bash
   # Create Dockerfile
   cat > Dockerfile << 'EOF'
   FROM python:3.10-slim

   WORKDIR /app

   # Install system dependencies
   RUN apt-get update && apt-get install -y \
       build-essential \
       postgresql-client \
       && rm -rf /var/lib/apt/lists/*

   # Install Python dependencies
   COPY pyproject.toml poetry.lock* ./
   RUN pip install poetry && \
       poetry config virtualenvs.create false && \
       poetry install --no-interaction --no-ansi

   # Copy application code
   COPY src/ ./src/
   COPY config/ ./config/

   EXPOSE 8000

   CMD ["uvicorn", "src.api.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
   EOF

   # Create docker-compose.yml
   cat > docker-compose.yml << 'EOF'
   version: '3.8'

   services:
     api:
       build: .
       ports:
         - "8000:8000"
       environment:
         - DATABASE_URL=postgresql://user:password@db:5432/flamewar
         - REDIS_URL=redis://redis:6379
       env_file:
         - .env
       volumes:
         - ./src:/app/src
         - ./config:/app/config
       depends_on:
         - db
         - redis

     worker:
       build: .
       command: celery -A src.tasks.app worker --loglevel=info
       environment:
         - DATABASE_URL=postgresql://user:password@db:5432/flamewar
         - REDIS_URL=redis://redis:6379
       env_file:
         - .env
       depends_on:
         - db
         - redis

     db:
       image: postgres:15
       environment:
         POSTGRES_DB: flamewar
         POSTGRES_USER: user
         POSTGRES_PASSWORD: password
       ports:
         - "5432:5432"
       volumes:
         - pgdata:/var/lib/postgresql/data

     redis:
       image: redis:7-alpine
       ports:
         - "6379:6379"

   volumes:
     pgdata:
   EOF

   # Start services
   docker-compose up -d
   ```

5. **Create Basic Project Structure** (30 min)
   ```bash
   # Create module structure
   touch src/__init__.py
   mkdir -p src/{data,models,mediation,evaluation,api,llm,utils,config}
   touch src/data/__init__.py
   touch src/models/__init__.py
   touch src/mediation/__init__.py
   touch src/evaluation/__init__.py
   touch src/api/__init__.py
   touch src/llm/__init__.py
   touch src/utils/__init__.py
   touch src/config/__init__.py

   # Create test structure
   mkdir -p tests/{unit,integration,fixtures}
   touch tests/__init__.py
   touch tests/conftest.py
   ```

6. **Create Configuration Module** (45 min)
   ```python
   # src/config/settings.py
   from pydantic_settings import BaseSettings
   from typing import Optional

   class Settings(BaseSettings):
       # Reddit API
       reddit_client_id: str
       reddit_client_secret: str
       reddit_user_agent: str

       # OpenRouter API
       openrouter_api_key: str
       openrouter_base_url: str = "https://openrouter.ai/api/v1"

       # Database
       database_url: str

       # Redis
       redis_url: str

       # Application
       env: str = "development"
       debug: bool = True
       log_level: str = "INFO"

       class Config:
           env_file = ".env"
           case_sensitive = False

   settings = Settings()
   ```

7. **Set Up Logging** (30 min)
   ```python
   # src/utils/logger.py
   import logging
   import sys
   from src.config.settings import settings

   def setup_logger(name: str) -> logging.Logger:
       logger = logging.getLogger(name)
       logger.setLevel(settings.log_level)

       handler = logging.StreamHandler(sys.stdout)
       handler.setLevel(settings.log_level)

       formatter = logging.Formatter(
           '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
       )
       handler.setFormatter(formatter)

       logger.addHandler(handler)
       return logger
   ```

8. **Create Database Models** (1 hour)
   ```python
   # src/data/models.py
   from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
   from sqlalchemy.orm import declarative_base, sessionmaker
   from sqlalchemy import Column, String, Integer, Float, Text, DateTime, Boolean, ForeignKey
   from datetime import datetime

   Base = declarative_base()

   class Thread(Base):
       __tablename__ = "threads"

       id = Column(String(20), primary_key=True)
       subreddit = Column(String(50), nullable=False)
       title = Column(Text, nullable=False)
       author = Column(String(100))
       created_at = Column(DateTime, nullable=False)
       score = Column(Integer)
       crawled_at = Column(DateTime, default=datetime.utcnow)

   class Comment(Base):
       __tablename__ = "comments"

       id = Column(String(20), primary_key=True)
       thread_id = Column(String(20), ForeignKey('threads.id', ondelete='CASCADE'))
       parent_id = Column(String(20))
       author = Column(String(100))
       body = Column(Text, nullable=False)
       body_plain = Column(Text)
       score = Column(Integer)
       created_at = Column(DateTime, nullable=False)
       depth = Column(Integer, nullable=False)
       is_deleted = Column(Boolean, default=False)
       awards = Column(Integer, default=0)

   # Database initialization
   engine = create_async_engine(settings.database_url, echo=True)
   async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

   async def init_db():
       async with engine.begin() as conn:
           await conn.run_sync(Base.metadata.create_all)
   ```

9. **Test Setup** (30 min)
   ```python
   # tests/conftest.py
   import pytest
   import asyncio
   from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
   from sqlalchemy.orm import sessionmaker
   from src.data.models import Base

   @pytest.fixture(scope="session")
   def event_loop():
       loop = asyncio.get_event_loop_policy().new_event_loop()
       yield loop
       loop.close()

   @pytest.fixture
   async def db_session():
       engine = create_async_engine("sqlite+aiosqlite:///:memory:")
       async with engine.begin() as conn:
           await conn.run_sync(Base.metadata.create_all)

       async_session = sessionmaker(engine, class_=AsyncSession)
       async with async_session() as session:
           yield session
   ```

10. **Verify Setup** (15 min)
    ```bash
    # Run tests
    pytest tests/

    # Check type hints
    mypy src/

    # Lint code
    ruff check src/

    # Start API server (test)
    uvicorn src.api.main:app --reload
    ```

**✅ End of Day 2 Checkpoint:**
- [ ] All dependencies installed
- [ ] Docker environment running
- [ ] Database initialized
- [ ] Configuration working
- [ ] Tests passing
- [ ] Code quality checks passing

---

### 📅 Days 3-5: Data Collection (James)

**Goal:** Working Reddit crawler with 200+ threads collected

**Implementation Steps:**

1. **Create Reddit Client** (1 hour)
   ```python
   # src/data/crawlers/reddit_crawler.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 2.1
   ```

2. **Implement Thread Extractor** (2 hours)
   - Recursive comment traversal
   - Parent-child relationship tracking
   - Handle deleted comments

3. **Build Data Cleaner** (2 hours)
   ```python
   # src/data/processors/cleaner.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 2.2
   ```

4. **Create Checkpoint Manager** (1 hour)
   - Save crawl progress
   - Resume from checkpoint
   - Handle interruptions

5. **Implement Repository Layer** (2 hours)
   ```python
   # src/data/repositories/thread_repo.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 2.3
   ```

6. **Create Crawl Script** (1 hour)
   ```python
   # scripts/crawl_reddit.py
   import asyncio
   from src.data.crawlers.reddit_crawler import RedditCrawler
   from src.data.repositories.thread_repo import ThreadRepository

   async def main():
       subreddits = ["politics", "worldnews", "changemyview"]
       crawler = RedditCrawler(...)

       for subreddit in subreddits:
           async for submission in crawler.crawl_subreddit(subreddit, limit=70):
               comments = await crawler.extract_comments(submission)
               # Save to database
               ...

   if __name__ == "__main__":
       asyncio.run(main())
   ```

7. **Run Initial Crawl** (2-3 hours)
   ```bash
   python scripts/crawl_reddit.py
   ```

8. **Verify Data Quality** (1 hour)
   - Check for PII
   - Validate thread structure
   - Confirm 200+ threads collected

**✅ End of Day 5 Checkpoint:**
- [ ] 200+ threads collected
- [ ] All data cleaned and anonymized
- [ ] Database populated
- [ ] Quality metrics acceptable

---

### 📅 Days 6-9: Detection & Emotion (Koosha)

**Goal:** Flame war detector + emotion classifier working

**Implementation Steps:**

1. **Set Up OpenRouter Client** (1 hour)
   ```python
   # src/llm/clients/openrouter.py
   from openai import AsyncOpenAI
   from src.config.settings import settings

   class OpenRouterClient:
       def __init__(self):
           self.client = AsyncOpenAI(
               base_url=settings.openrouter_base_url,
               api_key=settings.openrouter_api_key
           )

       async def generate(self, prompt: str, **kwargs):
           response = await self.client.chat.completions.create(
               model=kwargs.get("model", "google/gemini-2.5-pro"),
               messages=[{"role": "user", "content": prompt}],
               temperature=kwargs.get("temperature", 0.7),
               max_tokens=kwargs.get("max_tokens", 1000)
           )
           return response.choices[0].message.content
   ```

2. **Implement Flame War Detector** (3 hours)
   ```python
   # src/models/detection/flame_war_detector.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 3.1
   ```

3. **Add Toxicity Classifier** (2 hours)
   ```python
   # src/models/detection/toxicity_classifier.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 3.2
   ```

4. **Create Ensemble Detector** (1 hour)
   ```python
   # src/models/detection/ensemble.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 3.3
   ```

5. **Test Detection** (2 hours)
   ```python
   # tests/unit/test_detector.py
   import pytest
   from src.models.detection.flame_war_detector import FlameWarDetector

   @pytest.mark.asyncio
   async def test_detection(sample_thread):
       detector = FlameWarDetector(llm_client)
       result = await detector.detect(sample_thread)
       assert result.confidence > 0.0
   ```

6. **Label Dataset** (3-4 hours)
   ```bash
   python scripts/label_dataset.py
   ```

7. **Implement Emotion Classifier** (3 hours)
   ```python
   # src/models/emotion/valence_arousal.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 4.1
   ```

8. **Add Trajectory Tracking** (2 hours)
   ```python
   # src/models/emotion/trajectory.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 4.2
   ```

9. **Validate Emotion Model** (1 hour)
   - Test on sample comments
   - Verify valence/arousal scores
   - Check trajectory detection

**✅ End of Day 9 Checkpoint:**
- [ ] Flame war detector working (>75% accuracy)
- [ ] 100+ labeled samples
- [ ] Emotion classifier operational
- [ ] Trajectory tracking functional

---

### 📅 Days 10-14: Mediation System (Koosha)

**Goal:** Complete mediation pipeline working

**Implementation Steps:**

1. **Research Mediation Frameworks** (4 hours)
   - Read conflict resolution literature
   - Study "Robots in the Middle" paper
   - Design intervention taxonomy

2. **Create Prompt Templates** (2 hours)
   ```yaml
   # config/prompts.yaml
   flame_war_detection:
     system: "You are an expert content moderator..."
     template: |
       TASK: Determine if the following Reddit thread contains a flame war...

   judgment_diagnosis:
     system: "You are an expert mediator..."
     template: |
       TASK: Diagnose the nature and root cause of this conflict...

   steering_reframe:
     system: "You are a skilled mediator..."
     template: |
       TASK: Reframe the hostile messages below...
   ```

3. **Implement Judgment Strategy** (4 hours)
   ```python
   # src/mediation/strategies/judgment.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 5.2
   ```

4. **Implement Steering Strategy** (4 hours)
   ```python
   # src/mediation/strategies/steering.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 5.3
   ```

5. **Create Mediator Class** (2 hours)
   ```python
   # src/mediation/mediator.py
   class Mediator:
       def __init__(self, llm_client):
           self.judgment_strategy = JudgmentStrategy(llm_client)
           self.steering_strategy = SteeringStrategy(llm_client)

       async def mediate(self, context: ThreadContext, strategy="combined"):
           if strategy == "judgment":
               return await self.judgment_strategy.generate(context)
           elif strategy == "steering":
               return await self.steering_strategy.generate(context)
           else:  # combined
               diagnosis = await self.judgment_strategy.generate(context)
               steering = await self.steering_strategy.reframe_hostile_messages(
                   context, diagnosis.metadata
               )
               return self._combine_responses(diagnosis, steering)
   ```

6. **Build Integration Pipeline** (3 hours)
   ```python
   # src/services/mediation_service.py
   class MediationService:
       async def process_thread(self, thread_id: str):
           # 1. Detect flame war
           detection = await flame_war_detector.detect(thread)

           # 2. Classify emotions
           trajectory = await emotion_classifier.analyze_trajectory(thread)

           # 3. Create context
           context = ThreadContext(
               thread=thread,
               flame_war_detection=detection,
               emotion_trajectory=trajectory,
               toxicity_scores=toxicity_scores
           )

           # 4. Generate mediation
           mediation = await mediator.mediate(context)

           return mediation
   ```

7. **Test Mediation** (3 hours)
   - Test on labeled flame wars
   - Verify response quality
   - Measure latency

8. **Iterate on Prompts** (4 hours)
   - Test 10+ prompt variations
   - Measure quality improvements
   - Optimize for consistency

**✅ End of Day 14 Checkpoint:**
- [ ] Judgment tasks working
- [ ] Steering tasks working
- [ ] Full pipeline operational
- [ ] Response quality acceptable (>4/5)

---

### 📅 Days 15-18: API & Integration (James)

**Goal:** REST API with all endpoints functional

**Implementation Steps:**

1. **Create FastAPI App** (2 hours)
   ```python
   # src/api/main.py
   from fastapi import FastAPI, HTTPException, Depends
   from src.api.routes import detection, emotion, mediation, health

   app = FastAPI(
       title="Flame War Mediator API",
       version="1.0.0",
       description="LLM-based social media conflict mediation"
   )

   app.include_router(health.router, prefix="/health", tags=["health"])
   app.include_router(detection.router, prefix="/api/v1/detect", tags=["detection"])
   app.include_router(emotion.router, prefix="/api/v1/emotion", tags=["emotion"])
   app.include_router(mediation.router, prefix="/api/v1/mediate", tags=["mediation"])
   ```

2. **Implement API Routes** (4 hours)
   ```python
   # src/api/routes/detection.py
   from fastapi import APIRouter, Depends
   from src.api.models import FlameWarDetectionRequest, FlameWarDetectionResponse

   router = APIRouter()

   @router.post("/flame-war", response_model=FlameWarDetectionResponse)
   async def detect_flame_war(
       request: FlameWarDetectionRequest,
       detector: FlameWarDetector = Depends(get_detector)
   ):
       thread = await get_thread(request.thread_id)
       result = await detector.detect(thread)
       return FlameWarDetectionResponse(**result.dict())
   ```

3. **Add Request/Response Models** (2 hours)
   ```python
   # src/api/models.py
   from pydantic import BaseModel
   from typing import Optional, List

   class FlameWarDetectionRequest(BaseModel):
       thread_id: str

   class FlameWarDetectionResponse(BaseModel):
       thread_id: str
       label: str
       confidence: float
       justification: str
       # ...
   ```

4. **Implement Dependency Injection** (2 hours)
   ```python
   # src/api/dependencies.py
   from functools import lru_cache
   from src.models.detection.flame_war_detector import FlameWarDetector

   @lru_cache()
   def get_llm_client():
       return OpenRouterClient()

   def get_detector(client = Depends(get_llm_client)):
       return FlameWarDetector(client)
   ```

5. **Add Authentication** (2 hours)
   ```python
   # src/api/auth.py
   from fastapi import Security, HTTPException
   from fastapi.security import APIKeyHeader

   api_key_header = APIKeyHeader(name="X-API-Key")

   async def verify_api_key(api_key: str = Security(api_key_header)):
       if api_key != settings.api_key:
           raise HTTPException(status_code=403, detail="Invalid API key")
       return api_key
   ```

6. **Implement Rate Limiting** (2 hours)
   ```python
   # src/api/middleware/rate_limit.py
   from fastapi import Request
   import time

   class RateLimitMiddleware:
       def __init__(self, app, requests_per_minute=60):
           # Implementation...
   ```

7. **Add API Documentation** (1 hour)
   - OpenAPI schema auto-generated by FastAPI
   - Add examples and descriptions
   - Test with Swagger UI

8. **Test API** (2 hours)
   ```python
   # tests/integration/test_api.py
   from fastapi.testclient import TestClient
   from src.api.main import app

   client = TestClient(app)

   def test_detect_flame_war():
       response = client.post("/api/v1/detect/flame-war", json={"thread_id": "test123"})
       assert response.status_code == 200
   ```

**✅ End of Day 18 Checkpoint:**
- [ ] All API endpoints working
- [ ] Authentication implemented
- [ ] Rate limiting active
- [ ] API documentation complete

---

### 📅 Days 19-22: Evaluation Framework (Koosha)

**Goal:** Complete evaluation system operational

**Implementation Steps:**

1. **Implement LLM Judge** (4 hours)
   ```python
   # src/evaluation/judges/llm_judge.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 6.1
   ```

2. **Create Multi-Judge Ensemble** (2 hours)
   - GPT-4 judge
   - Claude judge
   - Gemini judge
   - Aggregate scores

3. **Build User Simulator** (4 hours)
   ```python
   # src/evaluation/simulators/persona.py
   # Copy implementation from LOW_LEVEL_IMPLEMENTATION.md Section 6.2
   ```

4. **Implement Simulation Loop** (3 hours)
   ```python
   # src/evaluation/simulators/simulator.py
   async def simulate_mediation(thread, mediator, max_turns=10):
       persona_a = PersonaGenerator.create_from_comment(...)
       persona_b = PersonaGenerator.create_from_comment(...)

       for turn in range(max_turns):
           mediation = await mediator.generate(...)
           response_a = await persona_a.respond_to(mediation)
           response_b = await persona_b.respond_to(mediation)

           if is_resolved(response_a, response_b):
               return SimulationResult(success=True, turns=turn)

       return SimulationResult(success=False, turns=max_turns)
   ```

5. **Create Metrics Module** (3 hours)
   ```python
   # src/evaluation/metrics.py
   def calculate_toxicity_reduction(baseline, treatment):
       baseline_toxicity = np.mean([get_toxicity(t) for t in baseline])
       treatment_toxicity = np.mean([get_toxicity(t) for t in treatment])
       return (baseline_toxicity - treatment_toxicity) / baseline_toxicity

   def statistical_significance(baseline, treatment):
       from scipy.stats import ttest_ind
       t_stat, p_value = ttest_ind(baseline, treatment)
       return p_value < 0.05
   ```

6. **Run Evaluation Experiments** (4 hours)
   ```python
   # scripts/run_evaluation.py
   async def main():
       # Get flame war threads
       flame_wars = await repo.find_threads(has_flame_war=True, limit=50)

       # Baseline (no mediation)
       baseline_toxicity = [calculate_thread_toxicity(t) for t in flame_wars]

       # Treatment (with mediation)
       results = []
       for thread in flame_wars:
           mediation = await mediator.mediate(thread)
           simulation = await simulator.simulate(thread, mediation)
           results.append(simulation)

       # Calculate metrics
       success_rate = sum(r.success for r in results) / len(results)
       avg_turns = np.mean([r.turns for r in results])

       print(f"Success rate: {success_rate:.2%}")
       print(f"Average turns to resolution: {avg_turns:.1f}")
   ```

7. **Comparative Analysis** (3 hours)
   - Judgment vs. Steering vs. Combined
   - Different LLM models
   - Statistical significance testing

8. **Document Results** (2 hours)
   - Create results report
   - Generate visualizations
   - Prepare findings

**✅ End of Day 22 Checkpoint:**
- [ ] LLM-as-judge working
- [ ] User simulator operational
- [ ] Metrics calculated
- [ ] Statistical tests complete

---

### 📅 Days 23-26: Dashboard & Visualization (Both)

**Goal:** Interactive dashboard for results exploration

**Implementation Steps:**

1. **Set Up Streamlit** (1 hour)
   ```bash
   mkdir dashboard
   cd dashboard

   cat > app.py << 'EOF'
   import streamlit as st
   import pandas as pd
   import plotly.express as px
   import requests

   st.title("Flame War Mediation Dashboard")

   # Sidebar
   st.sidebar.header("Filters")
   subreddit = st.sidebar.selectbox("Subreddit", ["politics", "worldnews", "all"])

   # Main content
   tab1, tab2, tab3 = st.tabs(["Overview", "Thread Explorer", "Evaluation"])

   with tab1:
       st.header("System Overview")
       # Display metrics...

   with tab2:
       st.header("Thread Explorer")
       # Thread selection and visualization...

   with tab3:
       st.header("Evaluation Results")
       # Show evaluation metrics...
   EOF
   ```

2. **Create Overview Tab** (3 hours)
   - Total threads analyzed
   - Flame wars detected
   - Mediations generated
   - Success metrics

3. **Build Thread Explorer** (4 hours)
   ```python
   # dashboard/thread_explorer.py
   def render_thread_explorer():
       threads = fetch_threads()
       selected = st.selectbox("Select thread", threads)

       # Display thread
       st.subheader(selected.title)
       for comment in selected.comments:
           with st.expander(f"{comment.author}: {comment.body[:100]}..."):
               st.write(comment.body_plain)

               # Show emotion
               emotion = get_emotion(comment.id)
               st.metric("Valence", f"{emotion.valence:.2f}")
               st.metric("Arousal", f"{emotion.arousal:.2f}")

       # Show mediation
       mediation = get_mediation(selected.id)
       st.subheader("AI Mediation")
       st.write(mediation.content)
   ```

4. **Add Emotion Visualization** (3 hours)
   ```python
   # dashboard/emotion_viz.py
   def plot_emotion_trajectory(trajectory):
       fig = px.line(
           x=trajectory.timestamps,
           y=[trajectory.valence_series, trajectory.arousal_series],
           labels={'value': 'Score', 'variable': 'Dimension'},
           title='Emotional Trajectory'
       )
       st.plotly_chart(fig)

       # Highlight escalation points
       for point in trajectory.escalation_points:
           st.warning(f"Escalation at comment {point}")
   ```

5. **Create Evaluation Visualizations** (4 hours)
   ```python
   # dashboard/evaluation_viz.py
   def render_evaluation_results():
       results = fetch_evaluation_results()

       # Success rate
       st.metric("Success Rate", f"{results.success_rate:.1%}")

       # Judge scores
       fig = px.box(
           results.judge_scores,
           x='criterion',
           y='score',
           color='judge',
           title='LLM Judge Scores by Criterion'
       )
       st.plotly_chart(fig)

       # Statistical significance
       if results.p_value < 0.05:
           st.success(f"Statistically significant (p={results.p_value:.4f})")
       else:
           st.warning(f"Not significant (p={results.p_value:.4f})")
   ```

6. **Add Comparative Analysis** (2 hours)
   - Strategy comparison charts
   - Model comparison tables
   - Cost analysis

7. **Test Dashboard** (2 hours)
   ```bash
   streamlit run dashboard/app.py
   ```

8. **Deploy Dashboard** (1 hour)
   ```bash
   # Add to docker-compose.yml
   dashboard:
     build: ./dashboard
     ports:
       - "8501:8501"
     depends_on:
       - api
   ```

**✅ End of Day 26 Checkpoint:**
- [ ] Dashboard operational
- [ ] All visualizations working
- [ ] Interactive exploration functional
- [ ] Results clearly presented

---

### 📅 Days 27-28: Testing & Documentation (Both)

**Goal:** Complete test suite and documentation

**Implementation Steps:**

1. **Write Unit Tests** (4 hours)
   ```python
   # tests/unit/test_crawler.py
   # tests/unit/test_detector.py
   # tests/unit/test_emotion.py
   # tests/unit/test_mediator.py
   # tests/unit/test_evaluator.py
   ```

2. **Integration Tests** (3 hours)
   ```python
   # tests/integration/test_pipeline.py
   @pytest.mark.asyncio
   async def test_full_pipeline():
       # Crawl thread
       thread = await crawler.crawl_thread("test_id")

       # Detect flame war
       detection = await detector.detect(thread)

       # Classify emotions
       trajectory = await emotion_classifier.analyze(thread)

       # Generate mediation
       mediation = await mediator.generate(...)

       # Evaluate
       evaluation = await judge.evaluate(mediation, ...)

       assert all steps successful
   ```

3. **Performance Tests** (2 hours)
   ```python
   # tests/performance/test_latency.py
   async def test_api_latency():
       start = time.time()
       response = await client.post("/api/v1/mediate/generate", ...)
       latency = time.time() - start
       assert latency < 3.0  # Target: <3s
   ```

4. **Create API Documentation** (2 hours)
   ```markdown
   # docs/API_DOCUMENTATION.md

   ## Authentication
   All endpoints require API key in header: `X-API-Key: your_key`

   ## Endpoints

   ### POST /api/v1/detect/flame-war
   Detect flame war in thread.

   **Request:**
   ```json
   {
     "thread_id": "abc123"
   }
   ```

   **Response:**
   ```json
   {
     "label": "FLAME_WAR",
     "confidence": 0.87,
     ...
   }
   ```
   ```

5. **Write User Guide** (3 hours)
   ```markdown
   # docs/USER_GUIDE.md

   ## Getting Started

   ### 1. Installation
   \```bash
   git clone ...
   cd P2
   docker-compose up -d
   \```

   ### 2. Collect Data
   \```bash
   python scripts/crawl_reddit.py
   \```

   ### 3. Run Analysis
   \```bash
   python scripts/run_evaluation.py
   \```

   ### 4. View Results
   \```bash
   streamlit run dashboard/app.py
   \```
   ```

6. **Create Architecture Documentation** (2 hours)
   - System diagrams
   - Component descriptions
   - Data flow explanations

7. **Write Research Findings** (3 hours)
   ```markdown
   # docs/RESEARCH_FINDINGS.md

   ## Methodology
   - Data: 200+ Reddit threads from 3 subreddits
   - Detection: LLM-based (Gemini 2.5 Pro) + toxicity ensemble
   - Mediation: Judgment + steering strategies
   - Evaluation: LLM-as-judge + user simulators

   ## Results
   ### Flame War Detection
   - Accuracy: 82%
   - Precision: 78%
   - Recall: 85%

   ### Mediation Effectiveness
   - Success rate: 67% (simulated)
   - Toxicity reduction: 42% (p<0.01)
   - LLM judge scores: 4.2/5 average

   ## Discussion
   ...
   ```

8. **Code Documentation** (2 hours)
   - Add docstrings
   - Type hints
   - Inline comments

**✅ End of Day 28 Checkpoint:**
- [ ] Test coverage >70%
- [ ] All documentation complete
- [ ] Code well-commented
- [ ] Research findings documented

---

### 📅 Days 29-30: Final Delivery & Presentation

**Goal:** Complete system ready for demo

**Implementation Steps:**

1. **Final Testing** (3 hours)
   - Run full test suite
   - Fix any bugs
   - Performance optimization

2. **Create Demo Script** (2 hours)
   ```python
   # scripts/demo.py
   async def run_demo():
       print("=== Flame War Mediation System Demo ===\n")

       # 1. Show a flame war
       thread = await repo.get_thread("example_flame_war_id")
       print(f"Thread: {thread.title}")
       print(f"Comments: {len(thread.comments)}")

       # 2. Detect flame war
       detection = await detector.detect(thread)
       print(f"\nFlame War Detected: {detection.label} ({detection.confidence:.0%})")

       # 3. Show emotions
       trajectory = await emotion_classifier.analyze(thread)
       print(f"Emotional Trend: {trajectory.trend}")

       # 4. Generate mediation
       mediation = await mediator.generate(...)
       print(f"\nAI Mediation:\n{mediation.content}")

       # 5. Evaluate
       evaluation = await judge.evaluate(mediation, ...)
       print(f"\nQuality Score: {evaluation.overall_score:.1f}/5")
   ```

3. **Prepare Presentation** (4 hours)
   ```markdown
   # Presentation Outline

   ## 1. Introduction (3 min)
   - Problem: Online flame wars harm communities
   - Solution: AI-powered mediation

   ## 2. System Overview (5 min)
   - Architecture diagram
   - Key components

   ## 3. Live Demo (10 min)
   - Show real flame war
   - Detection process
   - Emotion analysis
   - Mediation generation
   - Evaluation results

   ## 4. Results (5 min)
   - Detection accuracy: 82%
   - Mediation success: 67%
   - Toxicity reduction: 42%

   ## 5. Lessons Learned (3 min)
   - What worked well
   - Challenges faced
   - Future improvements

   ## 6. Q&A (4 min)
   ```

4. **Create Case Studies** (3 hours)
   - Select 5 representative examples
   - Document before/after
   - Prepare visualizations

5. **Record Demo Video** (2 hours)
   - Screen recording
   - Voiceover explanation
   - 5-10 minute duration

6. **Final Cleanup** (2 hours)
   - Remove debug code
   - Clean up comments
   - Organize files

7. **Deployment Preparation** (2 hours)
   - Create deployment guide
   - Set up production config
   - Security checklist

8. **Final Review** (2 hours)
   - Code review
   - Documentation review
   - Test all features

9. **Presentation Rehearsal** (2 hours)
   - Practice demo
   - Time presentation
   - Prepare for questions

10. **Delivery** (Day 30)
    - Final presentation
    - Live demo
    - Q&A session
    - Project handoff

**✅ Final Delivery Checklist:**
- [ ] All code complete and tested
- [ ] Documentation finalized
- [ ] Demo prepared and rehearsed
- [ ] Presentation ready
- [ ] Video recorded
- [ ] GitHub repository clean
- [ ] Results documented
- [ ] Ready for handoff

---

## 3. Quick Reference

### Essential Commands

```bash
# Start development environment
docker-compose up -d

# Run API server
uvicorn src.api.main:app --reload

# Run tests
pytest tests/ -v --cov=src

# Run crawler
python scripts/crawl_reddit.py

# Run evaluation
python scripts/run_evaluation.py

# Start dashboard
streamlit run dashboard/app.py

# Code quality
ruff check src/
mypy src/
pytest tests/ --cov=src --cov-report=html
```

### Common Issues & Solutions

**Issue: Reddit API rate limit exceeded**
- Solution: Implement caching, add delays, use multiple API keys

**Issue: LLM API too expensive**
- Solution: Cache responses, use smaller models for filtering, batch requests

**Issue: Database connection errors**
- Solution: Check PostgreSQL is running, verify DATABASE_URL, check permissions

**Issue: Tests failing**
- Solution: Check fixtures, verify mocks, ensure async tests use pytest-asyncio

**Issue: Dashboard not loading**
- Solution: Check API is running, verify port 8501, check Streamlit logs

### Key Metrics to Track

**Development:**
- Test coverage: >70%
- API latency: <3s
- Code quality: Ruff/Mypy passing

**Research:**
- Threads collected: 200+
- Flame wars labeled: 100+
- Detection F1: >0.75
- Mediation quality: >4/5
- Statistical significance: p<0.05

---

## 4. Success Criteria Summary

### Technical Success
✅ System Components:
- [ ] Reddit crawler operational
- [ ] Flame war detector >75% F1
- [ ] Emotion classifier working
- [ ] Mediation generator functional
- [ ] Evaluation framework complete
- [ ] API with all endpoints
- [ ] Interactive dashboard

✅ Quality Metrics:
- [ ] Test coverage >70%
- [ ] API latency <3s
- [ ] Code quality checks passing
- [ ] Documentation complete

### Research Success
✅ Deliverables:
- [ ] 200+ threads collected
- [ ] 100+ labeled samples
- [ ] Mediation effectiveness analysis
- [ ] Statistical significance (p<0.05)
- [ ] Research findings documented

✅ Presentation:
- [ ] Live demo prepared
- [ ] Case studies documented
- [ ] Video demonstration
- [ ] Final presentation ready

---

**Document Status:** ✅ Complete
**Implementation Ready:** Yes
**Estimated Time:** 30 days with 2-person team
**Next Action:** Begin Day 1 implementation
