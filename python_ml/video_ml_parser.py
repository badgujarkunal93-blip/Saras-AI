"""Local Python ML/NLP Video Parser, Link Trimmer & Quiz Generator (0 external LLM tokens).

Uses NumPy TF-IDF + cosine-similarity topic boundary detection to trim any video link
into coherent chapters and generate grounded checkpoint MCQs, flashcards, and dataset rows.
"""

from __future__ import annotations

import argparse
import html
import json
import math
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

# Allow running both as `python3 python_ml/video_ml_parser.py` and `python3 -m python_ml.video_ml_parser`
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from python_ml.dataset.seed_dataset import get_dataset_stats, load_dataset_df, record_parsed_sample

STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "also", "am", "an", "and",
    "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
    "between", "both", "but", "by", "can", "could", "did", "do", "does", "doing", "down",
    "during", "each", "few", "for", "from", "further", "had", "has", "have", "having",
    "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if",
    "in", "into", "is", "it", "its", "itself", "just", "let", "like", "me", "more",
    "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only",
    "or", "other", "our", "ours", "out", "over", "own", "really", "right", "same", "see",
    "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
    "them", "themselves", "then", "there", "these", "they", "thing", "things", "this",
    "those", "through", "to", "too", "under", "until", "up", "very", "want", "was", "we",
    "well", "were", "what", "when", "where", "which", "while", "who", "whom", "why",
    "will", "with", "would", "you", "your", "yours", "yourself", "going", "actually",
    "basically", "know", "kind", "mean", "look", "make", "take", "get", "got", "one",
    "two", "first", "next", "video", "lesson", "chapter", "part", "today", "welcome",
}


def parse_time_token(raw: str | int | float | None) -> int | None:
    """Parse YouTube `t=` or `mm:ss` tokens (e.g. '90', '1m30s', '2:15') into integer seconds."""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return max(0, int(round(raw)))
    txt = str(raw).strip().lower()
    if not txt:
        return None
    if txt.isdigit():
        return int(txt)
    if ":" in txt:
        parts = txt.split(":")
        try:
            nums = [int(float(p)) for p in parts]
            if len(nums) == 2:
                return max(0, nums[0] * 60 + nums[1])
            if len(nums) == 3:
                return max(0, nums[0] * 3600 + nums[1] * 60 + nums[2])
        except ValueError:
            return None
    match = re.fullmatch(r"(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?", txt)
    if match and any(match.groups()):
        h = int(match.group(1) or 0)
        m = int(match.group(2) or 0)
        s = int(match.group(3) or 0)
        return max(0, h * 3600 + m * 60 + s)
    return None


def extract_video_info(url_or_id: str) -> dict[str, Any]:
    """Identify source type (youtube | direct | demo), video_id, and embedded trim params."""
    raw = (url_or_id or "").strip()
    if not raw or raw.lower() in {"demo", "saturn", "saturn-demo"}:
        return {
            "source_type": "demo",
            "video_id": "saturn-demo",
            "canonical_url": "demo://saturn-demo",
            "url_start": 0,
            "url_end": None,
        }

    if re.fullmatch(r"[a-zA-Z0-9_-]{11}", raw):
        return {
            "source_type": "youtube",
            "video_id": raw,
            "canonical_url": f"https://www.youtube.com/watch?v={raw}",
            "url_start": None,
            "url_end": None,
        }

    normalized = raw if re.match(r"^https?://", raw, re.I) else f"https://{raw}"
    parsed = urllib.parse.urlparse(normalized)
    host = re.sub(r"^(www\.|m\.|music\.)", "", parsed.netloc.lower())
    path_parts = [p for p in parsed.path.split("/") if p]
    qs = urllib.parse.parse_qs(parsed.query)

    url_start = parse_time_token((qs.get("start") or qs.get("t") or [None])[0])
    url_end = parse_time_token((qs.get("end") or [None])[0])

    # Direct media URL check
    if re.search(r"\.(mp4|webm|ogg|mov)(\?.*)?$", parsed.path, re.I):
        if parsed.fragment and url_start is None:
            frag_match = re.search(r"t=(\d+)(?:,(\d+))?", parsed.fragment)
            if frag_match:
                url_start = int(frag_match.group(1))
                if frag_match.group(2):
                    url_end = int(frag_match.group(2))
        slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", Path(parsed.path).stem)[:40] or "direct-video"
        return {
            "source_type": "direct",
            "video_id": f"direct-{slug}",
            "canonical_url": normalized,
            "url_start": url_start,
            "url_end": url_end,
        }

    yt_id: str | None = None
    if host == "youtu.be" and path_parts:
        yt_id = path_parts[0]
    elif host == "youtube.com":
        if path_parts and path_parts[0] == "watch":
            yt_id = (qs.get("v") or [None])[0]
        elif len(path_parts) >= 2 and path_parts[0] in {"shorts", "embed", "live", "v"}:
            yt_id = path_parts[1]

    if yt_id and re.fullmatch(r"[a-zA-Z0-9_-]{11}", yt_id):
        return {
            "source_type": "youtube",
            "video_id": yt_id,
            "canonical_url": f"https://www.youtube.com/watch?v={yt_id}",
            "url_start": url_start,
            "url_end": url_end,
        }

    # Generic fallback (treat as playable URL or topic demo)
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", raw.lower()).strip("-")[:36] or "custom-lesson"
    return {
        "source_type": "demo",
        "video_id": slug,
        "canonical_url": raw,
        "url_start": url_start,
        "url_end": url_end,
    }


def fetch_youtube_oembed(video_id: str) -> dict[str, str]:
    """Fetch title, channel, and thumbnail via YouTube's public oEmbed API."""
    default_meta = {
        "title": f"Interactive Lesson ({video_id})",
        "channel": "YouTube Creator",
        "thumbnail_url": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg",
    }
    try:
        oembed_url = (
            "https://www.youtube.com/oembed?url="
            + urllib.parse.quote(f"https://www.youtube.com/watch?v={video_id}", safe="")
            + "&format=json"
        )
        req = urllib.request.Request(
            oembed_url,
            headers={"User-Agent": "Mozilla/5.0 (compatible; SarasAI-ML/1.0)"},
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return {
                "title": str(data.get("title") or default_meta["title"]),
                "channel": str(data.get("author_name") or default_meta["channel"]),
                "thumbnail_url": str(data.get("thumbnail_url") or default_meta["thumbnail_url"]),
            }
    except Exception:
        return default_meta


def fetch_youtube_captions(video_id: str) -> list[dict[str, Any]]:
    """Lightweight YouTube caption scraper (Innertube + watch HTML, English preferred)."""
    # 1. Try YouTube Innertube player endpoint (same strategy as youtube-transcript)
    try:
        player_req = urllib.request.Request(
            "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
            data=json.dumps(
                {
                    "context": {
                        "client": {
                            "clientName": "ANDROID",
                            "clientVersion": "20.10.38",
                            "hl": "en",
                        }
                    },
                    "videoId": video_id,
                }
            ).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "User-Agent": "com.google.android.youtube/20.10.38 (Linux; U; Android 14)",
            },
        )
        with urllib.request.urlopen(player_req, timeout=6) as resp:
            pdata = json.loads(resp.read().decode("utf-8", errors="ignore"))
        tracks = (
            pdata.get("captions", {})
            .get("playerCaptionsTracklistRenderer", {})
            .get("captionTracks", [])
        )
        if isinstance(tracks, list) and tracks:
            en_track = next(
                (t for t in tracks if str(t.get("languageCode", "")).startswith("en") and not t.get("kind")),
                None,
            ) or next(
                (t for t in tracks if str(t.get("languageCode", "")).startswith("en")),
                tracks[0],
            )
            base_url = en_track.get("baseUrl")
            if base_url:
                cap_req = urllib.request.Request(
                    base_url,
                    headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
                )
                with urllib.request.urlopen(cap_req, timeout=6) as cap_resp:
                    xml_text = cap_resp.read().decode("utf-8", errors="ignore")
                root = ET.fromstring(xml_text)
                items: list[dict[str, Any]] = []
                for elem in root.findall(".//text") or root.findall(".//p"):
                    text = html.unescape("".join(elem.itertext())).replace("\n", " ").strip()
                    if not text:
                        continue
                    if "start" in elem.attrib:
                        start = float(elem.attrib.get("start", "0") or 0)
                        dur = float(elem.attrib.get("dur", "3") or 3)
                    else:
                        start = float(elem.attrib.get("t", "0") or 0) / 1000.0
                        dur = float(elem.attrib.get("d", "3000") or 3000) / 1000.0
                    items.append({"text": text, "offset": round(start, 2), "duration": round(dur, 2)})
                if items:
                    return items
    except Exception:
        pass

    # 2. Fallback to watch page HTML captionTracks
    try:
        watch_url = f"https://www.youtube.com/watch?v={video_id}&hl=en"
        req = urllib.request.Request(
            watch_url,
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            },
        )
        with urllib.request.urlopen(req, timeout=6) as resp:
            page_html = resp.read().decode("utf-8", errors="ignore")

        match = re.search(r'"captionTracks":(\[.*?\])', page_html)
        if not match:
            return []
        tracks = json.loads(match.group(1))
        if not isinstance(tracks, list) or not tracks:
            return []

        en_track = next(
            (t for t in tracks if str(t.get("languageCode", "")).startswith("en") and not t.get("kind")),
            None,
        ) or next(
            (t for t in tracks if str(t.get("languageCode", "")).startswith("en")),
            tracks[0],
        )
        base_url = en_track.get("baseUrl")
        if not base_url:
            return []

        cap_req = urllib.request.Request(
            base_url,
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
        )
        with urllib.request.urlopen(cap_req, timeout=6) as cap_resp:
            xml_text = cap_resp.read().decode("utf-8", errors="ignore")

        root = ET.fromstring(xml_text)
        items = []
        for elem in root.findall(".//text"):
            text = html.unescape("".join(elem.itertext())).replace("\n", " ").strip()
            if not text:
                continue
            start = float(elem.attrib.get("start", "0") or 0)
            dur = float(elem.attrib.get("dur", "3") or 3)
            items.append({"text": text, "offset": round(start, 2), "duration": round(dur, 2)})
        return items
    except Exception:
        return []


def build_demo_or_fallback_transcript(title: str, video_id: str, duration: int = 240) -> list[dict[str, Any]]:
    """Construct domain-grounded transcript items when captions are unavailable or demo mode is active."""
    if video_id == "saturn-demo":
        return [
            {
                "text": "Saturn is the sixth planet from the Sun and a massive gas giant composed primarily of hydrogen and helium.",
                "offset": 0.0,
                "duration": 15.0,
            },
            {
                "text": "Gravitational pull around Saturn captures surrounding ice and dust particles into stable orbital bands.",
                "offset": 15.0,
                "duration": 15.0,
            },
            {
                "text": "Saturn's famous rings are made mostly of water ice ranging from microscopic grains to house-sized boulders.",
                "offset": 30.0,
                "duration": 15.0,
            },
            {
                "text": "Each particle inside the rings follows its own independent Keplerian orbit determined by its distance from Saturn.",
                "offset": 45.0,
                "duration": 15.0,
            },
        ]

    df = load_dataset_df()
    # Match closest seed/dataset record by title or video_id via token overlap
    title_tokens = set(re.findall(r"[a-z0-9]{3,}", title.lower()))
    best_row: dict[str, Any] | None = None
    best_score = -1
    for _, row in df.iterrows():
        if str(row.get("video_id", "")) == video_id:
            best_row = row.to_dict()
            best_score = 999
            break
        row_tokens = set(re.findall(r"[a-z0-9]{3,}", str(row.get("title", "")).lower()))
        kws_val = row.get("keywords")
        if isinstance(kws_val, list):
            row_tokens |= {str(k).lower() for k in kws_val}
        overlap = len(title_tokens & row_tokens)
        if overlap > best_score:
            best_score = overlap
            best_row = row.to_dict()

    clean_title = re.split(r"[-|–]", title)[0].replace("?", "").strip() or "Core Concepts"
    best_concepts = best_row.get("concepts") if best_row else None
    concepts = list(best_concepts) if best_row and best_score > 0 and isinstance(best_concepts, list) else [
        f"{clean_title} Fundamentals",
        f"{clean_title} Architecture",
        f"{clean_title} Practical Workflow",
        f"{clean_title} Review",
    ]
    step = max(30, duration // max(1, len(concepts[:6])))
    items: list[dict[str, Any]] = []
    for idx, concept in enumerate(concepts[:6]):
        offset = float(idx * step)
        if best_row and idx == 0 and best_row.get("sample_answer") and best_score > 0:
            sentence = (
                f"In this section on {clean_title}, we focus on {concept}. "
                f"{best_row['sample_answer']}"
            )
        else:
            sentence = (
                f"This chapter examines {concept} within {clean_title}, breaking down core mechanisms, "
                f"practical constraints, and testable design rules."
            )
        items.append({"text": sentence, "offset": offset, "duration": float(step)})
    return items


def tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z][a-z0-9_-]{2,}", text.lower())
    return [t for t in tokens if t not in STOPWORDS]


def compute_tfidf_matrix(docs: list[list[str]]) -> tuple[np.ndarray, list[str]]:
    """Pure NumPy TF-IDF matrix (L2-normalized rows) for fast zero-token local ML segmentation."""
    vocab_map: dict[str, int] = {}
    for doc in docs:
        for tok in doc:
            if tok not in vocab_map:
                vocab_map[tok] = len(vocab_map)
    if not vocab_map or not docs:
        return np.zeros((len(docs), 1), dtype=float), []

    vocab = [w for w, _ in sorted(vocab_map.items(), key=lambda x: x[1])]
    n_docs = len(docs)
    n_terms = len(vocab)
    tf = np.zeros((n_docs, n_terms), dtype=float)
    df_counts = np.zeros(n_terms, dtype=float)

    for i, doc in enumerate(docs):
        if not doc:
            continue
        seen = set()
        for tok in doc:
            j = vocab_map[tok]
            tf[i, j] += 1.0
            seen.add(j)
        tf[i] /= float(len(doc))
        for j in seen:
            df_counts[j] += 1.0

    idf = np.log((1.0 + n_docs) / (1.0 + df_counts)) + 1.0
    mat = tf * idf
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms, vocab


def ml_segment_boundaries(
    items: list[dict[str, Any]],
    trim_start: int,
    trim_end: int,
    target_segments: int,
) -> list[tuple[int, int]]:
    """Use TF-IDF cosine-similarity valleys across sliding windows to detect topic cuts."""
    span = max(1, trim_end - trim_start)
    target_segments = max(1, min(target_segments, span))
    if target_segments == 1 or len(items) < 4:
        step = span // target_segments
        bounds = []
        for i in range(target_segments):
            s = trim_start + i * step
            e = trim_end if i == target_segments - 1 else trim_start + (i + 1) * step
            if e > s:
                bounds.append((s, e))
        return bounds or [(trim_start, trim_end)]

    # Build sliding windows of 2-3 transcript items
    window_size = max(1, min(3, len(items) // max(2, target_segments)))
    docs = []
    offsets = []
    for i in range(len(items)):
        chunk = items[i : min(len(items), i + window_size)]
        docs.append(tokenize(" ".join(c["text"] for c in chunk)))
        offsets.append(int(round(items[i]["offset"])))

    mat, _ = compute_tfidf_matrix(docs)
    # Adjacent cosine similarity drops indicate topic shift (higher novelty = better boundary)
    novelty = np.zeros(len(items), dtype=float)
    for i in range(1, len(items)):
        sim = float(np.dot(mat[i - 1], mat[i]))
        sentence_bonus = 0.25 if re.search(r"[.!?]$", items[i - 1]["text"].strip()) else 0.0
        novelty[i] = (1.0 - sim) + sentence_bonus

    cuts = [trim_start]
    ideal_step = span / float(target_segments)
    for seg_i in range(1, target_segments):
        ideal = trim_start + seg_i * ideal_step
        radius = max(10.0, ideal_step * 0.35)
        best_pos = int(round(ideal))
        best_score = -1e9
        for idx, off in enumerate(offsets):
            if off <= cuts[-1] + 5 or off >= trim_end - 5:
                continue
            dist = abs(off - ideal)
            if dist <= radius:
                score = float(novelty[idx]) - (dist / radius) * 0.35
                if score > best_score:
                    best_score = score
                    best_pos = off
        if best_pos <= cuts[-1]:
            best_pos = min(trim_end - (target_segments - seg_i), cuts[-1] + max(1, int(ideal_step)))
        if trim_start < best_pos < trim_end:
            cuts.append(best_pos)
    cuts.append(trim_end)

    # Deduplicate and verify contiguous non-empty ranges
    clean_cuts = sorted(set(cuts))
    if len(clean_cuts) < 2:
        return [(trim_start, trim_end)]
    return [(clean_cuts[i], clean_cuts[i + 1]) for i in range(len(clean_cuts) - 1) if clean_cuts[i + 1] > clean_cuts[i]]


def infer_domain(text: str, dataset_df: pd.DataFrame) -> str:
    """Classify video topic domain via dataset keyword cosine overlap."""
    tokens = set(tokenize(text))
    if not tokens:
        return "Computer Science"
    domain_scores: dict[str, float] = {}
    for _, row in dataset_df.iterrows():
        domain = str(row.get("domain") or "General")
        kws_val = row.get("keywords")
        kws = {str(k).lower() for k in kws_val} if isinstance(kws_val, list) else set()
        kws |= set(tokenize(str(row.get("title") or "")))
        overlap = len(tokens & kws)
        domain_scores[domain] = max(domain_scores.get(domain, 0.0), float(overlap))
    best_domain, best_val = max(domain_scores.items(), key=lambda kv: kv[1])
    return best_domain if best_val > 0 else "Computer Science"


def extract_top_keywords_and_sentences(
    seg_text: str,
    full_vocab_idf: dict[str, float] | None = None,
    top_k_words: int = 5,
) -> tuple[list[str], list[str]]:
    """Rank keywords and extractive sentences using TF-IDF weighting."""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", seg_text) if len(s.strip()) > 20]
    if not sentences:
        sentences = [s.strip() for s in re.split(r"\s{2,}|\n+", seg_text) if len(s.strip()) > 15]
    if not sentences and seg_text.strip():
        sentences = [seg_text.strip()]

    toks = tokenize(seg_text)
    counts: dict[str, int] = {}
    for t in toks:
        counts[t] = counts.get(t, 0) + 1
    scored_words = sorted(
        counts.items(),
        key=lambda kv: kv[1] * (full_vocab_idf.get(kv[0], 1.5) if full_vocab_idf else 1.0),
        reverse=True,
    )
    keywords = [w for w, _ in scored_words[:top_k_words]]

    sent_scores: list[tuple[float, str]] = []
    for idx, sent in enumerate(sentences):
        stoks = tokenize(sent)
        if not stoks:
            continue
        tfidf_sum = sum(counts.get(t, 1) * (full_vocab_idf.get(t, 1.2) if full_vocab_idf else 1.0) for t in set(stoks))
        pos_bonus = 1.25 if idx == 0 else 1.0
        len_penalty = 1.0 if 7 <= len(sent.split()) <= 32 else 0.78
        sent_scores.append((tfidf_sum * pos_bonus * len_penalty / math.sqrt(max(1, len(stoks))), sent))

    sent_scores.sort(key=lambda x: x[0], reverse=True)
    top_sentences = [s for _, s in sent_scores[:3]]
    return keywords, top_sentences


def clean_clip(text: str, limit: int = 165) -> str:
    txt = re.sub(r"\s+", " ", text).strip()
    if len(txt) <= limit:
        return txt
    cut = txt[:limit].rsplit(" ", 1)[0].rstrip(",;:")
    return cut + "..."


def build_distractors(
    correct_answer: str,
    domain: str,
    other_facts: list[str],
    dataset_df: pd.DataFrame,
    keyword_focus: str,
) -> list[str]:
    """Assemble 3 plausible, non-overlapping distractors from domain corpus & cross-segment facts."""
    candidates: list[str] = []
    norm_correct = correct_answer.lower().strip()

    for fact in other_facts:
        f = fact.strip()
        if f and f.lower() != norm_correct and len(f) >= 18:
            candidates.append(clean_clip(f, 155))

    if not dataset_df.empty and "distractors" in dataset_df.columns:
        domain_rows = dataset_df[dataset_df["domain"] == domain] if "domain" in dataset_df.columns else dataset_df
        for _, row in pd.concat([domain_rows, dataset_df]).iterrows():
            dist_val = row.get("distractors")
            if isinstance(dist_val, list):
                for d in dist_val:
                    ds = str(d).strip()
                    if ds and ds.lower() != norm_correct and ds not in candidates:
                        candidates.append(ds)

    generic_fallbacks = [
        f"It eliminates {keyword_focus or 'core processing'} completely and disables system validation.",
        f"It treats {keyword_focus or 'this mechanism'} as an unrelated static constant ignored at runtime.",
        f"It reverses the expected workflow so outputs precede input parsing without verification.",
    ]
    for gf in generic_fallbacks:
        if gf.lower() != norm_correct and gf not in candidates:
            candidates.append(gf)

    unique: list[str] = []
    seen = {norm_correct}
    for c in candidates:
        low = c.lower().strip()
        if low not in seen:
            seen.add(low)
            unique.append(c)
        if len(unique) == 3:
            break
    return unique


def parse_video_with_ml(
    url: str,
    trim_start: int | None = None,
    trim_end: int | None = None,
    target_segments: int | None = None,
    custom_title: str | None = None,
    provided_transcript: list[dict[str, Any]] | None = None,
    save_to_dataset: bool = True,
) -> dict[str, Any]:
    """Parse, trim, segment, and generate quizzes & flashcards using local Python ML (0 LLM tokens)."""
    info = extract_video_info(url)
    source_type = info["source_type"]
    video_id = info["video_id"]

    # 1. Metadata
    if source_type == "demo" and video_id == "saturn-demo":
        meta = {
            "title": custom_title or "Saturn & its rings — Interactive Demo Lesson",
            "channel": "Saras Interactive Lab",
            "thumbnail_url": "",
        }
    elif source_type == "youtube":
        meta = fetch_youtube_oembed(video_id)
        if custom_title:
            meta["title"] = custom_title
    else:
        meta = {
            "title": custom_title or f"Video Lesson ({video_id})",
            "channel": "Custom Video Source",
            "thumbnail_url": "",
        }

    # 2. Captions / Transcript extraction
    transcript_mode = "provided"
    items: list[dict[str, Any]] = []
    if provided_transcript:
        for t in provided_transcript:
            txt = str(t.get("text", "")).strip()
            if txt:
                items.append(
                    {
                        "text": txt,
                        "offset": float(t.get("offset", 0) or 0),
                        "duration": float(t.get("duration", 5) or 5),
                    }
                )
    if not items and source_type == "youtube":
        fetched = fetch_youtube_captions(video_id)
        if fetched:
            items = fetched
            transcript_mode = "youtube_captions"

    if not items:
        fallback_dur = 60 if video_id == "saturn-demo" else max(180, (trim_end or 360))
        items = build_demo_or_fallback_transcript(meta["title"], video_id, fallback_dur)
        transcript_mode = "demo_script" if source_type == "demo" else "metadata_ml_synthesis"

    # Compute raw total duration
    last = items[-1]
    raw_duration = max(16, int(math.ceil(last["offset"] + max(4.0, last["duration"]))))

    # 3. Resolve Trim Bounds (explicit args > URL ?t= / &start=&end= > full duration)
    eff_start = trim_start if trim_start is not None else (info["url_start"] or 0)
    eff_start = max(0, min(int(eff_start), max(0, raw_duration - 10)))

    default_end = info["url_end"] if info["url_end"] is not None else raw_duration
    eff_end = trim_end if trim_end is not None else default_end
    eff_end = max(eff_start + 10, min(int(eff_end), raw_duration)) if raw_duration >= 10 else raw_duration

    trimmed_items = [
        it for it in items if (it["offset"] + it["duration"]) >= eff_start and it["offset"] <= eff_end
    ]
    if not trimmed_items:
        trimmed_items = items

    # 4. ML Segmentation inside [eff_start, eff_end]
    trimmed_span = max(10, eff_end - eff_start)
    if target_segments is None:
        target_segments = 1 if trimmed_span < 75 else (2 if trimmed_span < 200 else (3 if trimmed_span < 600 else 4))

    boundaries = ml_segment_boundaries(trimmed_items, eff_start, eff_end, target_segments)

    # Global IDF table across all transcript items
    all_docs = [tokenize(it["text"]) for it in trimmed_items]
    _, vocab = compute_tfidf_matrix(all_docs)
    df_counts: dict[str, int] = {}
    for d in all_docs:
        for t in set(d):
            df_counts[t] = df_counts.get(t, 0) + 1
    n_docs = max(1, len(all_docs))
    global_idf = {w: math.log((1.0 + n_docs) / (1.0 + df_counts.get(w, 0))) + 1.0 for w in vocab}

    dataset_df = load_dataset_df()
    full_trimmed_text = " ".join(it["text"] for it in trimmed_items)
    domain = infer_domain(f"{meta['title']} {full_trimmed_text}", dataset_df)

    # 5. Build segments, summaries, quizzes, and flashcards
    segments_out: list[dict[str, Any]] = []
    segment_lead_facts: list[str] = []
    segment_keywords_all: list[list[str]] = []

    for s_start, s_end in boundaries:
        seg_items = [it for it in trimmed_items if it["offset"] >= s_start - 2 and it["offset"] < s_end]
        if not seg_items:
            seg_items = trimmed_items
        seg_text = " ".join(it["text"] for it in seg_items)
        kws, top_sents = extract_top_keywords_and_sentences(seg_text, global_idf)
        segment_keywords_all.append(kws)
        segment_lead_facts.append(top_sents[0] if top_sents else seg_text[:160])

    flashcards_out: list[dict[str, Any]] = []
    all_keywords: list[str] = []

    for idx, (s_start, s_end) in enumerate(boundaries):
        kws = segment_keywords_all[idx]
        all_keywords.extend(kws)
        seg_items = [it for it in trimmed_items if it["offset"] >= s_start - 2 and it["offset"] < s_end]
        if not seg_items:
            seg_items = trimmed_items
        seg_text = " ".join(it["text"] for it in seg_items)
        _, top_sents = extract_top_keywords_and_sentences(seg_text, global_idf)

        focus_kw = kws[0].replace("_", " ").title() if kws else f"Part {idx + 1}"
        secondary_kw = kws[1].replace("_", " ").title() if len(kws) > 1 else domain
        seg_title = f"{idx + 1}. {focus_kw} & {secondary_kw}" if kws else f"{idx + 1}. {meta['title'][:42]}"
        summary = " ".join(top_sents[:2]) if top_sents else f"Covers {focus_kw} in {meta['title']}."

        other_facts = [f for j, f in enumerate(segment_lead_facts) if j != idx]
        fact_primary = top_sents[0] if top_sents else summary
        fact_secondary = (
            top_sents[1]
            if len(top_sents) > 1
            else f"{focus_kw} interacts directly with {secondary_kw} in this part of {meta['title']}."
        )

        # Question 1 (concept / explanation)
        q1_text = f"According to this trimmed chapter ({s_start}s–{s_end}s), what is true about {focus_kw}?"
        q1_correct = clean_clip(fact_primary, 180)
        if not q1_correct.endswith((".", "!", "?", "...")):
            q1_correct += "."
        q1_distractors = build_distractors(q1_correct, domain, other_facts, dataset_df, focus_kw)
        q1_options = [q1_correct, *q1_distractors]

        # Question 2 (keyword recall / synthesis)
        q2_text = f"Which key concept pairs directly with {focus_kw} in Segment {idx + 1}?"
        q2_correct = f"{secondary_kw}: {clean_clip(fact_secondary, 150)}"
        q2_distractors = build_distractors(q2_correct, domain, other_facts, dataset_df, secondary_kw)
        q2_options = [q2_correct, *q2_distractors]

        # Rotate correct position deterministically so A isn't always first
        rot1 = idx % len(q1_options)
        q1_options = q1_options[rot1:] + q1_options[:rot1]
        rot2 = (idx + 2) % len(q2_options)
        q2_options = q2_options[rot2:] + q2_options[:rot2]

        segments_out.append(
            {
                "order_index": idx,
                "title": seg_title,
                "summary": summary,
                "start_seconds": int(s_start),
                "end_seconds": int(s_end),
                "keywords": kws,
                "quiz_questions": [
                    {
                        "question": q1_text,
                        "options": q1_options,
                        "correct_answer": q1_correct,
                        "explanation": f"Extracted via TF-IDF salience from {s_start}s–{s_end}s: {q1_correct}",
                    },
                    {
                        "question": q2_text,
                        "options": q2_options,
                        "correct_answer": q2_correct,
                        "explanation": f"Derived from segment keywords ({', '.join(kws[:3]) or domain}).",
                    },
                ],
            }
        )

        flashcards_out.append(
            {
                "front": f"Explain {focus_kw} in {meta['title'].split('|')[0].strip()}",
                "back": summary,
                "source_segment": seg_title,
                "source_timestamp": f"{s_start // 60}:{s_start % 60:02d}",
            }
        )

    unique_keywords = list(dict.fromkeys(all_keywords))[:12]
    dataset_stats = get_dataset_stats(dataset_df)
    if save_to_dataset:
        dataset_stats = record_parsed_sample(
            {
                "video_id": video_id,
                "title": meta["title"],
                "domain": domain,
                "trim_start": eff_start,
                "trim_end": eff_end,
                "keywords": unique_keywords,
                "concepts": [s["title"] for s in segments_out],
                "sample_question": segments_out[0]["quiz_questions"][0]["question"],
                "sample_answer": segments_out[0]["quiz_questions"][0]["correct_answer"],
                "distractors": [
                    o
                    for o in segments_out[0]["quiz_questions"][0]["options"]
                    if o != segments_out[0]["quiz_questions"][0]["correct_answer"]
                ],
                "source": "python_ml_parser",
            }
        )

    est_llm_tokens_saved = max(450, len(full_trimmed_text.split()) * 2 + len(segments_out) * 280)

    return {
        "video_id": video_id,
        "source_type": source_type,
        "canonical_url": info["canonical_url"],
        "title": meta["title"],
        "channel": meta["channel"],
        "thumbnail_url": meta["thumbnail_url"],
        "domain": domain,
        "raw_duration_seconds": raw_duration,
        "trim_start": eff_start,
        "trim_end": eff_end,
        "trimmed_duration_seconds": eff_end - eff_start,
        "transcript_mode": transcript_mode,
        "transcript_items": trimmed_items[:250],
        "segments": segments_out,
        "flashcards": flashcards_out,
        "keywords": unique_keywords,
        "ml_metrics": {
            "engine": "Python 3 + NumPy TF-IDF Cosine Topic Trimmer + Pandas Corpus",
            "tokens_used": 0,
            "estimated_tokens_saved": est_llm_tokens_saved,
            "segment_count": len(segments_out),
            "quiz_count": sum(len(s["quiz_questions"]) for s in segments_out),
            "dataset": dataset_stats,
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Saras AI zero-token Python ML video link trimmer & quiz parser."
    )
    parser.add_argument("--url", help="YouTube link, direct video URL, or 'demo'")
    parser.add_argument("--start", type=int, default=None, help="Trim start in seconds")
    parser.add_argument("--end", type=int, default=None, help="Trim end in seconds")
    parser.add_argument("--segments", type=int, default=None, help="Target chapter count")
    parser.add_argument("--title", default=None, help="Optional title override")
    parser.add_argument("--no-save", action="store_true", help="Do not append to JSONL dataset")
    parser.add_argument("--stdin", action="store_true", help="Read JSON payload from stdin")
    parser.add_argument("--dataset-stats", action="store_true", help="Print dataset stats and exit")
    args = parser.parse_args()

    if args.dataset_stats:
        print(json.dumps(get_dataset_stats(), indent=2))
        return

    if args.stdin:
        payload = json.loads(sys.stdin.read() or "{}")
        result = parse_video_with_ml(
            url=str(payload.get("url") or "demo"),
            trim_start=payload.get("trimStart"),
            trim_end=payload.get("trimEnd"),
            target_segments=payload.get("targetSegments"),
            custom_title=payload.get("title"),
            provided_transcript=payload.get("transcriptItems"),
            save_to_dataset=bool(payload.get("saveToDataset", True)),
        )
        print(json.dumps(result, ensure_ascii=False))
        return

    if not args.url:
        parser.error("Provide --url, --stdin, or --dataset-stats")

    result = parse_video_with_ml(
        url=args.url,
        trim_start=args.start,
        trim_end=args.end,
        target_segments=args.segments,
        custom_title=args.title,
        save_to_dataset=not args.no_save,
    )
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
