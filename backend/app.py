"""VoiceYojana API Serves the voice frontend and the scheme-matching endpoints.

Runs with no API keys. ANTHROPIC_API_KEY is optional and only improves the
admin "extract rules from pasted text" feature.
"""
import json
import os
import re
import threading
import urllib.request
import uuid
from datetime import date, datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

try:
    from .matcher import match_all, evaluate
    from .parser import parse_field, STATES
except ImportError:
    from backend.matcher import match_all, evaluate
    from backend.parser import parse_field, STATES

BASE = Path(__file__).resolve().parent
RUNTIME = Path("/tmp/runtime") if os.getenv("VERCEL") else BASE.parent / "runtime"
try:
    RUNTIME.mkdir(exist_ok=True, parents=True)
except OSError:
    RUNTIME = Path("/tmp/runtime")
    RUNTIME.mkdir(exist_ok=True, parents=True)
SCHEMES_FILE = RUNTIME / "schemes.json"
PROFILES_FILE = RUNTIME / "profiles.json"
LOCK = threading.Lock()

app = FastAPI(title="VoiceYojana", redirect_slashes=False)


@app.middleware("http")
async def vercel_path_fixer(request: Request, call_next):
    path_param = request.query_params.get("path")
    if path_param:
        clean = path_param.lstrip("/")
        request.scope["path"] = "/api/" + clean
    elif request.scope["path"] in ("/api/index.py", "/index.py", "/api", "/api/"):
        matched = request.headers.get("x-matched-path") or request.headers.get("x-forwarded-uri")
        if matched:
            request.scope["path"] = matched
    response = await call_next(request)
    return response


# ---------- tiny JSON store ----------
def load(path: Path, default):
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    tmp_path = Path("/tmp") / path.name
    if tmp_path.exists() and tmp_path != path:
        try:
            return json.loads(tmp_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return default


def save(path: Path, data):
    try:
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    except OSError:
        tmp_path = Path("/tmp") / path.name
        tmp_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def get_schemes() -> list:
    """Runtime copy (with admin additions) if present, else the bundled seed data."""
    return load(SCHEMES_FILE, None) or load(BASE / "data" / "schemes.json", [])


# ---------- models ----------
class ParseIn(BaseModel):
    field: str
    text: str


class ProfileIn(BaseModel):
    name: str
    age: int
    gender: str
    state: str
    occupation: str
    income: Optional[float] = None
    land_acres: float = 0
    widow: bool = False
    disability: bool = False
    language: str = "en"


class SchemeIn(BaseModel):
    name: str
    benefit: str
    rules: dict = {}
    deadline: Optional[str] = None
    documents: list = []
    how_to_apply: str = "Visit the official portal or your nearest Common Service Centre (CSC)."
    official_link: str = "https://www.myscheme.gov.in"


class ExtractIn(BaseModel):
    text: str


PROFILES_CACHE = {}

# ---------- endpoints ----------
@app.get("/api/status")
@app.get("/status")
def status():
    return {"ok": True, "llm_enabled": bool(os.getenv("ANTHROPIC_API_KEY")), "schemes": len(get_schemes())}


@app.get("/api/schemes")
@app.get("/schemes")
def list_schemes():
    return get_schemes()


@app.post("/api/parse")
@app.post("/parse")
def parse(body: ParseIn):
    value, ok = parse_field(body.field, body.text)
    return {"value": value, "ok": ok}


@app.post("/api/profiles")
@app.post("/profiles")
def create_profile(body: ProfileIn):
    pid = uuid.uuid4().hex[:10]
    with LOCK:
        profiles = load(PROFILES_FILE, {})
        data = {**body.model_dump(), "id": pid, "alerts": []}
        profiles[pid] = data
        PROFILES_CACHE[pid] = data
        save(PROFILES_FILE, profiles)
    return {"id": pid}


@app.get("/api/profiles/{pid}")
@app.get("/profiles/{pid}")
def get_profile(pid: str):
    profile = PROFILES_CACHE.get(pid) or load(PROFILES_FILE, {}).get(pid)
    if not profile:
        raise HTTPException(404, "Profile not found")
    return profile


@app.get("/api/profiles/{pid}/matches")
@app.get("/profiles/{pid}/matches")
def matches(pid: str):
    profile = PROFILES_CACHE.get(pid) or load(PROFILES_FILE, {}).get(pid)
    if not profile:
        raise HTTPException(404, "Profile not found")
    return match_all(get_schemes(), profile)


@app.post("/api/matches")
@app.post("/matches")
def match_direct(body: ProfileIn):
    """Stateless matching endpoint: evaluate schemes directly without needing prior profile save."""
    return match_all(get_schemes(), body.model_dump())


@app.delete("/api/profiles/{pid}")
@app.delete("/profiles/{pid}")
def delete_profile(pid: str):
    with LOCK:
        PROFILES_CACHE.pop(pid, None)
        profiles = load(PROFILES_FILE, {})
        profiles.pop(pid, None)
        save(PROFILES_FILE, profiles)
    return {"deleted": True}


@app.get("/api/alerts/{pid}")
@app.get("/alerts/{pid}")
def alerts(pid: str, after: int = 0):
    """Frontend polls this. Returns alerts with index > after."""
    profile = PROFILES_CACHE.get(pid) or load(PROFILES_FILE, {}).get(pid)
    if not profile:
        raise HTTPException(404, "Profile not found")
    return [a for a in profile["alerts"] if a["index"] > after]


@app.post("/api/schemes")
@app.post("/schemes")
def add_scheme(body: SchemeIn):
    """Admin: add a new scheme and alert every saved profile that qualifies."""
    sid = "new-" + uuid.uuid4().hex[:6]
    scheme = {
        "id": sid, "level": "central", "verified": False, "last_updated": date.today().isoformat(),
        "name": {l: body.name for l in ("en", "hi", "te")},
        "benefit": {l: body.benefit for l in ("en", "hi", "te")},
        "rules": body.rules, "documents": body.documents or ["Aadhaar card"],
        "how_to_apply": body.how_to_apply, "deadline": body.deadline,
        "official_link": body.official_link, "is_new": True,
    }
    notified = 0
    with LOCK:
        schemes = get_schemes() + [scheme]
        save(SCHEMES_FILE, schemes)
        profiles = load(PROFILES_FILE, {})
        for p in profiles.values():
            if evaluate(scheme, p)["eligible"]:
                p["alerts"].append({"index": len(p["alerts"]) + 1, "scheme_id": sid,
                                    "scheme_name": body.name, "ts": datetime.now().isoformat()})
                notified += 1
        save(PROFILES_FILE, profiles)
    return {"id": sid, "notified": notified}


@app.post("/api/reset")
@app.post("/reset")
def reset():
    """Demo helper: remove admin-added schemes and all alerts."""
    with LOCK:
        SCHEMES_FILE.unlink(missing_ok=True)
        (Path("/tmp") / "schemes.json").unlink(missing_ok=True)
        PROFILES_CACHE.clear()
        profiles = load(PROFILES_FILE, {})
        for p in profiles.values():
            p["alerts"] = []
        save(PROFILES_FILE, profiles)
    return {"reset": True}


# ---------- rule extraction from pasted scheme text ----------
def extract_basic(text: str) -> dict:
    """No-key fallback: simple patterns for the most common eligibility phrases."""
    t = text.lower()
    rules: dict = {}
    m = re.search(r"(\d{2})\s*(?:-|to)\s*(\d{2})\s*years", t)
    if m:
        rules["age_min"], rules["age_max"] = int(m.group(1)), int(m.group(2))
    else:
        m = re.search(r"(?:above|over|at least|minimum)\s*(\d{2})", t)
        if m:
            rules["age_min"] = int(m.group(1))
        m = re.search(r"(?:below|under|up to|maximum)\s*(\d{2})\s*years", t)
        if m:
            rules["age_max"] = int(m.group(1))
    if re.search(r"\b(women|woman|female|girl)\b", t):
        rules["gender"] = "female"
    if "widow" in t:
        rules["widow"] = True
    if re.search(r"disab|divyang", t):
        rules["disability"] = True
    occ = [o for o, kw in (("farmer", "farmer"), ("artisan", "artisan|tailor|weaver"), ("vendor", "vendor"),
                           ("laborer", "labour|laborer|worker"), ("business", "shop|business|enterprise")) if re.search(kw, t)]
    if occ:
        rules["occupations"] = occ
    m = re.search(r"(?:income|earning)[^.\d]{0,40}?(?:rs\.?|₹)?\s*([\d,]+)\s*(lakh)?", t)
    if m:
        v = float(m.group(1).replace(",", "") or 0) * (100000 if m.group(2) else 1)
        if v >= 10000:
            rules["income_max"] = int(v)
    states = [s for s in STATES if s.lower() in t]
    if states:
        rules["states"] = states
    return rules


def extract_llm(text: str) -> dict:
    prompt = ("Extract eligibility rules from this government scheme text. Reply with JSON only, using any of these keys: "
              "states (list of state names), gender ('female' or 'male'), age_min, age_max, occupations (subset of "
              "farmer, artisan, vendor, business, laborer, student, homemaker), income_max (rupees per year), "
              "land_min (acres), widow (true), disability (true). Omit keys that are not stated.\n\n" + text[:6000])
    req = urllib.request.Request(
        "https://api.anthropic.com/v1/messages",
        data=json.dumps({"model": os.getenv("LLM_MODEL", "claude-sonnet-4-6"), "max_tokens": 500,
                         "messages": [{"role": "user", "content": prompt}]}).encode(),
        headers={"content-type": "application/json", "x-api-key": os.environ["ANTHROPIC_API_KEY"],
                 "anthropic-version": "2023-06-01"})
    with urllib.request.urlopen(req, timeout=30) as r:
        out = json.loads(r.read())["content"][0]["text"]
    return json.loads(re.search(r"\{.*\}", out, re.S).group())


@app.post("/api/extract")
@app.post("/extract")
def extract(body: ExtractIn):
    if os.getenv("ANTHROPIC_API_KEY"):
        try:
            return {"rules": extract_llm(body.text), "method": "llm"}
        except Exception as e:  # network, quota or bad JSON: fall back instead of failing
            return {"rules": extract_basic(body.text), "method": "basic", "note": f"AI extraction failed ({type(e).__name__}); used basic parsing."}
    return {"rules": extract_basic(body.text), "method": "basic",
            "note": "AI key not set. Used basic pattern parsing. Review the rules before saving."}


# Frontend last, so /api routes win.
app.mount("/", StaticFiles(directory=BASE.parent / "frontend", html=True), name="frontend")
