"""Evidence Validation Engine.

Ensures every requirement quote actually exists in the original client text.
Prevents fabricated/hallucinated evidence from being displayed as verified.
"""

import re
from typing import Dict, Optional, Tuple


def _normalize_with_map(text: str) -> Tuple[str, list]:
    """Lowercase and collapse whitespace while mapping normalized indices back to original indices."""
    norm_chars = []
    index_map = []
    in_space = False
    for i, ch in enumerate(text):
        if ch.isspace():
            if not in_space and norm_chars:
                norm_chars.append(" ")
                index_map.append(i)
            in_space = True
        else:
            norm_chars.append(ch.lower())
            index_map.append(i)
            in_space = False
    return "".join(norm_chars).rstrip(), index_map


def find_evidence_span(source_text: str, quote: str) -> Optional[Tuple[int, int]]:
    """Return (start, end) character offsets in source_text if quote is genuinely present."""
    if not source_text or not quote:
        return None

    cleaned = quote.strip().strip('"').strip("'").strip("“”‘’")
    if len(cleaned) < 2:
        return None

    # 1. Exact match
    idx = source_text.find(cleaned)
    if idx != -1:
        return (idx, idx + len(cleaned))

    # 2. Case-insensitive exact match
    idx = source_text.lower().find(cleaned.lower())
    if idx != -1:
        return (idx, idx + len(cleaned))

    # 3. Whitespace-normalized match
    norm_src, src_map = _normalize_with_map(source_text)
    norm_q, _ = _normalize_with_map(cleaned)
    if norm_q and len(norm_q) >= 3:
        n_idx = norm_src.find(norm_q)
        if n_idx != -1 and n_idx < len(src_map):
            orig_start = src_map[n_idx]
            end_norm_idx = min(n_idx + len(norm_q) - 1, len(src_map) - 1)
            orig_end = src_map[end_norm_idx] + 1
            return (orig_start, orig_end)

    # 4. Punctuation-stripped phrase check for short minor quote differences
    stripped_q = re.sub(r"[^\w\s]", "", norm_q).strip()
    if len(stripped_q.split()) >= 3:
        words = stripped_q.split()
        pattern = r"\W+".join(re.escape(w) for w in words)
        m = re.search(pattern, source_text, flags=re.IGNORECASE)
        if m:
            return (m.start(), m.end())

    return None


def verify_evidence(source_text: str, quote: str, status: str) -> Dict:
    """Validate an evidence quote against the original client request.

    Returns sanitized quote, verified flag, offsets, note, and potentially downgraded status
    if a supposedly CONFIRMED requirement lacks verifiable source evidence.
    """
    if status == "MISSING":
        return {
            "evidence_quote": "",
            "evidence_verified": False,
            "evidence_start": None,
            "evidence_end": None,
            "evidence_note": "No supporting text found in original request (expected missing decision).",
            "status": "MISSING",
        }

    if not quote or not quote.strip():
        if status == "CONFIRMED":
            return {
                "evidence_quote": "",
                "evidence_verified": False,
                "evidence_start": None,
                "evidence_end": None,
                "evidence_note": "Downgraded from CONFIRMED to UNCLEAR: no supporting evidence quote was provided.",
                "status": "UNCLEAR",
            }
        return {
            "evidence_quote": "",
            "evidence_verified": False,
            "evidence_start": None,
            "evidence_end": None,
            "evidence_note": "No direct source quote attached.",
            "status": status,
        }

    span = find_evidence_span(source_text, quote)
    if span:
        start, end = span
        exact_snippet = source_text[start:end]
        return {
            "evidence_quote": exact_snippet,
            "evidence_verified": True,
            "evidence_start": start,
            "evidence_end": end,
            "evidence_note": f"Verified exact source span (chars {start}–{end}).",
            "status": status,
        }

    # Fabricated or unmatched quote detected -> reject as unverified
    downgraded = "UNCLEAR" if status == "CONFIRMED" else status
    return {
        "evidence_quote": quote.strip(),
        "evidence_verified": False,
        "evidence_start": None,
        "evidence_end": None,
        "evidence_note": (
            "Evidence verification warning: this quote could not be matched verbatim in the original "
            "request text and was flagged for human review."
            + (" Downgraded from CONFIRMED to UNCLEAR." if status == "CONFIRMED" else "")
        ),
        "status": downgraded,
    }
