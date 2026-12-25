"""Pydantic schemas for request/response validation in Nova AI Lens."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

Verdict = Literal["REAL", "CAUTION", "LIKELY_AI"]
ScamRisk = Literal["low", "medium", "high"]
MediaType = Literal["photo", "video", "voice", "text", "url"]
Lang = Literal["en", "ta", "hi"]


class JsonAnalyzeRequest(BaseModel):
    media_type: Literal["text", "url"]
    text: Optional[str] = Field(default=None, max_length=20000)
    url: Optional[str] = Field(default=None, max_length=2048)
    lang: Lang = "en"


class ModelAssessment(BaseModel):
    """Structured output expected from NIM or Gemini."""

    ai_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    scam_risk: ScamRisk = "low"
    clues: list[str] = Field(default_factory=list, max_length=6)
    transcript: Optional[str] = None

    @field_validator("scam_risk", mode="before")
    @classmethod
    def _normalize_risk(cls, value):
        if isinstance(value, str):
            v = value.strip().lower()
            if v in {"low", "medium", "high"}:
                return v
        return "low"

    @field_validator("clues", mode="before")
    @classmethod
    def _normalize_clues(cls, value):
        if isinstance(value, str):
            return [value.strip()] if value.strip() else []
        if isinstance(value, list):
            return [str(x).strip() for x in value if str(x).strip()]
        return []


class AnalyzeDebug(BaseModel):
    ai_probability: Optional[float] = None


class AnalyzeResponse(BaseModel):
    verdict: Verdict
    scam_risk: ScamRisk
    clues: list[str] = Field(min_length=2, max_length=2)
    spokenText: str
    shareSummary: str
    uncertaintyNote: str
    nextStep: str
    engine: str
    debug: AnalyzeDebug = Field(alias="_debug")

    model_config = {"populate_by_name": True}


class HealthResponse(BaseModel):
    ready: bool
    engine: str
    key_present: bool
    providers: list[str]
    model_audit: Optional[str] = None
