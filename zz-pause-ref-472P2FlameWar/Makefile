# Comprehensive Makefile for Flame War Mediation System
# Usage: `make help` to list available targets

# ============================
# Configurable variables
# ============================
PY ?= python
UVICORN ?= uvicorn
STREAMLIT ?= streamlit
API ?= http://localhost:8000

# Calibration defaults (override on CLI: make calibrate DATA=... MODE=...)
DATA ?= scripts/data/calibration_sample.jsonl
MODE ?= sample            # sample|hf|reddit
FOLDS ?= 5
STEP ?= 0.1
INCLUDE_LLM ?= 0          # 1 to add --include-llm
CACHE ?= .calib_cache.db  # SQLite cache path
OUT ?= calib.json

# Apply calibration options
CALIB ?= $(OUT)
CALIB_JSON ?= config/calibration.json
MIN_IMPROVE ?= 0.02
FORCE ?= 0
ACCEPT_EQUAL ?= 0
YES ?= 0

# Auto-load guard env (for API startup)
CALIB_ENV ?= $(CALIB_JSON)
CAL_FORCE ?= 0
CAL_ACCEPT_EQUAL ?= 0
CAL_MARGIN ?= 0.02

# Python test options
PYTEST ?= pytest

# Helper for conditional flags
ifeq ($(INCLUDE_LLM),1)
  _INCLUDE_LLM_FLAG := --include-llm
else
  _INCLUDE_LLM_FLAG :=
endif
ifeq ($(FORCE),1)
  _FORCE_FLAG := --force
else
  _FORCE_FLAG :=
endif
ifeq ($(ACCEPT_EQUAL),1)
  _ACCEPT_EQUAL_FLAG := --accept-equal
else
  _ACCEPT_EQUAL_FLAG :=
endif
ifeq ($(YES),1)
  _YES_FLAG := -y
else
  _YES_FLAG :=
endif

.PHONY: help
help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "\nTargets:\n"} /^[a-zA-Z0-9_\-]+:.*##/ { printf "  \033[36m%-24s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

# ============================
# Calibration
# ============================
.PHONY: calibrate
calibrate: ## Run generic calibration with current vars (DATA, MODE, FOLDS, STEP, INCLUDE_LLM, CACHE, OUT)
	PYTHONPATH=. $(PY) scripts/calibrate_detector.py $(DATA) \
	  --mode $(MODE) --folds $(FOLDS) --weight-step $(STEP) $(_INCLUDE_LLM_FLAG) \
	  --cache-sqlite $(CACHE) --out $(OUT)

.PHONY: calibrate-sample
calibrate-sample: ## Calibrate on bundled sample dataset (fast)
	$(MAKE) calibrate DATA=scripts/data/calibration_sample.jsonl MODE=sample FOLDS=3 STEP=0.5 INCLUDE_LLM=0 OUT=calib_sample.json CACHE=.calib_cache_sample.db

.PHONY: calibrate-hf-8k-llm
calibrate-hf-8k-llm: ## Calibrate on HF 8k weak-LLM dataset with LLM + cache
	$(MAKE) calibrate DATA=data/labeled_hf_weak_llm_8k.jsonl MODE=hf FOLDS=5 STEP=0.1 INCLUDE_LLM=1 OUT=calib_hf_weak_llm_8k.json CACHE=.calib_cache.db

# ============================
# Apply calibration
# ============================
.PHONY: apply-calibration-api
apply-calibration-api: ## Apply $(CALIB) via API with safety check and prompt on no-improvement
	PYTHONPATH=. $(PY) scripts/apply_calibration.py $(CALIB) --mode api --api-base $(API) \
	  --min-improve $(MIN_IMPROVE) $(_FORCE_FLAG) $(_ACCEPT_EQUAL_FLAG) $(_YES_FLAG)

.PHONY: apply-calibration-env
apply-calibration-env: ## Append values from $(CALIB) to config/.env (persistent)
	PYTHONPATH=. $(PY) scripts/apply_calibration.py $(CALIB) --mode env --env-path config/.env \
	  --min-improve $(MIN_IMPROVE) $(_FORCE_FLAG) $(_ACCEPT_EQUAL_FLAG) $(_YES_FLAG)

.PHONY: apply-calibration-json
apply-calibration-json: ## Copy $(CALIB) to $(CALIB_JSON) for API auto-load on restart
	PYTHONPATH=. $(PY) scripts/apply_calibration.py $(CALIB) --mode json --json-target $(CALIB_JSON) \
	  --min-improve $(MIN_IMPROVE) $(_FORCE_FLAG) $(_ACCEPT_EQUAL_FLAG) $(_YES_FLAG)

.PHONY: calibrate-and-apply
calibrate-and-apply: calibrate apply-calibration-api ## Calibrate then apply via API (uses current vars)

# ============================
# Run services
# ============================
.PHONY: run-api
run-api: ## Start FastAPI server (no auto-load)
	PYTHONPATH=. $(UVICORN) src.api.main:app --reload

.PHONY: run-api-calibrated
run-api-calibrated: ## Start API with auto-loading calibration JSON and guard env
	DETECTOR_CALIBRATION_JSON=$(CALIB_ENV) \
	DETECTOR_CALIBRATION_MIN_IMPROVEMENT=$(CAL_MARGIN) \
	DETECTOR_CALIBRATION_ACCEPT_EQUAL=$(CAL_ACCEPT_EQUAL) \
	DETECTOR_CALIBRATION_FORCE=$(CAL_FORCE) \
	PYTHONPATH=. $(UVICORN) src.api.main:app --reload

.PHONY: run-dashboard
run-dashboard: ## Start Streamlit dashboard
	PYTHONPATH=. $(STREAMLIT) run streamlit_app.py

# ============================
# Utilities
# ============================

.PHONY: run-dashboard-calibrated
run-dashboard-calibrated: ## Start Streamlit with auto-loading calibration JSON and guard env
	DETECTOR_CALIBRATION_JSON=$(CALIB_ENV) \
	DETECTOR_CALIBRATION_MIN_IMPROVEMENT=$(CAL_MARGIN) \
	DETECTOR_CALIBRATION_ACCEPT_EQUAL=$(CAL_ACCEPT_EQUAL) \
	DETECTOR_CALIBRATION_FORCE=$(CAL_FORCE) \
	PYTHONPATH=. $(STREAMLIT) run streamlit_app.py

.PHONY: print-config
print-config: ## GET /pipeline/config from API
	curl -s $(API)/pipeline/config | sed 's/\\\n/\n/g' | sed 's/,/,&\n/g'

.PHONY: console-detect
console-detect: ## Interactive console detection (heuristic)
	PYTHONPATH=. $(PY) scripts/console_detect.py --mode heuristic

.PHONY: clean-calib-cache
clean-calib-cache: ## Remove the default calibration cache file
	rm -f $(CACHE)

# ============================
# Quality
# ============================
.PHONY: test
test: ## Run unit tests (quick)
	$(PYTEST) -q

.PHONY: coverage
coverage: ## Run unit tests with coverage for src/
	$(PYTEST) -v --cov=src

.PHONY: lint
lint: ## Run ruff (if installed)
	ruff check src/ || true

