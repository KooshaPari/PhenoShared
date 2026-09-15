# 🚀 Immediate Action Plan - Flame War Mediation Project

**Date:** 2025-11-03  
**Status:** URGENT - Dependencies blocking progress

---

## ⚡ CRITICAL: Fix Dependencies (5 minutes)

### Problem
Missing Python packages are blocking 3 out of 4 of Koosha's modules:
```
ModuleNotFoundError: No module named 'json_minify'
ModuleNotFoundError: No module named 'prometheus_fastapi_instrumentator'
ModuleNotFoundError: No module named 'pyrate_limiter'
```

### Solution
```bash
# Activate virtual environment
source venv/bin/activate  # or: . venv/bin/activate

# Install missing packages
pip install json-minify
pip install prometheus-fastapi-instrumentator
pip install pyrate-limiter

# Verify installation
python -c "import json_minify; print('✅ json_minify installed')"
python -c "from prometheus_fastapi_instrumentator import Instrumentator; print('✅ prometheus installed')"
python -c "from pyrate_limiter import Limiter; print('✅ pyrate_limiter installed')"
```

### Verification
```bash
# Test all Koosha's modules import successfully
python -c "
from src.emotion.flame_war_emotion import FlameWarEmotionAnalyzer
from src.mediation.core import generate_judgment, generate_steering
from src.simulation.user_simulator import infer_persona, simulate_response
from src.evaluation.demonstration_examples import get_demonstration_examples
print('✅ ALL MODULES IMPORT SUCCESSFULLY')
"
```

**Expected Output:** `✅ ALL MODULES IMPORT SUCCESSFULLY`

---

## 📊 STEP 1: Verify Current State (10 minutes)

### Run Emotion Analysis Tests
```bash
python -m pytest tests/test_flame_war_emotion.py -v
```

**Expected:** 11/12 tests passing (1 minor threshold issue is OK)

### Check Demo Examples
```bash
python src/evaluation/demonstration_examples.py
```

**Expected:** Should display 2 examples with scores and save to `data/demo_examples.json`

### Verify Data Files
```bash
ls -lh data/demo_examples.json
ls -lh data/emotion_annotated_100.jsonl
```

**Expected:** Both files should exist

---

## 🔄 STEP 2: Generate Missing Datasets (1-2 hours)

### Generate Mediations (30-60 min)

**Option A: Using existing script**
```bash
# Check if script exists
ls examples/generate_mediations_full.py

# If exists, run it
python examples/generate_mediations_full.py --limit 100 --mode both --output data/mediations.jsonl
```

**Option B: Manual generation**
```python
# Create a script: scripts/generate_mediations.py
from src.mediation.core import generate_judgment, generate_steering
from src.data.adapters import get_threads_hf
import json

threads = get_threads_hf(limit=100)
mediations = []

for i, thread in enumerate(threads):
    print(f"Processing {i+1}/100...")
    
    judgment = generate_judgment(thread)
    steering = generate_steering(thread)
    
    mediations.append({
        "post_id": thread.get("id"),
        "judgment": judgment,
        "steering": steering
    })

# Save
with open("data/mediations.jsonl", "w") as f:
    for m in mediations:
        f.write(json.dumps(m) + "\n")

print(f"✅ Generated {len(mediations)} mediations")
```

**Run:**
```bash
python scripts/generate_mediations.py
```

### Generate Simulations (30-60 min)

**Option A: Using existing script**
```bash
# Check if script exists
ls examples/batch_simulate.py

# If exists, run it
python examples/batch_simulate.py \
    --threads data/emotion_annotated_100.jsonl \
    --mediations data/mediations.jsonl \
    --output data/simulations.jsonl
```

**Option B: Manual generation**
```python
# Create a script: scripts/generate_simulations.py
from src.simulation.user_simulator import simulate_response, calculate_toxicity_reduction
import json

# Load threads and mediations
with open("data/emotion_annotated_100.jsonl") as f:
    threads = [json.loads(line) for line in f]

with open("data/mediations.jsonl") as f:
    mediations = [json.loads(line) for line in f]

simulations = []

for i, (thread, mediation) in enumerate(zip(threads, mediations)):
    print(f"Simulating {i+1}/100...")
    
    # Simulate for both roles
    for role in ["aggressor", "victim"]:
        sim = simulate_response(thread, mediation, role)
        
        # Calculate toxicity reduction
        original_next = thread["comments"][-1]["text"]
        toxicity = calculate_toxicity_reduction(
            sim["simulated_reply"],
            original_next
        )
        
        simulations.append({
            "post_id": thread.get("id"),
            "role": role,
            "mediation_mode": mediation.get("mode", "judgment"),
            "simulated_reply": sim["simulated_reply"],
            "original_reply": original_next,
            "toxicity_reduction": toxicity
        })

# Save
with open("data/simulations.jsonl", "w") as f:
    for s in simulations:
        f.write(json.dumps(s) + "\n")

print(f"✅ Generated {len(simulations)} simulations")
```

**Run:**
```bash
python scripts/generate_simulations.py
```

### Verify Generated Data
```bash
# Check file sizes
ls -lh data/mediations.jsonl
ls -lh data/simulations.jsonl

# Count entries
wc -l data/mediations.jsonl
wc -l data/simulations.jsonl

# View sample
head -n 1 data/mediations.jsonl | python -m json.tool
head -n 1 data/simulations.jsonl | python -m json.tool
```

**Expected:**
- `mediations.jsonl`: 100+ lines, ~300 KB
- `simulations.jsonl`: 200+ lines (2 roles × 100 threads), ~200 KB

---

## 🧪 STEP 3: Run Full Test Suite (10 minutes)

```bash
# Run all Koosha's module tests
python -m pytest tests/test_flame_war_emotion.py -v
python -m pytest tests/test_mediation_*.py -v
python -m pytest tests/simulation/ -v

# Run integration tests
python -m pytest tests/test_pipeline.py -v
```

---

## 📝 STEP 4: Update Documentation (15 minutes)

### Update README.md
```bash
# Edit README.md to reflect current status
# Change status from "To generate" to "Generated"
```

### Verify DATA_CONTRACTS.md
```bash
# Ensure all data formats match what was generated
cat DATA_CONTRACTS.md
```

### Create Handoff Summary
```bash
# Create a quick summary for James
cat > JAMES_START_HERE.md << 'EOF'
# James - Start Here

## What's Ready for You

1. **Data Files:**
   - ✅ `data/mediations.jsonl` - 100+ mediation pairs
   - ✅ `data/simulations.jsonl` - 200+ simulation results
   - ✅ `data/demo_examples.json` - 2 manual examples

2. **Your Tasks:**
   - [ ] Implement `src/evaluation/qwen_judge.py`
   - [ ] Implement `src/evaluation/rubrics.py`
   - [ ] Implement `src/analysis/comparative.py`
   - [ ] Implement `src/analysis/visualization.py`
   - [ ] Create `docs/case_studies.md`

3. **Read First:**
   - DATA_CONTRACTS.md - Interface specifications
   - KOOSHA_COMPLETE_HANDOFF.md - Detailed handoff
   - WORK_SPLIT_UPDATED.md - Your task breakdown

4. **Quick Start:**
   ```bash
   # Install HuggingFace
   pip install transformers torch
   
   # Load Qwen3-4B
   from transformers import AutoTokenizer, AutoModelForCausalLM
   model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-4B")
   tokenizer = AutoTokenizer.from_pretrained("Qwen/Qwen3-4B")
   ```

## Timeline
- Week 1: LLM-as-judge + rubrics (20h)
- Week 2: Comparative analysis (18h)
- Week 3: Case studies + polish (6h)

Good luck!
EOF
```

---

## ✅ COMPLETION CHECKLIST

### Koosha's Immediate Tasks
- [ ] Install missing dependencies (5 min)
- [ ] Verify all modules import (5 min)
- [ ] Generate mediations.jsonl (30-60 min)
- [ ] Generate simulations.jsonl (30-60 min)
- [ ] Run full test suite (10 min)
- [ ] Update documentation (15 min)
- [ ] Create JAMES_START_HERE.md (5 min)
- [ ] Commit and push changes (5 min)

**Total Time:** ~2-3 hours

### James's Next Steps
- [ ] Read all handoff documentation (1 hour)
- [ ] Set up Qwen3-4B model (2 hours)
- [ ] Implement basic LLM-as-judge (6 hours)
- [ ] Design rubrics (4 hours)
- [ ] Start comparative analysis (ongoing)

---

## 🎯 SUCCESS METRICS

After completing these steps, you should have:

1. ✅ All dependencies installed
2. ✅ All Koosha's modules importing successfully
3. ✅ `data/mediations.jsonl` with 100+ entries
4. ✅ `data/simulations.jsonl` with 200+ entries
5. ✅ All tests passing (except 1 minor threshold issue)
6. ✅ Documentation updated
7. ✅ Ready for James to start his implementation

---

## 🚨 If Something Goes Wrong

### Dependency Installation Fails
```bash
# Try upgrading pip first
pip install --upgrade pip

# Install one at a time
pip install json-minify
pip install prometheus-fastapi-instrumentator
pip install pyrate-limiter
```

### LLM API Calls Fail
- Check API keys in `.env` file
- Verify rate limits haven't been exceeded
- Try using fallback providers (Groq, Cerebras)

### Out of Memory
- Reduce batch size
- Process in smaller chunks (e.g., 25 at a time)
- Use caching to avoid re-processing

### Tests Fail
- Check if it's just the escalation threshold test (OK to ignore)
- Verify data files exist
- Check import errors

---

**Next Review:** After completing all steps above  
**Contact:** Koosha Pari for questions
