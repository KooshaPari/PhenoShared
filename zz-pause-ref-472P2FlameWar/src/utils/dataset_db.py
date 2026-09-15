"""SQLModel-backed dataset storage for labeled examples."""
from __future__ import annotations

import json
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Iterator, List, Optional

from sqlalchemy import Column, JSON, func, String, desc
from sqlmodel import Field, Session, SQLModel, create_engine, select
from sqlalchemy.sql.expression import cast as sqlalchemy_cast

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class LabeledExample(SQLModel, table=True):
    """Typed ORM model for labeled examples."""

    id: str = Field(primary_key=True, index=True)
    community: str | None = Field(default=None, index=True)
    label: int = Field(index=True)
    score: float | None = Field(default=None, index=True)
    comments: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))
    meta: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: int = Field(
        default_factory=lambda: int(datetime.now(timezone.utc).timestamp()),
        index=True,
    )


class DatasetDB:
    """High-level dataset interface built on SQLModel."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        self._engine = create_engine(
            f"sqlite:///{db_path}",
            echo=False,
            connect_args={"check_same_thread": False},
        )
        SQLModel.metadata.create_all(self._engine)

    @contextmanager
    def session(self) -> Iterator[Session]:
        with Session(self._engine) as session:
            yield session

    @staticmethod
    def _normalize_example(example: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "id": example.get("id", ""),
            "community": example.get("community"),
            "label": int(example.get("label", 0)),
            "score": float(example["score"]) if example.get("score") is not None else None,
            "comments": example.get("comments", []),
            "meta": example.get("metadata", {}),
            "created_at": int(example.get("created_at", int(datetime.now(timezone.utc).timestamp()))),
        }

    def add_example(
        self,
        example: Dict[str, Any],
        *,
        skip_duplicates: bool = True,
    ) -> bool:
        data = self._normalize_example(example)
        with self.session() as session:
            existing = session.get(LabeledExample, data["id"])
            if existing and skip_duplicates:
                return False
            if existing and not skip_duplicates:
                for field, value in data.items():
                    setattr(existing, field, value)
                session.add(existing)
            else:
                session.add(LabeledExample(**data))
            session.commit()
            return True

    def add_batch(self, examples: List[Dict[str, Any]], batch_size: int = 1000) -> int:
        added = 0
        with self.session() as session:
            for idx, example in enumerate(examples, start=1):
                data = self._normalize_example(example)
                existing = session.get(LabeledExample, data["id"])
                if existing:
                    continue
                session.add(LabeledExample(**data))
                added += 1
                if idx % batch_size == 0:
                    session.commit()
            session.commit()
        return added

    def get_examples(
        self,
        *,
        label: Optional[int] = None,
        min_score: Optional[float] = None,
        max_score: Optional[float] = None,
        community: Optional[str] = None,
        limit: Optional[int] = None,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        stmt = select(LabeledExample).order_by(desc(LabeledExample.created_at))
        if label is not None:
            stmt = stmt.where(LabeledExample.label == int(label))
        if min_score is not None:
            stmt = stmt.where(LabeledExample.score >= float(min_score))
        if max_score is not None:
            stmt = stmt.where(LabeledExample.score <= float(max_score))
        if community is not None:
            stmt = stmt.where(sqlalchemy_cast(LabeledExample.community, String).like(f"%{community}%"))
        if limit is not None:
            stmt = stmt.limit(int(limit)).offset(int(offset))

        with self.session() as session:
            results = session.exec(stmt).all()

        examples: List[Dict[str, Any]] = []
        for row in results:
            examples.append(
                {
                    "id": row.id,
                    "community": row.community,
                    "label": row.label,
                    "score": row.score,
                    "comments": row.comments or [],
                    "metadata": row.meta or {},
                    "created_at": row.created_at,
                }
            )
        return examples

    def iter_examples(
        self,
        *,
        label: Optional[int] = None,
        batch_size: int = 1000,
    ) -> Iterator[List[Dict[str, Any]]]:
        offset = 0
        while True:
            batch = self.get_examples(label=label, limit=batch_size, offset=offset)
            if not batch:
                break
            yield batch
            offset += batch_size

    def count(self, label: Optional[int] = None) -> int:
        stmt = select(func.count()).select_from(LabeledExample)
        if label is not None:
            stmt = stmt.where(LabeledExample.label == int(label))
        with self.session() as session:
            return session.exec(stmt).one()

    def get_stats(self) -> Dict[str, Any]:
        total = self.count()
        pos = self.count(label=1)
        neg = self.count(label=0)

        stmt = (
            select(
                func.avg(LabeledExample.score),
                func.min(LabeledExample.score),
                func.max(LabeledExample.score),
            )
            .where(LabeledExample.score.isnot(None))
        )
        with self.session() as session:
            avg_score, min_score, max_score = session.exec(stmt).one()

        return {
            "total": total,
            "positive": pos,
            "negative": neg,
            "balance": pos / max(1, total),
            "avg_score": avg_score,
            "min_score": min_score,
            "max_score": max_score,
        }

    def import_from_jsonl(
        self,
        jsonl_path: str,
        *,
        batch_size: int = 1000,
        progress: bool = True,
    ) -> int:
        pbar = None
        if progress:
            try:
                from tqdm import tqdm

                with open(jsonl_path, "r", encoding="utf-8") as f:
                    total = sum(1 for _ in f)
                pbar = tqdm(total=total, desc=f"Importing {jsonl_path}", unit="ex")
            except Exception:
                pbar = None

        examples: List[Dict[str, Any]] = []
        imported = 0
        with open(jsonl_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    example = json.loads(line)
                    examples.append(example)
                    if len(examples) >= batch_size:
                        imported += self.add_batch(examples, batch_size=batch_size)
                        if pbar:
                            pbar.update(len(examples))
                        examples = []
                except Exception as exc:  # noqa: BLE001
                    logger.error("Failed to parse line: %s", exc)

        if examples:
            imported += self.add_batch(examples, batch_size=batch_size)
            if pbar:
                pbar.update(len(examples))

        if pbar:
            pbar.close()

        logger.info("Imported %d examples from %s", imported, jsonl_path)
        return imported

    def export_to_jsonl(
        self,
        jsonl_path: str,
        *,
        label: Optional[int] = None,
        progress: bool = True,
    ) -> int:
        total = self.count(label=label)
        pbar = None
        if progress:
            try:
                from tqdm import tqdm

                pbar = tqdm(total=total, desc=f"Exporting to {jsonl_path}", unit="ex")
            except Exception:
                pbar = None

        exported = 0
        with open(jsonl_path, "w", encoding="utf-8") as f:
            for batch in self.iter_examples(label=label, batch_size=1000):
                for ex in batch:
                    f.write(
                        json.dumps(
                            {
                                "id": ex["id"],
                                "community": ex["community"],
                                "label": ex["label"],
                                "comments": ex["comments"],
                            },
                            ensure_ascii=False,
                        )
                        + "\n"
                    )
                    exported += 1
                    if pbar:
                        pbar.update(1)

        if pbar:
            pbar.close()

        logger.info("Exported %d examples to %s", exported, jsonl_path)
        return exported

    def close(self) -> None:  # pragma: no cover - SQLModel handles cleanup
        self._engine.dispose()

    def __enter__(self) -> "DatasetDB":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()
