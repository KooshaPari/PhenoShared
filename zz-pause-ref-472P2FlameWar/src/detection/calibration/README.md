# Detector Calibration System

This package provides a modular system for calibrating the FWMS detector's component weights and classification threshold. The calibration process uses k-fold cross-validation and grid search to find optimal parameters.

## Architecture

The calibration system is split into focused modules:

```
src/detection/calibration/
├── __init__.py           # Package interface
├── data_loader.py        # Load and parse calibration data (189 lines)
├── evaluator.py          # Evaluation metrics (144 lines)
├── scorer.py             # Component scoring with caching (294 lines)
├── grid_search.py        # Grid search optimization (348 lines)
└── README.md             # This file

scripts/
└── calibrate_detector.py # CLI entry point (365 lines)
```

**Previous**: Single 547-line monolithic script
**Current**: 5 focused modules, largest is 365 lines

## Module Overview

### data_loader.py

Handles loading labeled calibration data from multiple sources:

- **JSONL files**: Line-delimited JSON with `{"label": 0/1, "comments": [...]}`
- **SQLite databases**: Via `DatasetDB` interface

**Key Functions**:
- `parse_thread(obj)`: Parse JSON object into (thread, label) tuple
- `load_jsonl(path)`: Load from JSONL file
- `load_from_db(path)`: Load from SQLite database
- `load_data(path)`: Auto-detect format and load

**Example**:
```python
from src.detection.calibration import load_data

# Auto-detects format (.jsonl or .db)
dataset = load_data("data/labeled.db")
# Returns: [(thread_dict, label), ...]
```

### evaluator.py

Provides evaluation metrics for assessing parameter combinations:

**Key Functions**:
- `confusion(y_true, y_pred)`: Compute confusion matrix
- `f1_score(tp, fp, fn)`: Calculate F1 from confusion matrix
- `evaluate_parameters(components, folds, w_llm, w_heur, w_tox, threshold)`: Evaluate parameter combo using k-fold CV

**Example**:
```python
from src.detection.calibration import evaluate_parameters

# Evaluate a parameter combination
f1, cm = evaluate_parameters(
    components=scored_data,
    folds=[[0, 1], [2, 3], [4, 5]],
    w_llm=0.3,
    w_heur=0.5,
    w_tox=0.2,
    threshold=0.35
)
print(f"F1: {f1:.4f}")
print(f"Confusion: {cm}")
```

### scorer.py

Scores threads using detector components with advanced caching:

**Key Class**: `ComponentScorer`

**Features**:
- Parallel processing via `ThreadPoolExecutor`
- Dual caching: JSON (simple) and SQLite (persistent)
- Progress tracking with `tqdm`
- Automatic cache hit rate reporting

**Example**:
```python
from src.detection.calibration import ComponentScorer

scorer = ComponentScorer(
    include_llm=True,
    cache_sqlite=".calib_cache.db",
    max_workers=16
)

# Score entire dataset
components = scorer.score_dataset(dataset, show_progress=True)
# Returns: [{"label": 1, "h": 0.8, "t": 0.7, "l": 0.6}, ...]
```

**Cache Behavior**:
1. Check SQLite cache (if enabled)
2. Check JSON cache (if enabled)
3. Compute scores if not cached
4. Update both caches

### grid_search.py

Optimizes detector parameters via exhaustive grid search:

**Key Class**: `GridSearchOptimizer`

**Features**:
- Exhaustive search over weight combinations (summing to 1.0)
- Threshold optimization
- SQLite-based result caching (resume interrupted searches)
- Dataset signature to isolate caches

**Example**:
```python
from src.detection.calibration import GridSearchOptimizer

optimizer = GridSearchOptimizer(
    components=scored_data,
    folds=fold_indices,
    cache_path=".calib_grid.db"
)

result = optimizer.optimize(
    weight_step=0.1,        # Search 0.0, 0.1, 0.2, ..., 1.0
    threshold_min=0.2,
    threshold_max=0.9,
    threshold_step=0.05,
    show_progress=True
)

print(f"Best weights: {result['weights']}")
print(f"Best threshold: {result['threshold']}")
print(f"Best F1: {result['f1']:.4f}")
print(f"Cache hits: {result['cached']}/{result['cached'] + result['computed']}")
```

## CLI Usage

The refactored CLI script preserves the original interface:

```bash
# Basic usage
PYTHONPATH=. python scripts/calibrate_detector.py data/labeled.db

# With all options
PYTHONPATH=. python scripts/calibrate_detector.py data/labeled.db \
  --mode sample \
  --folds 5 \
  --weight-step 0.1 \
  --include-llm \
  --cache-sqlite .calib_cache.db \
  --out calib_result.json
```

**Output**: JSON file with calibration results
```json
{
  "n": 1000,
  "include_llm": true,
  "best_weights": {
    "llm": 0.3,
    "heuristic": 0.5,
    "toxicity": 0.2
  },
  "best_threshold": 0.35,
  "best_f1": 0.8567,
  "best_confusion": {
    "tp": 450,
    "fp": 50,
    "fn": 100,
    "tn": 400
  },
  "baseline": {
    "weights": {"llm": 0.3, "heuristic": 0.5, "toxicity": 0.2},
    "threshold": 0.35,
    "f1": 0.8234,
    "confusion": {...}
  },
  "grid_search": {
    "computed": 234,
    "cached": 766
  }
}
```

## Integration Example

Full calibration workflow:

```python
from src.detection.calibration import (
    load_data,
    ComponentScorer,
    GridSearchOptimizer
)

# 1. Load labeled data
dataset = load_data("data/labeled.db")
print(f"Loaded {len(dataset)} examples")

# 2. Score components
scorer = ComponentScorer(
    include_llm=True,
    cache_sqlite=".calib_cache.db"
)
components = scorer.score_dataset(dataset)

# 3. Prepare k-fold indices
n = len(components)
folds = 5
fold_indices = [list(range(i, n, folds)) for i in range(folds)]

# 4. Optimize parameters
optimizer = GridSearchOptimizer(
    components=components,
    folds=fold_indices
)
result = optimizer.optimize(weight_step=0.1)

# 5. Apply results
print(f"Best F1: {result['f1']:.4f}")
print(f"Weights: LLM={result['weights'][0]:.2f}, "
      f"Heur={result['weights'][1]:.2f}, "
      f"Tox={result['weights'][2]:.2f}")
print(f"Threshold: {result['threshold']:.2f}")
```

## Performance Optimization

### Caching Strategy

The system uses a two-tier caching approach:

1. **SQLite Cache** (recommended):
   - Persistent across runs
   - Keyed by thread content hash
   - Survives dataset reordering
   - Enables parallel writes

2. **JSON Cache** (legacy):
   - Simple key-value store
   - Keyed by dataset index
   - Fast for repeated runs on same dataset
   - Breaks on dataset changes

### Parallel Processing

Component scoring uses `ThreadPoolExecutor` for parallelism:

```bash
# Control parallelism
export FWMS_WORKERS=32  # Default: 16
python scripts/calibrate_detector.py data.db
```

**Recommended**: Set `FWMS_WORKERS` to 2x CPU cores for I/O-bound LLM calls.

### Grid Search Resume

Grid search automatically resumes from cache:

```bash
# Run 1: Interrupted after 100 evaluations
python scripts/calibrate_detector.py data.db --weight-step 0.05

# Run 2: Resumes from cache, only computes remaining evaluations
python scripts/calibrate_detector.py data.db --weight-step 0.05
```

Cache files are dataset-specific (via content hash), so changing data invalidates cache automatically.

## Testing

Verify the refactored code:

```bash
# Syntax check
python -m py_compile src/detection/calibration/*.py

# Import test
PYTHONPATH=. python -c "
from src.detection.calibration import (
    load_data, ComponentScorer, GridSearchOptimizer
)
print('All imports successful!')
"

# CLI test
PYTHONPATH=. python scripts/calibrate_detector.py --help
```

## Migration Notes

### Breaking Changes
None - the CLI interface is fully preserved.

### Deprecated
- `--cache` flag (JSON cache): Still works but prefer `--cache-sqlite`

### New Features
- Modular imports for programmatic use
- Better progress tracking with cache hit rates
- Dataset-specific grid cache (prevents cross-contamination)

## Benefits of Refactoring

1. **Modularity**: Each module has single responsibility
2. **Testability**: Easy to unit test individual components
3. **Reusability**: Components can be used independently
4. **Maintainability**: Smaller files, clearer organization
5. **Extensibility**: Easy to add new evaluation metrics or search strategies
6. **Documentation**: Each module is self-contained and documented

## Future Enhancements

Potential improvements:

- [ ] Bayesian optimization as alternative to grid search
- [ ] Incremental learning from new labeled data
- [ ] Multi-objective optimization (F1, precision, recall)
- [ ] Automated hyperparameter tuning for component detectors
- [ ] Cross-dataset validation and transfer learning
