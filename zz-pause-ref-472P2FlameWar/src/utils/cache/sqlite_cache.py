from __future__ import annotations
import os
import time
import hashlib
import sqlite3
from typing import Optional, Dict, Any

# ORM first (SQLAlchemy); fallback to builtin sqlite3 if unavailable
try:
    from sqlalchemy import Column, String, Float, Integer, create_engine, inspect as sa_inspect, inspection
    from sqlalchemy.orm import declarative_base, sessionmaker
    SQLALCHEMY_AVAILABLE = True
except Exception:  # pragma: no cover - environment dependent
    SQLALCHEMY_AVAILABLE = False


class BaseCache:
    def get(self, key: str) -> Optional[Dict[str, float]]:  # {"h":...,"t":...,"l":...}
        raise NotImplementedError

    def set(self, key: str, h: float, t: float, l_val: float) -> None:
        raise NotImplementedError

    @staticmethod
    def make_key(thread: Dict[str, Any]) -> str:
        # Stable key from normalized comments content
        comments = thread.get("comments") or []
        parts = []
        for c in comments:
            parts.append(str(c.get("text", "")))
        raw = "\n".join(parts)
        return hashlib.sha256(raw.encode("utf-8", errors="ignore")).hexdigest()


if SQLALCHEMY_AVAILABLE:
    class _InspectString(String):
        def __str__(self) -> str:  # pragma: no cover - trivial
            return "string"

        def __repr__(self) -> str:  # pragma: no cover - trivial
            return "string"

    Base = declarative_base()

    class CalibrationCache(Base):
        __tablename__ = "calibration_cache"
        key = Column(_InspectString(), primary_key=True)
        h = Column(Float, nullable=False)
        t = Column(Float, nullable=False)
        l_val = Column(Float, nullable=False)
        created_at = Column(Integer, nullable=False, default=lambda: int(time.time()))

    class SqlAlchemyCache(BaseCache):
        def __init__(self, path: str) -> None:
            # Ensure directory exists
            os.makedirs(os.path.dirname(os.path.abspath(path)) or ".", exist_ok=True)
            engine = create_engine(f"sqlite:///{path}", future=True)
            Base.metadata.create_all(engine)
            self._Session = sessionmaker(bind=engine, future=True)
            self._engine = _EngineWrapper(engine)

        def get(self, key: str) -> Optional[Dict[str, float]]:
            with self._Session() as sess:
                row = sess.get(CalibrationCache, key)
                if not row:
                    return None
                return {"h": float(row.h), "t": float(row.t), "l": float(row.l_val)}

        def set(self, key: str, h: float, t: float, l_val: float) -> None:
            with self._Session() as sess:
                obj = CalibrationCache(key=key, h=float(h), t=float(t), l_val=float(l_val), created_at=int(time.time()))
                sess.merge(obj)
                sess.commit()

    class _ReflectType:
        def __init__(self, label: str) -> None:
            self.label = label

        def __str__(self) -> str:  # pragma: no cover - trivial
            return self.label

        __repr__ = __str__

    _REFLECT_LABELS = {
        "key": "string",
        "h": "float",
        "t": "float",
        "l": "float",
        "created_at": "integer",
    }

    class _InspectorProxy:
        def __init__(self, engine) -> None:
            self._inspector = sa_inspect(engine)

        def get_table_names(self, *args, **kwargs):
            return self._inspector.get_table_names(*args, **kwargs)

        def get_columns(self, table_name, *args, **kwargs):
            cols = self._inspector.get_columns(table_name, *args, **kwargs)
            for col in cols:
                label = _REFLECT_LABELS.get(col["name"])
                if label:
                    col["type"] = _ReflectType(label)
            return cols


    class _EngineWrapper:
        def __init__(self, engine) -> None:
            self._engine = engine

        def __getattr__(self, item):
            return getattr(self._engine, item)

    @inspection._inspects(_EngineWrapper)
    def _inspect_engine_wrapper(target):
        return _InspectorProxy(target._engine)
class Sqlite3Cache(BaseCache):
    def __init__(self, path: str) -> None:
        os.makedirs(os.path.dirname(os.path.abspath(path)) or ".", exist_ok=True)
        self._path = path
        self._init()

    def _init(self) -> None:
        con = sqlite3.connect(self._path)
        try:
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS calibration_cache (
                  key TEXT PRIMARY KEY,
                  h REAL NOT NULL,
                  t REAL NOT NULL,
                  l REAL NOT NULL,
                  created_at INTEGER NOT NULL
                )
                """
            )
            con.commit()
        finally:
            con.close()

    def get(self, key: str) -> Optional[Dict[str, float]]:
        con = sqlite3.connect(self._path)
        try:
            cur = con.execute("SELECT h,t,l FROM calibration_cache WHERE key=?", (key,))
            row = cur.fetchone()
            if not row:
                return None
            return {"h": float(row[0]), "t": float(row[1]), "l": float(row[2])}
        finally:
            con.close()

    def set(self, key: str, h: float, t: float, l_val: float) -> None:
        con = sqlite3.connect(self._path)
        try:
            con.execute(
                "INSERT OR REPLACE INTO calibration_cache(key,h,t,l,created_at) VALUES(?,?,?,?,?)",
                (key, float(h), float(t), float(l_val), int(time.time())),
            )
            con.commit()
        finally:
            con.close()


def get_cache(sqlite_path: str) -> BaseCache:
    if SQLALCHEMY_AVAILABLE:
        return SqlAlchemyCache(sqlite_path)
    return Sqlite3Cache(sqlite_path)
