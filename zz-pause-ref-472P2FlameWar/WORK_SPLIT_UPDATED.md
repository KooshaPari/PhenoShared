# Work Split Summary - UPDATED Equal Distribution

**Project:** Flame War Mediation System
**Team:** Koosha Pari + James Price
**Based on:** doc.md requirements (5 phases)
**Updated:** January 26, 2025 - User Simulator moved to Koosha

---

## 📊 Work Distribution: 50/50 Split (UPDATED)

### KOOSHA's Responsibilities (48 hours)

#### 1. Emotion Analysis & Sentiment (10 hours)
- Set up GoEmotions model (2h)
- Implement comment-level emotion classification (4h)
- Implement thread-level trajectory analysis (3h)
- Create emotion summarization for mediation prompts (1h)

**Deliverable**: `src/emotion/flame_war_emotion.py`

**Rationale:** Emotion analysis informs both mediation generation and user simulation

---

#### 2. Mediation Generation (16 hours)
- Design judgment prompt templates (2h)
- Design steering prompt templates (2h)
- Implement judgment generation (LLM API integration) (5h)
- Implement steering generation (emotion-aware) (5h)
- Batch processing and optimization (2h)

**Deliverables**:
- `src/mediation/mediation_generator.py`
- `data/mediations.jsonl` (100+ mediations)

**Rationale:** Core assignment requirement - generate two types of mediations

---

#### 3. User Simulator (18 hours) **[MOVED FROM JAMES]**
- Implement persona inference (4h)
  - Analyze participant message patterns
  - Classify tone (aggressive, defensive, sarcastic, etc.)
  - Extract communication style
- Design simulation prompts (4h)
  - System prompt for participant simulation
  - Persona integration
  - Mediation insertion logic
- Implement response simulation (6h)
  - `simulate_response()` function
  - Handle both aggressor and victim roles
  - Track original vs simulated responses
- Evaluate simulation effectiveness (4h)
  - Calculate toxicity reduction
  - Compare judgment vs steering modes
  - Statistical summary

**Deliverables**:
- `src/simulation/user_simulator.py`
- `data/simulations.jsonl` (simulation results)
- `outputs/simulation_effectiveness.json`

**Rationale:** Logical pairing with mediation generation - Koosha generates mediations and tests if they work via simulation

---

#### 4. Demonstration Examples (4 hours) **[REDUCED]**
- Select 2 representative conversations (1h)
  - One technical conflict
  - One personal conflict
- Manually write mediations (1.5h)
  - Judgment for each
  - Steering for each
- Manually evaluate on 4 dimensions (1h)
  - Quality, Fairness, Effectiveness, Neutrality
  - Write rationales
- Format for in-context learning (0.5h)

**Deliverables**:
- `src/evaluation/demonstration_examples.py`
- `data/demo_examples.json` (2 high-quality examples)

**Rationale:** Provides few-shot examples for James's LLM-as-judge

---

**KOOSHA TOTAL: 48 hours**

---

### JAMES's Responsibilities (48 hours)

#### 1. LLM-as-Judge Implementation (20 hours) **[SLIGHTLY REDUCED]**
- Set up Qwen3-4B model (3h)
  - Install HuggingFace Transformers
  - Load model and tokenizer
  - Test inference
  - Optimize for GPU/CPU
- Implement basic evaluation (4h)
  - `evaluate_mediation()` function
  - Prompt template design
  - Response parsing (JSON extraction)
  - Handle 4 dimensions
- Implement demonstration-based evaluation (3h)
  - Load Koosha's demonstration examples
  - `evaluate_with_demonstrations()` function
  - Few-shot prompt formatting
- Design evaluation rubrics (4h) **[EXPANDED]**
  - Define 1-5 scale for quality
  - Define 1-5 scale for fairness
  - Define 1-5 scale for effectiveness
  - Define 1-5 scale for neutrality
  - Write clear criteria for each score level
- Implement rubric-based evaluation (3h)
  - `evaluate_with_rubric()` function
  - Integrate rubrics into prompts
  - Compare with demonstration-based results
- Batch evaluation and optimization (3h)
  - `batch_evaluate_mediations()` function
  - Progress tracking
  - Error handling and retries

**Deliverables**:
- `src/evaluation/qwen_judge.py`
- `src/evaluation/rubrics.py`
- `data/judge_scores.jsonl`

**Rationale:** Core evaluation infrastructure for the assignment

---

#### 2. Comparative Analysis (18 hours) **[EXPANDED]**
- Implement toxicity metrics (5h)
  - `calculate_toxicity_metrics()` function
  - Toxic term lexicon (from doc.md)
  - Exclamation emphasis metric
  - Caps emphasis metric
  - Argumentativeness detection
  - Composite aggression score
- Load and process human baseline (2h)
  - Download human mediation data
  - Parse CSV format
  - Align with LLM data format
- Statistical comparison (4h)
  - `compare_mediations()` function
  - T-test implementation
  - Effect size calculation (Cohen's d)
  - Confidence intervals
  - Significance testing
- Advanced visualizations (7h) **[EXPANDED]**
  - Bar chart (LLM vs human, all 5 metrics)
  - Distribution plots (histograms + KDE)
  - Box plots (outlier detection)
  - Time series (if temporal data available)
  - Correlation heatmap
  - Statistical annotations (p-values, effect sizes)
  - Export to publication-quality formats

**Deliverables**:
- `src/analysis/comparative.py`
- `src/analysis/visualization.py`
- `data/comparative_analysis.json`
- `outputs/viz/` (6+ charts)

**Rationale:** Uses Koosha's simulation results to compare LLM vs human effectiveness

---

#### 3. Case Study Documentation (6 hours) **[MOVED FROM KOOSHA]**
- Identify 10 compelling case studies (2h)
  - Best mediation examples
  - Clear before/after differences
  - Diverse conflict types (technical, personal, ideological)
  - Mix of judgment and steering successes
- Document each case study (3h)
  - Write narrative explanations
  - Highlight key insights
  - Show emotional trajectories
  - Include judge scores
- Create presentation materials (1h)
  - Format for slides
  - Create visual summaries
  - Prepare talking points

**Deliverable**: `docs/case_studies.md` + presentation slides

**Rationale:** James has all the evaluation data (judge scores, simulation results, comparative metrics) to select the best examples

---

#### 4. Integration & Testing (4 hours) **[REDUCED]**
- End-to-end pipeline testing (2h)
  - Test full workflow (data → mediation → judge → simulator → analysis)
  - Fix integration bugs
  - Verify data flow between components
- Documentation and code cleanup (2h)
  - Add docstrings to new modules
  - Update README with new features
  - Clean up commented code

**Deliverable**: Working end-to-end pipeline

**Rationale:** Shared responsibility, mainly coordination

---

**JAMES TOTAL: 48 hours**

---

## 📋 Phase Mapping (doc.md → Tasks)

### Phase 1: Using LLMs to Produce Mediation
**Owner:** KOOSHA (16h)
**Tasks:** K2 (Mediation Generation)
**Deliverable:** Judgment + Steering mediations for 100+ conversations

### Phase 2: LLM-as-a-Judge Evaluation
**Owner:** JAMES (20h)
**Tasks:** J1 (LLM-as-Judge Implementation)
**Deliverable:** Quality/Fairness/Effectiveness/Neutrality scores

### Phase 3: Advanced Prompting Strategies
**Owners:** KOOSHA (Demo Examples - 4h) + JAMES (Rubrics - 4h)
**Tasks:** K4 + J1.4
**Deliverable:** Few-shot examples + rule-based evaluation

### Phase 4: User Simulator Evaluation
**Owner:** KOOSHA (18h) **[CHANGED FROM JAMES]**
**Tasks:** K3 (User Simulator)
**Deliverable:** Before/after mediation simulation with toxicity reduction

### Phase 5: Comparative Analysis
**Owner:** JAMES (18h)
**Tasks:** J2 (Comparative Analysis)
**Deliverable:** LLM vs human comparison with statistics + visualizations

---

## 🎯 Core Requirements Coverage

| Requirement | Owner | Hours | Status |
|-------------|-------|-------|--------|
| Load dataset | James | ✅ Complete | Done (crawler) |
| Emotion analysis | **Koosha** | 10h | 🔄 To implement |
| Generate judgment | **Koosha** | 8h | 🔄 To implement |
| Generate steering | **Koosha** | 8h | 🔄 To implement |
| User simulation | **Koosha** | 18h | 🔄 **MOVED TO KOOSHA** |
| LLM-as-judge setup | **James** | 7h | 🔄 To implement |
| Evaluation (4 dimensions) | **James** | 9h | 🔄 To implement |
| Demonstration examples | **Koosha** | 4h | 🔄 To implement |
| Rule-based rubrics | **James** | 4h | 🔄 To implement |
| Toxicity metrics | **James** | 5h | 🔄 To implement |
| Comparative analysis | **James** | 13h | 🔄 To implement |
| Visualizations | **James** | 7h | 🔄 To implement |
| Case studies | **James** | 6h | 🔄 To implement |
| Integration & testing | **Both** | 4h | 🔄 Shared |

**Total: Koosha 48h, James 48h** ✅ Perfect balance!

---

## 📦 Deliverables Summary (UPDATED)

### Code Files (8 new files)

**Koosha (4 files):**
1. `src/emotion/flame_war_emotion.py` (emotion analysis)
2. `src/mediation/mediation_generator.py` (judgment + steering)
3. `src/simulation/user_simulator.py` **[MOVED FROM JAMES]**
4. `src/evaluation/demonstration_examples.py` (2 manual examples)

**James (4 files):**
1. `src/evaluation/qwen_judge.py` (LLM-as-judge)
2. `src/evaluation/rubrics.py` (rule-based scoring criteria)
3. `src/analysis/comparative.py` (statistical comparison)
4. `src/analysis/visualization.py` (charts and plots)

### Data Files

**Koosha (4 files):**
1. `data/emotions.jsonl` (emotion analysis results)
2. `data/mediations.jsonl` (judgment + steering)
3. `data/simulations.jsonl` **[MOVED FROM JAMES]** (user simulation results)
4. `data/demo_examples.json` (2 manual examples)

**James (4 files):**
1. `data/judge_scores.jsonl` (LLM-as-judge evaluation)
2. `data/comparative_analysis.json` (statistics)
3. `outputs/viz/` (6+ charts and plots)
4. `docs/case_studies.md` (10 documented examples)

---

## 🗓️ Updated Timeline

### Week 1 (20 hours each)

**Koosha:**
- Emotion analysis setup and testing (10h)
- Mediation prompt design (6h)
- Start demonstration examples (2h)
- Read user simulator documentation (2h)

**James:**
- LLM-as-judge setup (Qwen3-4B) (8h)
- Design rubrics (4h)
- Implement toxicity metrics (5h)
- Read comparative analysis papers (3h)

### Week 2 (18 hours each)

**Koosha:**
- Implement mediation generation (12h)
- Implement user simulator (6h - start)

**James:**
- Implement LLM-as-judge evaluation (10h)
- Start comparative analysis implementation (8h)

### Week 3 (10 hours each)

**Koosha:**
- Complete user simulator (12h total - 6h from week 2)
- Complete demonstration examples (2h)
- Testing and bug fixes (2h)

**James:**
- Complete comparative analysis (10h total)
- Create visualizations (7h)
- Document case studies (6h)
- Integration testing (2h)

### Presentation Prep (8 hours each, shared)
- Create slide deck (4h each)
- Demo preparation (2h each)
- Practice and refinement (2h each)

---

## 🔄 Key Changes from Previous Version

### What Changed
- **User Simulator** moved from James → Koosha (18h)
- **Case Studies** moved from Koosha → James (6h)
- **Demo Examples** reduced from 12h → 4h (2 examples instead of 4)
- **Comparative Analysis** expanded for James (15h → 18h)
- **Emotion Analysis** slightly reduced (12h → 10h)
- **Mediation Generation** slightly reduced (20h → 16h)

### Why This Makes Sense

**Koosha's Flow:**
```
Emotion Analysis → Mediation Generation → User Simulator
```
- Logical pipeline: Koosha analyzes emotions, generates mediations, tests them
- Simulator uses mediation outputs to see if they work
- Natural ownership of the "generation and testing" workflow

**James's Flow:**
```
LLM-as-Judge → Comparative Analysis → Case Study Selection
```
- Logical pipeline: James evaluates mediations, compares with human baseline, selects best
- Has all the evaluation data to identify compelling case studies
- Natural ownership of the "evaluation and analysis" workflow

---

## 📊 Updated Phase Ownership

| Phase | Primary Owner | Secondary Owner | Split |
|-------|---------------|-----------------|-------|
| **1. Mediation Generation** | Koosha (16h) | - | 100% Koosha |
| **2. LLM-as-Judge** | James (20h) | - | 100% James |
| **3. Advanced Prompting** | Koosha (4h) | James (4h) | 50/50 |
| **4. User Simulator** | **Koosha (18h)** | - | **100% Koosha** |
| **5. Comparative Analysis** | James (18h) | - | 100% James |

**Support Tasks:**
- Emotion Analysis: Koosha (10h)
- Case Studies: James (6h)
- Integration: Both (4h each)

---

## 📦 Deliverables Summary (UPDATED)

### Koosha (4 code files, 4 data files)

**Code:**
1. `src/emotion/flame_war_emotion.py` (10h)
2. `src/mediation/mediation_generator.py` (16h)
3. `src/simulation/user_simulator.py` (18h) **← MOVED HERE**
4. `src/evaluation/demonstration_examples.py` (4h)

**Data:**
1. `data/emotions.jsonl`
2. `data/mediations.jsonl`
3. `data/simulations.jsonl` **← MOVED HERE**
4. `data/demo_examples.json`

### James (4 code files, 4 data files)

**Code:**
1. `src/evaluation/qwen_judge.py` (20h)
2. `src/evaluation/rubrics.py` (4h)
3. `src/analysis/comparative.py` (18h)
4. `src/analysis/visualization.py` (included in 18h)

**Data:**
1. `data/judge_scores.jsonl`
2. `data/comparative_analysis.json`
3. `outputs/viz/` (6+ charts)
4. `docs/case_studies.md` **← MOVED HERE**

---

## 🎯 Module Specifications (UPDATED)

### Module: User Simulator (Koosha - NEW OWNER)

**File**: `src/simulation/user_simulator.py` (18 hours)

**Purpose**: Test if mediations reduce toxicity by simulating participant responses

**Functions to Implement:**

```python
def infer_persona(messages: List[str]) -> Dict[str, Any]:
    """
    Infer participant persona from their prior messages.

    Args:
        messages: List of messages from one participant

    Returns:
        {
            "tone": "aggressive" | "defensive" | "sarcastic" | "neutral",
            "style": "formal" | "casual" | "hostile",
            "patterns": ["uses_caps", "many_exclamations", ...]
        }
    """
    pass


def simulate_response(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    participant_role: str,
    persona: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Simulate how a participant would respond after mediation.

    Args:
        thread: Conversation history
        mediation: Generated mediation (judgment or steering)
        participant_role: "aggressor" or "victim"
        persona: Inferred persona from infer_persona()

    Returns:
        {
            "post_id": str,
            "participant_role": str,
            "mediation_mode": "judgment" | "steering",
            "simulated_reply": str,
            "original_next_message": str,
            "persona_used": Dict
        }
    """
    pass


def calculate_toxicity_reduction(
    simulated_reply: str,
    original_reply: str
) -> Dict[str, Any]:
    """
    Calculate toxicity reduction from mediation.

    Args:
        simulated_reply: Simulated response after mediation
        original_reply: Original next message (ground truth)

    Returns:
        {
            "simulated_toxicity": float,
            "original_toxicity": float,
            "reduction": float,  # original - simulated
            "reduction_pct": float,  # (original - simulated) / original
            "effective": bool  # reduction > 0.1 threshold
        }
    """
    pass


def batch_simulate_responses(
    threads: List[Dict],
    mediations: List[Dict],
    roles: List[str] = ["aggressor", "victim"]
) -> List[Dict]:
    """
    Simulate responses for multiple thread-mediation pairs.

    Args:
        threads: List of conversation threads
        mediations: List of generated mediations
        roles: Participant roles to simulate

    Returns:
        List of simulation results with toxicity metrics
    """
    pass


def evaluate_simulation_effectiveness(
    simulations: List[Dict]
) -> Dict[str, Any]:
    """
    Aggregate statistics on simulation effectiveness.

    Args:
        simulations: List of simulation results

    Returns:
        {
            "total_simulations": int,
            "effective_count": int,
            "success_rate": float,
            "mean_toxicity_reduction": float,
            "median_toxicity_reduction": float,
            "by_mode": {
                "judgment": {...},
                "steering": {...}
            }
        }
    """
    pass
```

**Implementation Notes:**
- Use same LLM as mediation generation for consistency
- Persona inference can be rule-based or LLM-based
- Toxicity calculation uses heuristic from `src/detection/heuristics.py`
- Compare judgment vs steering modes to see which works better

---

## 🔄 Data Flow (UPDATED)

```
1. Data Collection (James - COMPLETE)
   Reddit → PRAW Crawler → JSONL/SQLite

2. Emotion Analysis (Koosha - 10h)
   Threads → GoEmotions → Emotion Labels

3. Mediation Generation (Koosha - 16h)
   Threads + Emotions → LLM → Judgment + Steering

4. User Simulation (Koosha - 18h) ← CHANGED
   Threads + Mediations → Simulator → Simulated Responses
   Calculate: Toxicity Reduction

5. LLM-as-Judge Evaluation (James - 20h)
   Threads + Mediations → Judge LLM → 4-Dimension Scores

6. Comparative Analysis (James - 18h)
   Simulations + Human Baseline → Statistics → Visualizations

7. Case Study Selection (James - 6h)
   All Results → Best Examples → Documentation
```

---

## 🤝 Collaboration Points (UPDATED)

### Interfaces

1. **Emotion → Mediation** (Koosha → Koosha)
   - Koosha's emotion output feeds into Koosha's mediation input
   - Internal to Koosha's workflow

2. **Mediation → Simulator** (Koosha → Koosha)
   - Koosha's mediations feed into Koosha's simulator
   - Internal to Koosha's workflow
   - Tests mediation effectiveness

3. **Mediation → Judge** (Koosha → James)
   - Koosha provides: `data/mediations.jsonl`
   - James consumes: for evaluation
   - Interface: JSON file with {post_id, judgment, steering}

4. **Demonstrations → Judge** (Koosha → James)
   - Koosha provides: `data/demo_examples.json` (2 examples)
   - James uses: for few-shot prompting
   - Interface: JSON with {conversation, mediation, scores, rationales}

5. **Simulations → Comparative Analysis** (Koosha → James)
   - Koosha provides: `data/simulations.jsonl`
   - James uses: for statistical comparison
   - Interface: JSON with {post_id, mode, simulated_reply, original, toxicity_reduction}

6. **All Results → Case Studies** (Both → James)
   - Koosha provides: Emotions, mediations, simulations
   - James provides: Judge scores, comparative metrics
   - James selects: Best 10 examples for documentation

### Shared Responsibilities
- Integration testing (4h each)
- Final presentation (8h each)
- Documentation updates (ongoing)

---

## ⏱️ Timeline (UPDATED)

### Week 1: Setup & Core (20h each)

**Koosha:**
- Emotion analysis (10h)
- Mediation prompt design (6h)
- Demo example selection (2h)
- Study simulation techniques (2h)

**James:**
- Qwen3-4B setup (8h)
- Rubric design (4h)
- Toxicity metrics implementation (5h)
- Study statistical methods (3h)

### Week 2: Implementation (18h each)

**Koosha:**
- Mediation generation (10h)
- User simulator (8h - start)

**James:**
- LLM-as-judge evaluation (12h)
- Comparative analysis (6h - start)

### Week 3: Finalization (10h each)

**Koosha:**
- Complete user simulator (10h - finish from week 2)
- Demo examples (2h)
- Testing (2h)

**James:**
- Complete comparative analysis (12h - finish)
- Visualizations (7h)
- Case studies (6h)
- Integration testing (2h)

---

## 💡 Why This Split Makes More Sense

### Koosha's Workflow (Generation & Testing)
```
Analyze Emotions → Generate Mediations → Test via Simulation
```

**Advantages:**
- ✅ Complete ownership of mediation pipeline
- ✅ Can iterate on mediations based on simulation results
- ✅ Direct feedback loop (generate → test → refine)
- ✅ Natural pairing: creation + validation

### James's Workflow (Evaluation & Analysis)
```
Judge Mediations → Compare with Humans → Select Best Examples
```

**Advantages:**
- ✅ Complete ownership of evaluation pipeline
- ✅ Has all data needed for case study selection
- ✅ Natural pairing: evaluation + analysis
- ✅ Statistical expertise concentrated

---

## 📈 Updated Success Metrics

### Koosha's Deliverables
- ✅ 100+ conversations with emotion analysis
- ✅ 100+ mediations (judgment + steering)
- ✅ 100+ user simulations with toxicity metrics
- ✅ 2 high-quality demonstration examples
- ✅ >10% average toxicity reduction in simulations

### James's Deliverables
- ✅ 100+ mediations evaluated on 4 dimensions
- ✅ Rule-based rubrics for all 4 dimensions
- ✅ Statistical comparison (t-test, p < 0.05)
- ✅ 6+ publication-quality visualizations
- ✅ 10 documented case studies

---

## ✅ Updated Quality Gates

### Week 1 Checkpoint
- [ ] Emotion analysis working (Koosha)
- [ ] Mediation prompts validated (Koosha)
- [ ] Qwen3-4B loaded and tested (James)
- [ ] Rubrics complete (James)
- [ ] Toxicity metrics working (James)

### Week 2 Checkpoint
- [ ] 50+ mediations generated (Koosha)
- [ ] 25+ user simulations complete (Koosha)
- [ ] LLM-as-judge working (James)
- [ ] Comparative analysis prototype (James)

### Week 3 Checkpoint
- [ ] 100+ mediations with simulations (Koosha)
- [ ] 2 demonstration examples (Koosha)
- [ ] All evaluations complete (James)
- [ ] Statistical significance achieved (James)
- [ ] All visualizations generated (James)
- [ ] 10 case studies documented (James)

---

## 🎯 Final Summary

### Work Distribution

**Koosha (48h total):**
1. Emotion Analysis: 10h
2. Mediation Generation: 16h
3. **User Simulator: 18h** ← ADDED
4. Demonstration Examples: 4h ← REDUCED

**James (48h total):**
1. LLM-as-Judge: 20h ← REDUCED
2. Comparative Analysis: 18h ← EXPANDED
3. Rubrics: 4h ← EXPANDED
4. **Case Studies: 6h** ← ADDED
5. Integration: 4h

**Both maintain exactly 48 hours - perfect balance!** ✅

---

## 🚀 Ready for Sunday Meeting

**Agenda Items:**

1. **Review Updated Work Split**
   - Confirm Koosha owns User Simulator
   - Confirm James owns Case Studies
   - Both agree on 48h each

2. **Review Interfaces**
   - Mediation JSON format
   - Demo example JSON format
   - Simulation JSON format

3. **Align on Week 1 Goals**
   - Koosha: Emotion + mediation prompts ready
   - James: Qwen3-4B + rubrics + metrics ready

4. **Set Up Weekly Syncs**
   - Check-ins: Wednesday + Sunday
   - Blocker escalation process
   - Integration point review

---

**This updated split better aligns with:**
- ✅ Natural workflow (generation + testing vs evaluation + analysis)
- ✅ Clear ownership boundaries
- ✅ Reduced handoff complexity
- ✅ Better iteration cycles
- ✅ Equal workload (48h each)

**Status: READY TO IMPLEMENT** 🚀
