from __future__ import annotations
from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field


class CommentIn(BaseModel):
    id: str
    parent_id: Optional[str] = None
    text: str
    created_at: datetime


class ThreadPayload(BaseModel):
    community: str
    comments: List[CommentIn]
    window: Optional[Dict[str, int]] = None


class DetectResponse(BaseModel):
    is_flame_war: bool
    score: float = 0.0
    signals: Dict[str, Any] = Field(default_factory=dict)


class EmotionItem(BaseModel):
    id: str
    valence: float
    arousal: float


class EmotionResponse(BaseModel):
    per_comment: List[EmotionItem] = Field(default_factory=list)
    thread_stats: Dict[str, Any] = Field(default_factory=dict)


class MediationMessage(BaseModel):
    text: str
    style: Optional[str] = None
    target_party: Optional[str] = None


class MediationResponse(BaseModel):
    messages: List[MediationMessage] = Field(default_factory=list)
    rationale: Optional[str] = None


class EvaluateResponse(BaseModel):
    scores: Dict[str, float] = Field(default_factory=dict)
    explanation: Optional[str] = None


# Backwards compatibility exports
Comment = CommentIn

__all__ = [
    "Comment",
    "CommentIn",
    "ThreadPayload",
    "DetectResponse",
    "EmotionItem",
    "EmotionResponse",
    "MediationMessage",
    "MediationResponse",
    "EvaluateResponse",
]
