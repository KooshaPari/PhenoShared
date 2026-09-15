# 🗺️ Project Roadmap
## LLM-Based Flame War Mediation System

**Project Duration:** 30 days
**Team:** @jrpii (Data/Infrastructure) + @kooshapari (ML/AI)
**Goal:** Automated conflict detection and AI-mediated de-escalation for Reddit

---

## 📅 Timeline Overview

**Project Start Date:** October 6, 2025 (Day 0)
**Project End Date:** November 5, 2025 (Day 30)

```
┌─────────────────────────────────────────────────────────────┐
│                    30-DAY PROJECT TIMELINE                   │
│              Oct 6, 2025 → Nov 5, 2025                       │
└─────────────────────────────────────────────────────────────┘

Week 1 (Oct 7-13): FOUNDATION          [████████░░] 80% Setup
  ├── Environment Setup     [████████░░] Complete
  ├── Data Collection       [██████░░░░] In Progress
  └── Basic Detection       [████░░░░░░] Starting

Week 2 (Oct 14-20): INTELLIGENCE        [░░░░░░░░░░] Not Started
  ├── Scale Data Pipeline   [░░░░░░░░░░] Pending
  ├── Ensemble Detection    [░░░░░░░░░░] Pending
  └── Emotion Analysis      [░░░░░░░░░░] Pending

Week 3 (Oct 21-27): MEDIATION           [░░░░░░░░░░] Not Started
  ├── Context API           [░░░░░░░░░░] Pending
  ├── Judgment Strategy     [░░░░░░░░░░] Pending
  └── Steering Strategy     [░░░░░░░░░░] Pending

Week 4 (Oct 28 - Nov 3): EVALUATION     [░░░░░░░░░░] Not Started
  ├── LLM Judges            [░░░░░░░░░░] Pending
  ├── User Simulators       [░░░░░░░░░░] Pending
  └── Dashboard             [░░░░░░░░░░] Pending

Week 5 (Nov 4-5): DELIVERY              [░░░░░░░░░░] Not Started
  ├── Final Testing         [░░░░░░░░░░] Pending
  ├── Documentation         [░░░░░░░░░░] Pending
  └── Presentation          [░░░░░░░░░░] Pending
```

### 📆 Calendar View

| Week | Dates | Days | Phase | Key Milestone |
|------|-------|------|-------|---------------|
| **Week 1** | Oct 7-13, 2025 | 1-7 | Foundation | 50 threads + basic detector |
| **Week 2** | Oct 14-20, 2025 | 8-14 | Intelligence | 200 threads + emotion analysis |
| **Week 3** | Oct 21-27, 2025 | 15-21 | Mediation | Full mediation pipeline |
| **Week 4** | Oct 28 - Nov 3, 2025 | 22-28 | Evaluation | Dashboard + results |
| **Week 5** | Nov 4-5, 2025 | 29-30 | Delivery | Final presentation |

---

## 🎯 Major Milestones

### ✅ Milestone 0: Project Kickoff (Day 0 - Oct 6, 2025)
**Status:** COMPLETE
**Date Completed:** October 6, 2025
**Completed:** Project setup, documentation, GitHub Projects configured

**Deliverables:**
- [x] Complete WBS created
- [x] GitHub Project board set up
- [x] All documentation written (4 major docs)
- [x] Team roles assigned
- [x] Technology stack decided

---

### 🟡 Milestone 1: Foundation Complete (Day 7 - Oct 13, 2025)
**Status:** IN PROGRESS
**Start Date:** October 7, 2025
**Target Date:** October 13, 2025 (End of Week 1)

**Success Criteria:**
- [ ] 50+ Reddit threads collected and cleaned
- [ ] PostgreSQL database operational
- [ ] Basic LLM-based flame war detector working (>70% accuracy on manual check)
- [ ] OpenRouter API integration functional
- [ ] Shared database accessible to both team members
- [ ] First joint demo: "Detected X flame wars in 50 threads"

**Critical Path:**
1. @jrpii: Reddit crawler → Data cleaning → Database storage
2. @kooshapari: OpenRouter setup → Prompt engineering → Basic detector

**Risks:**
- Reddit API rate limits
- Data quality issues
- LLM API costs

---

### 🔵 Milestone 2: Intelligence Layer (Day 14 - Oct 20, 2025)
**Status:** NOT STARTED
**Start Date:** October 14, 2025
**Target Date:** October 20, 2025 (End of Week 2)
**Depends On:** Milestone 1

**Success Criteria:**
- [ ] 200+ threads in database across 3 subreddits
- [ ] REST API with /threads endpoints operational
- [ ] Ensemble flame war detector (LLM + toxicity) achieving >75% F1
- [ ] Emotion classifier analyzing valence and arousal
- [ ] 100+ threads labeled with flame war status
- [ ] Emotional trajectory tracking working

**Critical Path:**
1. @jrpii: Scale crawling → Build API → HuggingFace integration
2. @kooshapari: Toxicity classifier → Ensemble → Emotion model

**Risks:**
- API endpoint delays
- Model accuracy below target
- Integration complexity

---

### 🔵 Milestone 3: Mediation Engine (Day 21 - Oct 27, 2025)
**Status:** NOT STARTED
**Start Date:** October 21, 2025
**Target Date:** October 27, 2025 (End of Week 3)
**Depends On:** Milestone 2

**Success Criteria:**
- [ ] Thread Context API delivering full context in <1s
- [ ] Judgment strategy diagnosing conflicts (type, severity, root cause)
- [ ] Steering strategy generating interventions (reframing, common ground)
- [ ] End-to-end mediation pipeline operational
- [ ] 20+ mediations generated and validated
- [ ] Both team members confirm mediation quality (>4/5 average)

**Critical Path:**
1. @jrpii: Context service → Caching → API optimization
2. @kooshapari: Mediation research → Prompt design → Strategy implementation

**Risks:**
- Mediation quality varies significantly
- Context window management issues
- Prompt engineering takes longer than expected

---

### 🔵 Milestone 4: Evaluation & Visualization (Day 28 - Nov 3, 2025)
**Status:** NOT STARTED
**Start Date:** October 28, 2025
**Target Date:** November 3, 2025 (End of Week 4)
**Depends On:** Milestone 3

**Success Criteria:**
- [ ] LLM-as-a-Judge evaluation complete (3 models as judges)
- [ ] User simulator generating realistic responses
- [ ] Statistical analysis showing significance (p < 0.05)
- [ ] Interactive Streamlit dashboard deployed
- [ ] 50+ threads evaluated with results
- [ ] Stakeholder demo successfully delivered

**Critical Path:**
1. @jrpii: Simulation infra → Dashboard data layer → Integration tests
2. @kooshapari: Judge implementation → Simulators → Dashboard analysis

**Risks:**
- Evaluation subjectivity
- Dashboard complexity
- Statistical power insufficient

---

### 🔵 Milestone 5: Final Delivery (Day 30 - Nov 5, 2025)
**Status:** NOT STARTED
**Start Date:** November 4, 2025
**Target Date:** November 5, 2025 (End of Week 5)
**Depends On:** Milestone 4

**Success Criteria:**
- [ ] All tests passing (>70% code coverage)
- [ ] Complete documentation delivered
- [ ] Final presentation rehearsed and ready
- [ ] Live demo working flawlessly
- [ ] Research findings documented
- [ ] System handed off successfully

**Critical Path:**
1. Both: Testing → Documentation → Presentation → Delivery

**Risks:**
- Last-minute bugs
- Demo failures
- Incomplete documentation

---

## 🚀 Feature Roadmap

### Core Features (Must-Have - Days 1-30)

#### Phase 1: Data Foundation
- [x] **Environment Setup** - Python, Docker, PostgreSQL, Redis
- [ ] **Reddit Crawler** - Async PRAW with rate limiting and checkpointing
- [ ] **Data Cleaning** - PII removal, anonymization, bot filtering
- [ ] **Database Layer** - PostgreSQL schema with repositories
- [ ] **Initial Dataset** - 200+ threads from controversial subreddits

#### Phase 2: Detection & Analysis
- [ ] **LLM Integration** - OpenRouter API with Gemini 2.5 Pro
- [ ] **Flame War Detector** - Zero-shot classification with confidence scoring
- [ ] **Toxicity Classifier** - Perspective API or local model
- [ ] **Ensemble Detection** - Combined LLM + toxicity signals
- [ ] **Emotion Analysis** - Valence-arousal classification (Russell's model)
- [ ] **Trajectory Tracking** - Emotional escalation detection

#### Phase 3: Mediation
- [ ] **Context Service** - Aggregated thread context API
- [ ] **Judgment Strategy** - Conflict diagnosis and assessment
- [ ] **Steering Strategy** - Reframing and intervention generation
- [ ] **Mediation Pipeline** - End-to-end mediation synthesis
- [ ] **Quality Validation** - Manual review and iteration

#### Phase 4: Evaluation
- [ ] **LLM-as-Judge** - Multi-model evaluation ensemble
- [ ] **User Simulator** - Persona-based response simulation
- [ ] **Metrics Framework** - Toxicity reduction, success rate, statistical tests
- [ ] **Comparative Analysis** - Baseline vs treatment effectiveness
- [ ] **Dashboard** - Interactive Streamlit visualization

#### Phase 5: Delivery
- [ ] **Testing Suite** - Unit, integration, performance tests
- [ ] **Documentation** - API docs, research findings, deployment guides
- [ ] **Presentation** - Slides, demo script, video recording
- [ ] **Handoff** - Complete deliverable package

---

### Stretch Goals (Nice-to-Have - If Time Permits)

#### 🎯 Real-Time Intervention (Post Day 23)
**Status:** P2 Priority
**Owner:** @kooshapari

**Features:**
- Pre-send message analysis API (<500ms latency)
- Escalation potential scoring
- Constructive alternative suggestions
- "Cool-down" period implementation
- Browser extension prototype (basic)

**Dependencies:**
- Core mediation pipeline complete
- Context API optimized for speed
- At least 2 days buffer in schedule

---

#### 🎯 Fine-Tuned Emotion Model (Post Day 16)
**Status:** P2 Priority
**Owner:** @kooshapari

**Features:**
- Llama 3.1 8B fine-tuned with LoRA/QLoRA
- Custom valence-arousal regression
- GoEmotions dataset integration
- Model quantization (4-bit/8-bit)
- Improved accuracy over pre-trained baseline

**Dependencies:**
- GPU access (local or cloud)
- Pre-trained baseline performing adequately
- Time buffer in Week 3

---

#### 🎯 Multi-Party Mediation (Post Day 21)
**Status:** P2 Priority
**Owner:** @kooshapari

**Features:**
- Group conflict analysis (3+ participants)
- Coalition and alliance detection
- Multi-stakeholder perspective synthesis
- Collaborative solution generation
- Complex mediation scenarios

**Dependencies:**
- Core mediation strategies working
- Context API handling complex threads
- Extra time in Week 4

---

#### 🎯 Enhanced Dashboard Features (Post Day 26)
**Status:** P2 Priority
**Owner:** Both

**Features:**
- Real-time updates (WebSockets)
- Advanced filtering and search
- Export capabilities (PDF, CSV)
- User management and authentication
- Mobile-responsive design

**Dependencies:**
- Basic dashboard complete
- Extra polish time available
- No critical bugs remaining

---

## 📊 Progress Tracking

### Key Metrics Dashboard

**Data Collection Progress:**
```
Threads Collected:    [█░░░░░░░░░] 0/200    (Target: 200+)
Subreddits Covered:   [█░░░░░░░░░] 1/3      (politics, worldnews, changemyview)
Data Quality Score:   [░░░░░░░░░░] N/A      (Target: >95%)
```

**Detection Performance:**
```
Flame War F1 Score:   [░░░░░░░░░░] N/A      (Target: >0.75)
Labeled Samples:      [░░░░░░░░░░] 0/100    (Target: 100+)
Detection Latency:    [░░░░░░░░░░] N/A      (Target: <2s)
```

**Mediation Quality:**
```
Mediations Generated: [░░░░░░░░░░] 0/20     (Target: 20+)
LLM Judge Score:      [░░░░░░░░░░] N/A      (Target: >4/5)
User Sim Success:     [░░░░░░░░░░] N/A      (Target: >60%)
```

**System Performance:**
```
API Response Time:    [░░░░░░░░░░] N/A      (Target: <3s)
Test Coverage:        [░░░░░░░░░░] N/A      (Target: >70%)
Documentation:        [████░░░░░░] 40%      (4/10 docs complete)
```

**Cost Management:**
```
API Spending:         $0/$200 budget
Daily Burn Rate:      $0/day (Target: <$10/day)
Estimated Total:      $0 (Projected: <$150)
```

---

## 🔄 Weekly Iteration Schedule

### Week 1: Foundation (Oct 7-13, 2025 | Days 1-7)
**Theme:** Get Data Flowing + Basic AI Working

**Monday-Tuesday (Oct 7-8 | Day 1-2):**
- Setup complete, credentials configured
- First Reddit thread fetched
- First LLM API call successful

**Wednesday-Thursday (Oct 9-10 | Day 3-4):**
- Crawler extracting comment trees
- Database schema implemented
- Basic flame war prompt designed

**Friday (Oct 11 | Day 5):**
- 50 threads collected
- Basic detector labeling data
- Data cleaning pipeline working

**Weekend Prep (Oct 12-13 | Day 6-7):**
- Finalize cleaning
- Export data for Koosha
- Label 50 threads

**Friday Integration (Oct 11, 2025):**
- Joint demo of detection on crawled data
- Validate shared database access
- Plan Week 2 scaling

---

### Week 2: Scale + Intelligence (Oct 14-20, 2025 | Days 8-14)
**Theme:** More Data + Smarter Detection

**Monday-Tuesday (Oct 14-15 | Day 8-9):**
- Scaling to 200 threads begins
- Ensemble detector design
- API framework setup

**Wednesday-Thursday (Oct 16-17 | Day 10-11):**
- API endpoints operational
- Ensemble combining signals
- Emotion model integration

**Friday (Oct 18 | Day 12):**
- 200 threads in database
- Emotion classifier working
- API serving data

**Weekend Prep (Oct 19-20 | Day 13-14):**
- API optimization
- Emotion trajectory testing
- Label 100+ threads

**Friday Integration (Oct 18, 2025):**
- Full pipeline: API → Detection → Emotion
- Validate 100+ labeled threads
- Demo emotion trajectories

---

### Week 3: Mediation (Oct 21-27, 2025 | Days 15-21)
**Theme:** AI Mediator Implementation

**Monday-Tuesday (Oct 21-22 | Day 15-16):**
- Mediation research complete
- Context API design
- Judgment prompts created

**Wednesday-Thursday (Oct 23-24 | Day 17-18):**
- Context API operational
- Judgment strategy working
- Steering prompts designed

**Friday (Oct 25 | Day 19):**
- Steering strategy implemented
- First mediations generated
- Quality review begins

**Weekend Prep (Oct 26-27 | Day 20-21):**
- Mediation pipeline refinement
- Generate 20 mediations
- Both validate quality

**Friday Integration (Oct 25, 2025):**
- End-to-end mediation demo
- Quality assessment (>4/5 target)
- Plan evaluation approach

---

### Week 4: Evaluation + Dashboard (Oct 28 - Nov 3, 2025 | Days 22-28)
**Theme:** Prove It Works + Visualize Results

**Monday-Tuesday (Oct 28-29 | Day 22-23):**
- Evaluation framework design
- Judge implementation starts
- Dashboard scaffold created

**Wednesday-Thursday (Oct 30-31 | Day 24-25):**
- User simulator operational
- Judges rating mediations
- Dashboard data layer done

**Friday (Nov 1 | Day 26):**
- Statistical analysis complete
- Dashboard functional
- Integration tests passing

**Weekend Prep (Nov 2-3 | Day 27-28):**
- Dashboard polish
- Prepare stakeholder demo
- Document all results

**Friday Integration (Nov 1, 2025):**
- Full system demo
- Present evaluation findings
- Validate delivery readiness

---

### Week 5: Delivery (Nov 4-5, 2025 | Days 29-30)
**Theme:** Polish + Present

**Monday (Nov 4 | Day 29):**
- Final testing marathon
- Documentation finalization
- Bug fixes

**Tuesday (Nov 5 | Day 30):**
- Presentation preparation (AM)
- Final demo and delivery (PM)
- Project handoff

---

## 🎯 Success Criteria

### Technical Success
- [x] Project structure established
- [ ] 200+ Reddit threads collected and cleaned
- [ ] Flame war detection F1 > 0.75
- [ ] Emotion classifier operational
- [ ] Mediation quality LLM-judge score > 4/5
- [ ] Statistical significance demonstrated (p < 0.05)
- [ ] API latency < 3s (P95)
- [ ] Test coverage > 70%
- [ ] All documentation complete

### Research Success
- [ ] Novel approach to automated conflict mediation
- [ ] Measurable toxicity reduction (target: >30%)
- [ ] Comparative analysis (strategies, models)
- [ ] User simulation demonstrating effectiveness
- [ ] Reproducible methodology documented
- [ ] Dataset suitable for future research

### Delivery Success
- [ ] Working demo system
- [ ] Interactive dashboard deployed
- [ ] Complete documentation package
- [ ] Successful presentation delivered
- [ ] Clean GitHub repository
- [ ] All team members can explain full system

---

## 🚨 Risk Register

### High Priority Risks

| Risk | Probability | Impact | Mitigation | Owner |
|------|-------------|--------|------------|-------|
| Reddit API rate limits exceeded | High | Medium | Caching, throttling, multiple keys, HuggingFace fallback | @jrpii |
| LLM API costs exceed budget | Medium | High | Daily monitoring, aggressive caching, cheaper models for dev | @kooshapari |
| Flame war detection accuracy <75% | Medium | High | Ensemble approach, prompt engineering, manual labeling | @kooshapari |
| Integration delays between team members | Medium | Medium | Weekly sync points, clear APIs, parallel work | Both |
| Data quality issues | Medium | Medium | Validation pipeline, quality metrics, manual review | @jrpii |

### Medium Priority Risks

| Risk | Probability | Impact | Mitigation | Owner |
|------|-------------|--------|------------|-------|
| Mediation quality varies significantly | Medium | Medium | Multiple prompt iterations, LLM-as-judge validation | @kooshapari |
| Context window limits for long threads | Low | Medium | Intelligent truncation, summarization | Both |
| Dashboard complexity delays delivery | Low | Medium | Start simple, iterate, defer advanced features | Both |
| GPU unavailable for fine-tuning | Low | Low | Use pre-trained models, cloud GPU rental | @kooshapari |

### Contingency Plans

**If behind schedule after Week 2:**
- Cut stretch goals (real-time intervention, fine-tuning)
- Reduce dataset to 150 threads minimum
- Simplify dashboard features
- Focus on core pipeline only

**If LLM costs too high:**
- Switch to cheaper models (Gemini Flash instead of Pro)
- More aggressive caching (increase TTL to 24h)
- Reduce experimentation, stick with working prompts
- Use local toxicity models instead of Perspective API

**If detection accuracy low:**
- Add more signals to ensemble
- Manual labeling of more samples
- Try different models (Claude vs Gemini)
- Adjust confidence thresholds

---

## 📈 Definition of Done

### For Tasks
- [ ] Code written and tested
- [ ] Tests added (if applicable)
- [ ] Documentation updated
- [ ] PR reviewed and merged
- [ ] Task notes updated with results
- [ ] Related tasks unblocked

### For Features
- [ ] All related tasks completed
- [ ] Integration tests passing
- [ ] Performance benchmarks met
- [ ] Error handling implemented
- [ ] Logging added
- [ ] Demonstrated to partner

### For Milestones
- [ ] All success criteria met
- [ ] Integration demo successful
- [ ] Documentation complete for phase
- [ ] Next phase planned and ready
- [ ] Risks for next phase identified
- [ ] Stakeholders updated

### For Final Delivery
- [ ] All tests passing (>70% coverage)
- [ ] All documentation complete
- [ ] Demo rehearsed and working
- [ ] Presentation ready
- [ ] Code repository clean
- [ ] Handoff checklist complete
- [ ] Team retrospective done

---

## 📞 Communication Plan

### Daily Standups (15 min)
**Time:** 10:00 AM daily
**Format:** Async (Slack/Discord) or Sync (Video call)
**Template:**
```
@jrpii update: Yesterday | Today | Blockers
@kooshapari update: Yesterday | Today | Blockers
Quick decisions: [any immediate needs]
```

### Weekly Planning (Friday, 1-2 hours)
**Time:** Friday 2:00 PM
**Agenda:**
1. Review week's work (30 min)
2. Integration testing (45 min)
3. Joint demo (15 min)
4. Plan next week (30 min)

### Ad-Hoc Communication
- **Slack/Discord:** Quick questions, updates
- **GitHub Issues:** Bug reports, feature requests
- **Project Notes:** Progress updates, decisions
- **Video Call:** Complex discussions, pair debugging

---

## 🔗 Key Resources

**Documentation:**
- [High-Level Strategy](../docs/HIGH_LEVEL_STRATEGY.md)
- [Low-Level Implementation](../docs/LOW_LEVEL_IMPLEMENTATION.md)
- [Application Design](../docs/APPLICATION_DESIGN_DOCUMENT.md)
- [Implementation Walkthrough](../docs/IMPLEMENTATION_WALKTHROUGH.md)
- [GitHub Project Guide](../docs/GITHUB_PROJECT_GUIDE.md)

**Project Links:**
- [GitHub Project Board](https://github.com/users/KooshaPari/projects/7)
- [Repository](https://github.com/KooshaPari/P2)
- WBS Documents: WBS.md, WBS_JAMES.md, WBS_KOOSHA.md

**External Resources:**
- [PRAW Documentation](https://praw.readthedocs.io/)
- [OpenRouter API Docs](https://openrouter.ai/docs)
- [FastAPI Tutorial](https://fastapi.tiangolo.com/tutorial/)
- [Hugging Face Transformers](https://huggingface.co/docs/transformers)

---

**Roadmap Status:** Active
**Last Updated:** October 6, 2025 (Day 0 - Pre-implementation)
**Next Review:** October 13, 2025 (End of Week 1)
**Maintained By:** @jrpii + @kooshapari

---

## 📆 Quick Date Reference

| Milestone | Date | Day | Status |
|-----------|------|-----|--------|
| **Project Kickoff** | Oct 6, 2025 | Day 0 | ✅ Complete |
| **Week 1 Integration** | Oct 11-13, 2025 | Day 5-7 | 🟡 Upcoming |
| **Week 2 Integration** | Oct 18-20, 2025 | Day 12-14 | 🔵 Planned |
| **Week 3 Integration** | Oct 25-27, 2025 | Day 19-21 | 🔵 Planned |
| **Week 4 Integration** | Nov 1-3, 2025 | Day 26-28 | 🔵 Planned |
| **Final Delivery** | Nov 5, 2025 | Day 30 | 🔵 Planned |
