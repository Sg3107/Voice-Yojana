"""Rule-based eligibility matching.

Eligibility is decided here, in plain code. An LLM (if configured) may help
extract rules from text or explain results, but it never decides who qualifies.
"""
from datetime import date


def _check(rule: str, value, p: dict):
    """Return (ok, reason). reason is a {key, value} fact the UI can speak."""
    if rule == "states":
        return p.get("state") in value, {"key": "state", "value": p.get("state")}
    if rule == "gender":
        return p.get("gender") == value, {"key": "gender", "value": value}
    if rule == "age_min":
        return (p.get("age") or 0) >= value, {"key": "age", "value": p.get("age")}
    if rule == "age_max":
        return (p.get("age") or 999) <= value, {"key": "age", "value": p.get("age")}
    if rule == "occupations":
        return p.get("occupation") in value, {"key": "occupation", "value": p.get("occupation")}
    if rule == "income_max":
        inc = p.get("income")
        return (inc is not None and inc <= value), {"key": "income", "value": inc}
    if rule == "land_min":
        return (p.get("land_acres") or 0) >= value, {"key": "land", "value": p.get("land_acres")}
    if rule == "widow":
        return bool(p.get("widow")) == value, {"key": "widow", "value": True}
    if rule == "disability":
        return bool(p.get("disability")) == value, {"key": "disability", "value": True}
    return True, None  # unknown rules are ignored rather than silently blocking


def evaluate(scheme: dict, profile: dict) -> dict:
    """Check every rule. Eligible only if all pass."""
    reasons, eligible = [], True
    for rule, value in scheme.get("rules", {}).items():
        ok, reason = _check(rule, value, profile)
        if not ok:
            eligible = False
            break
        if reason and reason not in reasons:
            reasons.append(reason)
    return {"eligible": eligible, "reasons": reasons if eligible else []}


def days_left(scheme: dict):
    d = scheme.get("deadline")
    if not d:
        return None
    try:
        return (date.fromisoformat(d) - date.today()).days
    except ValueError:
        return None


def match_all(schemes: list, profile: dict) -> list:
    """Return eligible schemes for a profile, closing-soonest first."""
    out = []
    for s in schemes:
        res = evaluate(s, profile)
        if not res["eligible"]:
            continue
        left = days_left(s)
        if left is not None and left < 0:
            continue  # already closed
        out.append({**s, "reasons": res["reasons"], "days_left": left})
    out.sort(key=lambda s: (s["days_left"] is None, s["days_left"] or 0))
    return out
