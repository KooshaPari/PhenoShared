import json
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Optional, Tuple


@dataclass
class IndexRecord:
    offset: int
    length: int


class JsonlIndex:
    def __init__(self, index_path: str) -> None:
        self.path = Path(index_path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._index: Dict[str, IndexRecord] = {}

    def load(self) -> None:
        self._index.clear()
        if not self.path.exists():
            return
        for line in self.path.read_text(encoding="utf-8").splitlines():
            try:
                obj = json.loads(line)
                tid = obj["thread_id"]
                self._index[tid] = IndexRecord(offset=int(obj["offset"]), length=int(obj["length"]))
            except Exception:
                continue

    def append(self, thread_id: str, offset: int, length: int) -> None:
        with self.path.open("a", encoding="utf-8") as f:
            f.write(json.dumps({"thread_id": thread_id, "offset": offset, "length": length}) + "\n")
        self._index[thread_id] = IndexRecord(offset=offset, length=length)

    def get(self, thread_id: str) -> Optional[IndexRecord]:
        return self._index.get(thread_id)

    def __contains__(self, thread_id: str) -> bool:  # convenience
        return thread_id in self._index

    def __len__(self) -> int:
        return len(self._index)

    def resume_position(self) -> int:
        # Return the byte position in dataset to resume indexing from (end of last indexed record)
        if not self.path.exists():
            return 0
        lines = [ln for ln in self.path.read_text(encoding="utf-8").splitlines() if ln.strip()]
        if not lines:
            return 0
        try:
            last = json.loads(lines[-1])
            return int(last.get("offset", 0)) + int(last.get("length", 0))
        except Exception:
            return 0


def read_record_by_offset(dataset_path: str, offset: int, length: int) -> Optional[dict]:
    p = Path(dataset_path)
    if not p.exists():
        return None
    with p.open("rb") as f:
        f.seek(offset)
        raw = f.read(length)
    try:
        return json.loads(raw.decode("utf-8").rstrip("\n"))
    except Exception:
        return None
