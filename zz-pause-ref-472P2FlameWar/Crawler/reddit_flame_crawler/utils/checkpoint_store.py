import asyncio
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Optional, Set


@dataclass
class SubredditState:
    seen_ids: Set[str] = field(default_factory=set)
    newest_created_utc: float = 0.0
    newest_submission_id: str = ""
    oldest_created_utc: float = 0.0
    oldest_submission_id: str = ""


class CheckpointStore:
    def __init__(self, path: str, autoflush_every: int = 5) -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = asyncio.Lock()
        self.subreddits: Dict[str, SubredditState] = {}
        self.pending_changes = 0
        self.autoflush_every = max(1, autoflush_every)

    async def load(self) -> None:
        async with self.lock:
            if not self.path.exists():
                return
            try:
                data = json.loads(self.path.read_text(encoding="utf-8"))
                for sub, obj in data.get("subreddits", {}).items():
                    st = SubredditState(
                        seen_ids=set(obj.get("seen_ids", [])),
                        newest_created_utc=float(obj.get("newest_created_utc", 0.0)),
                        newest_submission_id=str(obj.get("newest_submission_id", "")),
                        oldest_created_utc=float(obj.get("oldest_created_utc", 0.0)),
                        oldest_submission_id=str(obj.get("oldest_submission_id", "")),
                    )
                    self.subreddits[sub] = st
            except Exception:
                # corrupt or empty file: ignore
                self.subreddits = {}

    async def flush(self) -> None:
        async with self.lock:
            data = {
                "subreddits": {
                    sub: {
                        "seen_ids": sorted(list(st.seen_ids))[-1000:],
                        "newest_created_utc": st.newest_created_utc,
                        "newest_submission_id": st.newest_submission_id,
                        "oldest_created_utc": st.oldest_created_utc,
                        "oldest_submission_id": st.oldest_submission_id,
                    }
                    for sub, st in self.subreddits.items()
                }
            }
            tmp = self.path.with_suffix(self.path.suffix + ".tmp")
            tmp.write_text(json.dumps(data), encoding="utf-8")
            tmp.replace(self.path)
            self.pending_changes = 0

    async def has_seen(self, subreddit: str, submission_id: str) -> bool:
        async with self.lock:
            st = self.subreddits.get(subreddit)
            if not st:
                return False
            return submission_id in st.seen_ids

    async def mark_seen(self, subreddit: str, submission_id: str, created_utc: float) -> None:
        async with self.lock:
            st = self.subreddits.setdefault(subreddit, SubredditState())
            st.seen_ids.add(submission_id)
            if st.newest_created_utc == 0.0 or created_utc >= st.newest_created_utc:
                st.newest_created_utc = created_utc
                st.newest_submission_id = submission_id
            if st.oldest_created_utc == 0.0 or created_utc <= st.oldest_created_utc:
                st.oldest_created_utc = created_utc
                st.oldest_submission_id = submission_id
            self.pending_changes += 1
            if self.pending_changes >= self.autoflush_every:
                await self.flush()

    async def get_bounds(self, subreddit: str) -> Dict[str, Optional[float]]:
        async with self.lock:
            st = self.subreddits.get(subreddit)
            if not st:
                return {
                    "oldest_created_utc": None,
                    "oldest_submission_id": None,
                    "newest_created_utc": None,
                    "newest_submission_id": None,
                }
            return {
                "oldest_created_utc": st.oldest_created_utc,
                "oldest_submission_id": st.oldest_submission_id,
                "newest_created_utc": st.newest_created_utc,
                "newest_submission_id": st.newest_submission_id,
            }
