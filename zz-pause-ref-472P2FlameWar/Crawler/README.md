# Reddit Flame-War Dataset Collector

Asynchronous Reddit crawler using asyncpraw that streams submissions and comment trees,
annotates with sentiment/toxicity, and writes JSONL entries in real time for LLM retrieval.

## Setup

1. Python 3.10+
2. `praw.ini` with a `[default]` section for Reddit API credentials.
3. Install deps:

```bash
pip install -r requirements.txt
```

## Run Crawler

```bash
python main.py
```

Environment overrides:

- `SUBREDDITS=politics,worldnews,technology,AskReddit`
- `OUTPUT_PATH=reddit_flame_crawler/datasets/reddit_flame_dataset.jsonl`
- `ENABLE_HF_MODELS=true`
- `USE_PROCESS_POOL=true` and `NUM_PROCESSORS=2`

## API (Optional)

Start FastAPI server to query dataset stats/tail:

```bash
python api_main.py
```

Endpoints:
- `GET /health`
- `GET /tail?n=50`
- `GET /stats/subreddit?subreddit=politics&n=200`

## Dataset Schema
Each JSONL line contains one conversation unit (submission + comments) with sentiment/toxicity and conversation stats.

## Notes
- Modular architecture for fetch → process → write.
- LLM tools in `reddit_flame_crawler/tools.py` for agent integration.
