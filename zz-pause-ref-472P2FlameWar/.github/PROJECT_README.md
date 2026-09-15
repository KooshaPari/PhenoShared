# 🔥 Flame War Mediation System - Project README

**Research Project:** LLM-based automated conflict mediation for Reddit
**Duration:** 30 days | **Team:** @jrpii + @kooshapari
**Status:** 🟢 Active | **Current Week:** Week 1

---

## 🎯 Project Overview

### What We're Building
An AI-powered system that:
1. **Detects** flame wars in Reddit threads (>75% accuracy)
2. **Analyzes** emotional states using valence-arousal model
3. **Generates** mediation interventions using LLMs (Gemini 2.5 Pro)
4. **Evaluates** effectiveness through simulations and metrics
5. **Visualizes** results in interactive dashboard

### Why It Matters
- Flame wars harm online communities and mental well-being
- Manual moderation is cognitively demanding and doesn't scale
- LLMs show promise in understanding nuanced conflicts
- Research contribution: Novel approach to automated mediation

### Key Innovation
- **Enhanced detection:** Ensemble of LLM + toxicity signals
- **Emotion-aware:** Valence-arousal model tracks escalation patterns
- **Dual-strategy mediation:** Judgment (diagnosis) + Steering (intervention)
- **Rigorous evaluation:** LLM-as-judge + user simulators + statistical analysis

---

## 👥 Team Structure

### @jrpii (James) - Data & Infrastructure Lead
**Primary Responsibilities:**
- Reddit data collection (PRAW crawler)
- Data cleaning and anonymization
- PostgreSQL database design
- FastAPI REST endpoints
- System monitoring and deployment

**Key Deliverables:**
- 200+ clean Reddit threads
- Thread context API (<1s response)
- Data quality dashboard
- API documentation

### @kooshapari (Koosha) - ML/AI Lead
**Primary Responsibilities:**
- Flame war detection (LLM-based)
- Emotion classification (valence-arousal)
- Mediation strategy implementation
- Evaluation framework
- Research analysis

**Key Deliverables:**
- Flame war detector (>75% F1)
- Emotion classifier
- Mediation pipeline
- LLM-as-judge evaluation
- Research findings report

---

## 📅 Project Timeline

```
┌─ WEEK 1 ─┬─ WEEK 2 ─┬─ WEEK 3 ─┬─ WEEK 4 ─┬─ WEEK 5 ─┐
│Foundation│   Scale  │ Mediation│ Evaluation│  Delivery │
│          │          │          │           │           │
│ Setup ✓  │  200+    │  Context │   Judge   │   Tests   │
│ Crawler  │ Threads  │    API   │ Simulator │    Docs   │
│ Basic AI │ Ensemble │ Judgment │ Dashboard │    Demo   │
│ 50 Data  │ Emotion  │ Steering │  Results  │  Present  │
│          │ API      │ Pipeline │           │           │
└──────────┴──────────┴──────────┴───────────┴───────────┘
   Day 7      Day 14     Day 21      Day 28      Day 30
   Demo       Demo       Demo        Demo        FINAL
```

### Integration Points (Every Friday)
- **Day 7:** 50 threads + basic detection working
- **Day 14:** API + ensemble + emotion pipeline
- **Day 21:** End-to-end mediation operational
- **Day 28:** Complete system with evaluation
- **Day 30:** Final presentation

---

## 🏗️ Architecture

### System Components
```
User/Dashboard
      ↓
  FastAPI
      ↓
┌─────────────────┐
│  Data Pipeline  │ → Reddit Crawler → Database
│  (James)        │
└─────────────────┘
      ↓
┌─────────────────┐
│  Detection      │ → LLM Detector → Toxicity → Ensemble
│  (Koosha)       │
└─────────────────┘
      ↓
┌─────────────────┐
│  Emotion        │ → VA Classifier → Trajectory Tracker
│  (Koosha)       │
└─────────────────┘
      ↓
┌─────────────────┐
│  Mediation      │ → Judgment → Steering → Combined
│  (Koosha)       │
└─────────────────┘
      ↓
┌─────────────────┐
│  Evaluation     │ → LLM Judge → User Sim → Metrics
│  (Koosha)       │
└─────────────────┘
```

### Tech Stack
- **Language:** Python 3.10+
- **Data:** PRAW, PostgreSQL, Redis
- **ML/AI:** OpenRouter (Gemini 2.5 Pro), PyTorch, Transformers
- **API:** FastAPI, Uvicorn
- **Dashboard:** Streamlit, Plotly
- **Infrastructure:** Docker, Docker Compose
- **CI/CD:** GitHub Actions

---

## 🚀 Getting Started

### Prerequisites
- Python 3.10+
- Docker Desktop
- Reddit API credentials
- OpenRouter API key
- 8GB RAM, 4 CPU cores

### Quick Start (15 min)
```bash
# 1. Clone and setup
git clone <repo-url>
cd P2
python3 -m venv .venv && source .venv/bin/activate

# 2. Install dependencies
pip install poetry
poetry install

# 3. Configure environment
cp .env.example .env
# Edit .env with your API keys

# 4. Start infrastructure
docker-compose up -d

# 5. Initialize database
python scripts/init_db.py

# 6. Verify setup
pytest tests/
```

### Development Workflow
```bash
# Start API server
uvicorn src.api.main:app --reload

# Run crawler
python scripts/crawl_reddit.py

# Run detector
python scripts/run_detection.py

# Start dashboard
streamlit run dashboard/app.py
```

---

## 📊 Current Status

### Completed ✅
- [x] Project documentation (4 major documents)
- [x] GitHub Project board setup
- [x] WBS created and assigned
- [x] Technology stack decided
- [x] Architecture designed

### In Progress 🟡
- [ ] Environment setup (Week 1, Day 1-2)
- [ ] Reddit crawler implementation (Week 1, Day 3-5)
- [ ] LLM client integration (Week 1, Day 1-2)

### Upcoming 🔵
- Week 2: Scale data + ensemble detection
- Week 3: Mediation strategies
- Week 4: Evaluation + dashboard
- Week 5: Final delivery

---

## 📈 Success Metrics

### Technical Targets
| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| Threads Collected | 200+ | 0 | 🔴 Not Started |
| Detection F1 Score | >0.75 | N/A | 🔴 Not Started |
| Emotion Correlation | >0.7 | N/A | 🔴 Not Started |
| Mediation Quality | >4/5 | N/A | 🔴 Not Started |
| API Latency (P95) | <3s | N/A | 🔴 Not Started |
| Test Coverage | >70% | 0% | 🔴 Not Started |

### Research Targets
| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| Labeled Samples | 100+ | 0 | 🔴 Not Started |
| Toxicity Reduction | >30% | N/A | 🔴 Not Started |
| Statistical Significance | p<0.05 | N/A | 🔴 Not Started |
| Simulation Success Rate | >60% | N/A | 🔴 Not Started |

### Budget Tracking
- **API Budget:** $200/month
- **Current Spend:** $0
- **Daily Burn:** $0/day (target: <$10/day)
- **Projected Total:** $0 (estimate: <$150)

---

## 🔗 Important Links

### Project Management
- **GitHub Project Board:** https://github.com/users/KooshaPari/projects/7
- **Repository:** https://github.com/KooshaPari/P2
- **Roadmap:** [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md)
- **Usage Guide:** [docs/GITHUB_PROJECT_GUIDE.md](../docs/GITHUB_PROJECT_GUIDE.md)

### Documentation
- **High-Level Strategy:** [docs/HIGH_LEVEL_STRATEGY.md](../docs/HIGH_LEVEL_STRATEGY.md)
- **Low-Level Implementation:** [docs/LOW_LEVEL_IMPLEMENTATION.md](../docs/LOW_LEVEL_IMPLEMENTATION.md)
- **Application Design:** [docs/APPLICATION_DESIGN_DOCUMENT.md](../docs/APPLICATION_DESIGN_DOCUMENT.md)
- **Implementation Walkthrough:** [docs/IMPLEMENTATION_WALKTHROUGH.md](../docs/IMPLEMENTATION_WALKTHROUGH.md)

### Work Breakdown
- **Complete WBS:** [WBS.md](../WBS.md)
- **James's Tasks:** [WBS_JAMES.md](../WBS_JAMES.md)
- **Koosha's Tasks:** [WBS_KOOSHA.md](../WBS_KOOSHA.md)

### External Resources
- **PRAW Docs:** https://praw.readthedocs.io/
- **OpenRouter:** https://openrouter.ai/docs
- **FastAPI:** https://fastapi.tiangolo.com/
- **Transformers:** https://huggingface.co/docs/transformers

---

## 🎓 Learning Resources

### For Data Collection (James)
- PRAW Tutorial: https://praw.readthedocs.io/en/stable/tutorials/index.html
- Async Python: https://realpython.com/async-io-python/
- FastAPI: https://fastapi.tiangolo.com/tutorial/

### For ML/AI (Koosha)
- Prompt Engineering: https://www.promptingguide.ai/
- OpenRouter Guide: https://openrouter.ai/docs/quick-start
- Emotion AI: Russell's Circumplex Model papers
- "Robots in the Middle" paper (2024)

### For Both
- SQLAlchemy Async: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html
- Docker Compose: https://docs.docker.com/compose/
- GitHub Projects: https://docs.github.com/en/issues/planning-and-tracking-with-projects

---

## 🤝 Collaboration Guidelines

### Code Review Process
1. Create feature branch: `feature/your-feature-name`
2. Make changes and commit
3. Push and create PR
4. Tag partner for review (@jrpii or @kooshapari)
5. Address feedback
6. Merge when approved

### Integration Protocol
**Before integrating:**
- Test your component independently
- Write integration tests
- Document API changes
- Notify partner of changes

**During integration:**
- Both on video call (or async with detailed notes)
- Test together in shared environment
- Debug issues collaboratively
- Document integration results

### Communication Expectations
- **Response time:** <4 hours during work hours
- **Blockers:** Flag immediately, don't wait for daily sync
- **Changes:** Notify partner if it affects their work
- **Questions:** Ask early, don't struggle alone for >1 hour

---

## 📋 Weekly Checklist

### Start of Week
- [ ] Review last week's integration results
- [ ] Check this week's assigned tasks in GitHub Projects
- [ ] Identify potential blockers early
- [ ] Align on week's goals with partner
- [ ] Update roadmap progress

### End of Week
- [ ] Complete Friday integration testing
- [ ] Run joint demo
- [ ] Update all task statuses in project
- [ ] Document week's learnings
- [ ] Plan next week together
- [ ] Update metrics and progress bars

### Daily
- [ ] Morning: Check GitHub Projects for today's tasks
- [ ] 15-min sync with partner
- [ ] Update task status throughout day
- [ ] EOD: Add notes on progress/blockers
- [ ] Commit and push code (if applicable)

---

## 🎬 Demo Schedule

### Weekly Demos (Every Friday)
**Purpose:** Show progress, validate integration, build confidence

**Format:**
- 15-minute presentation
- Live system demonstration
- Q&A and feedback
- Planning discussion

**Audience:** Team members (internal validation)

### Milestone Demos
**Week 2 (Day 14):** Detection + Emotion pipeline
**Week 3 (Day 21):** End-to-end mediation
**Week 4 (Day 28):** Complete system with evaluation
**Week 5 (Day 30):** Final stakeholder presentation

---

## 📞 Getting Help

### When Stuck
1. **Check documentation first** - Likely already answered
2. **Search GitHub Issues** - Maybe someone solved it
3. **Ask partner** - They might have context
4. **Stack Overflow/Discord** - For technical issues
5. **Create issue** - Document the problem

### Escalation Path
1. **Blocker < 1 hour:** Try to solve yourself
2. **Blocker 1-4 hours:** Ask partner
3. **Blocker > 4 hours:** Flag in daily sync, create task
4. **Critical blocker:** Immediate communication, adjust timeline

---

## 🏆 Definition of Success

### Minimum Viable Product (MVP)
By Day 30, we **must** have:
- ✅ 200+ Reddit threads collected
- ✅ Flame war detection working (>75% F1)
- ✅ Emotion classification operational
- ✅ Mediation generation functional
- ✅ Evaluation showing statistical significance
- ✅ Interactive dashboard
- ✅ Complete documentation
- ✅ Working demo

### Stretch Goals (Nice-to-Have)
If ahead of schedule:
- ⭐ Real-time intervention system
- ⭐ Fine-tuned emotion model
- ⭐ Multi-party mediation
- ⭐ Browser extension prototype

### Research Success
- 📊 Novel findings on LLM mediation effectiveness
- 📊 Reproducible methodology
- 📊 Dataset for future research
- 📊 Potential publication/presentation

---

## 🛠️ Project Management

### Tools Used
- **GitHub Projects:** Task tracking and roadmap
- **GitHub Issues:** Bug tracking and features
- **Pull Requests:** Code review and integration
- **GitHub Actions:** CI/CD automation
- **Slack/Discord:** Daily communication

### Reporting
- **Daily:** Task status updates in GitHub Projects
- **Weekly:** Integration demo + retrospective
- **Milestones:** Formal review of deliverables
- **Final:** Complete delivery package

---

## 📚 Documentation Index

### Project Planning
- [x] WBS.md - Complete work breakdown
- [x] WBS_JAMES.md - James's task list
- [x] WBS_KOOSHA.md - Koosha's task list
- [x] PROJECT_ROADMAP.md - Timeline and milestones
- [x] GITHUB_PROJECT_GUIDE.md - How to use the board

### Technical Documentation
- [x] HIGH_LEVEL_STRATEGY.md - System architecture
- [x] LOW_LEVEL_IMPLEMENTATION.md - Code specifications
- [x] APPLICATION_DESIGN_DOCUMENT.md - Complete design
- [x] IMPLEMENTATION_WALKTHROUGH.md - Step-by-step guide

### Future Documentation (Created During Project)
- [ ] API_DOCUMENTATION.md - REST endpoint reference
- [ ] RESEARCH_FINDINGS.md - Results and analysis
- [ ] DEPLOYMENT_GUIDE.md - How to deploy system
- [ ] USER_GUIDE.md - How to use the system

---

## 🎓 Key Learnings (Updated Weekly)

### Week 1
*To be updated during implementation*

### Week 2
*To be updated during implementation*

### Week 3
*To be updated during implementation*

### Week 4
*To be updated during implementation*

### Week 5
*To be updated during implementation*

---

## 📄 License & Ethics

### Data Usage
- Reddit data used for research purposes only
- All usernames anonymized (SHA-256 hashing)
- No PII stored or shared
- Compliance with Reddit API ToS

### AI Ethics
- No deployment without human oversight
- Bias testing and mitigation
- Transparent about AI-generated content
- Privacy-first design

### Open Source (If applicable)
- Code: MIT License
- Dataset: CC BY 4.0 (anonymized)
- Documentation: CC BY 4.0

---

## 🔄 Change Log

### Day 0 (Pre-implementation)
- ✅ Project initiated
- ✅ All documentation created
- ✅ GitHub Project configured
- ✅ Team assignments finalized
- ✅ Technology stack decided

### Week 1 Updates
*To be added daily during implementation*

---

**Project Board:** https://github.com/users/KooshaPari/projects/7
**Last Updated:** Day 0
**Next Milestone:** Week 1 Integration (Day 7)
**Status:** 🟢 Ready to Start
