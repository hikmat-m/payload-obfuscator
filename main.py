"""
FastAPI application for the Command Injection Obfuscation Tool.

The app is a documentation / payload-generation reference: it builds strings,
it never executes them. See ``obfuscation.engine`` for transformations.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Request, Form
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field, field_validator

from obfuscation import (
    CATEGORIES,
    final_payload,
    generate_obfuscated_commands,
    get_all_technique_ids,
    get_platforms,
    get_stats,
    get_tags,
    get_technique,
    get_techniques_by_category,
    search_techniques,
)

# --------------------------------------------------------------------------- #
# Configuration / logging
# --------------------------------------------------------------------------- #
BASE_DIR = Path(__file__).resolve().parent
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
logging.basicConfig(
    level=getattr(logging, LOG_LEVEL, logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("payload_obfuscator")

MAX_COMMAND_LENGTH = int(os.getenv("MAX_COMMAND_LENGTH", "2000"))
MAX_TECHNIQUES = int(os.getenv("MAX_TECHNIQUES", "100"))

app = FastAPI(
    title="Payload Obfuscator",
    version="2.0.0",
    description="Educational reference and generator for command obfuscation and filter/WAF bypass techniques.",
)

# CORS: comma-separated origins via CORS_ORIGINS, "*" by default for local dev.
_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=BASE_DIR / "templates")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Content-Security-Policy", "default-src 'self' https: 'unsafe-inline'")
    return response


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #
class ObfuscationRequest(BaseModel):
    base_command: str = Field(..., min_length=1, max_length=MAX_COMMAND_LENGTH)
    selected_techniques: List[str] = Field(..., min_length=1, max_length=MAX_TECHNIQUES)
    chain: bool = False

    @field_validator("base_command")
    @classmethod
    def _strip_command(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("base_command must not be empty")
        return value

    @field_validator("selected_techniques")
    @classmethod
    def _clean_techniques(cls, value: List[str]) -> List[str]:
        return [t.strip() for t in value if isinstance(t, str) and t.strip()]


# --------------------------------------------------------------------------- #
# Error handling
# --------------------------------------------------------------------------- #
@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = [
        {"loc": list(e.get("loc", [])), "msg": e.get("msg", ""), "type": e.get("type", "")}
        for e in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": "Validation failed", "errors": errors})


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# --------------------------------------------------------------------------- #
# HTML pages
# --------------------------------------------------------------------------- #
@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    """Main page with the checklist UI."""
    return templates.TemplateResponse(
        "index.html",
        {
            "request": request,
            "categories": CATEGORIES,
            "techniques": {c["id"]: {"techniques": get_techniques_by_category(c["id"])} for c in CATEGORIES},
            "stats": get_stats(),
            "platforms": get_platforms(),
            "tags": get_tags(),
        },
    )


# --------------------------------------------------------------------------- #
# Metadata API
# --------------------------------------------------------------------------- #
@app.get("/api/health")
async def api_health():
    """Health check plus library statistics."""
    return {"status": "ok", "version": app.version, **get_stats()}


@app.get("/health", include_in_schema=False)
async def health_alias():
    """Convenience alias for monitors probing /health."""
    return await api_health()


@app.get("/api/stats")
async def api_stats():
    return get_stats()


@app.get("/api/categories")
async def api_categories():
    """All categories with their technique counts."""
    return {
        "categories": [
            {**category, "count": len(get_techniques_by_category(category["id"]))}
            for category in CATEGORIES
        ]
    }


@app.get("/api/categories/{category_id}/techniques")
async def api_category_techniques(category_id: str):
    techniques = get_techniques_by_category(category_id)
    if not techniques:
        raise HTTPException(status_code=404, detail=f"Unknown category: {category_id}")
    return {"category": category_id, "techniques": techniques}


@app.get("/api/techniques")
async def api_techniques(
    category: Optional[str] = None,
    platform: Optional[str] = None,
    tag: Optional[str] = None,
    difficulty: Optional[str] = None,
    search: Optional[str] = None,
):
    """Flat, filterable technique catalogue."""
    if category and category not in {c["id"] for c in CATEGORIES}:
        raise HTTPException(status_code=404, detail=f"Unknown category: {category}")
    return {
        "techniques": search_techniques(
            query=search, category=category, platform=platform, tag=tag, difficulty=difficulty
        )
    }


@app.get("/api/techniques/{technique_id}")
async def api_technique_detail(technique_id: str):
    technique = get_technique(technique_id)
    if technique is None:
        raise HTTPException(status_code=404, detail=f"Unknown technique: {technique_id}")
    return technique


# --------------------------------------------------------------------------- #
# Generation API
# --------------------------------------------------------------------------- #
@app.post("/api/generate")
async def api_generate(payload: ObfuscationRequest):
    """Generate obfuscated payloads, optionally chaining techniques."""
    valid_ids = set(get_all_technique_ids())
    unknown = [t for t in payload.selected_techniques if t not in valid_ids]
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown technique id(s): {', '.join(unknown)}",
        )

    results = generate_obfuscated_commands(
        payload.base_command, payload.selected_techniques, chain=payload.chain
    )
    logger.info(
        "Generated %d result(s) for %d technique(s) (chain=%s)",
        len(results), len(payload.selected_techniques), payload.chain,
    )
    return {
        "base_command": payload.base_command,
        "chain": payload.chain,
        "count": len(results),
        "results": results,
        "final_payload": final_payload(results),
    }


# --------------------------------------------------------------------------- #
# Form-based fallback
# --------------------------------------------------------------------------- #
@app.post("/generate", response_class=HTMLResponse)
async def generate_form(
    request: Request,
    base_command: str = Form(...),
    selected_techniques: str = Form("[]"),
    chain: bool = Form(False),
):
    """Handle a plain HTML form submission (no JavaScript required)."""
    import json

    base_command = base_command.strip()
    try:
        techniques = json.loads(selected_techniques) if selected_techniques else []
    except json.JSONDecodeError:
        techniques = []

    if not base_command or not techniques:
        return templates.TemplateResponse(
            "results.html",
            {
                "request": request,
                "base_command": base_command,
                "results": [],
                "selected_techniques": techniques,
                "error": "A base command and at least one technique are required.",
            },
        )

    results = generate_obfuscated_commands(base_command, techniques, chain=chain)
    return templates.TemplateResponse(
        "results.html",
        {
            "request": request,
            "base_command": base_command,
            "results": results,
            "selected_techniques": techniques,
            "chain": chain,
            "error": None,
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", "8000")),
    )
