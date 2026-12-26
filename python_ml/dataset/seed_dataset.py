"""Seed and manage the Saras AI local ML video-quiz dataset (JSONL + Pandas analytics)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

DATASET_DIR = Path(__file__).resolve().parent
DATASET_FILE = DATASET_DIR / "video_quiz_dataset.jsonl"

SEED_RECORDS: list[dict[str, Any]] = [
    {
        "video_id": "aircAruvnKk",
        "title": "But what is a neural network? | Deep learning, chapter 1",
        "domain": "Machine Learning",
        "keywords": ["neuron", "activation", "weights", "bias", "sigmoid", "relu", "matrix", "hidden layer"],
        "concepts": [
            "Artificial Neuron",
            "Numerical Activation",
            "Weighted Sum",
            "Bias Threshold",
            "Non-linear Activation Function",
            "Matrix-Vector Multiplication",
        ],
        "sample_question": "Why is non-linearity such as Sigmoid or ReLU required between neural network layers?",
        "sample_answer": "Without non-linearity, multiple stacked layers collapse mathematically into a single linear transformation.",
        "distractors": [
            "To double the physical clock voltage of the GPU",
            "To guarantee every output weight stays strictly negative",
            "To replace matrix multiplication with sorting algorithms",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "IHZwWFHWa-w",
        "title": "Gradient descent, how neural networks learn",
        "domain": "Machine Learning",
        "keywords": ["gradient", "cost function", "loss", "learning rate", "local minimum", "optimization"],
        "concepts": [
            "Cost Function",
            "Gradient Vector",
            "Steepest Ascent",
            "Negative Gradient Step",
            "Learning Rate",
            "Local Minimum",
        ],
        "sample_question": "In what direction does the negative gradient of a cost function point?",
        "sample_answer": "It points toward the steepest decrease in loss so weight updates reduce network error.",
        "distractors": [
            "It points toward the highest possible cost plateau",
            "It resets all neuron biases back to zero on every epoch",
            "It freezes the input layer activations permanently",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "wjZofJX0v4M",
        "title": "Attention in transformers, step-by-step",
        "domain": "Machine Learning",
        "keywords": ["attention", "query", "key", "value", "softmax", "token", "embedding", "transformer"],
        "concepts": [
            "Self-Attention",
            "Query Key Value Matrices",
            "Dot Product Similarity",
            "Softmax Normalization",
            "Context Vector",
            "Token Embedding",
        ],
        "sample_question": "What do Query and Key dot products compute inside a self-attention head?",
        "sample_answer": "They score how strongly each token should attend to every other token in the context window.",
        "distractors": [
            "They compress RGB images into 8-bit grayscale arrays",
            "They delete positional embeddings before tokenization",
            "They convert transformer weights into SQL tables",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "_uQrJ0TkZlc",
        "title": "Python for Beginners — Full Course",
        "domain": "Computer Science",
        "keywords": ["python", "variable", "list", "tuple", "dictionary", "function", "def", "loop", "indentation"],
        "concepts": [
            "Dynamic Typing",
            "Mutable Lists",
            "Immutable Tuples",
            "Hash-Table Dictionaries",
            "Function Definitions",
            "Scope Indentation",
        ],
        "sample_question": "What is the key difference between a Python list and a tuple?",
        "sample_answer": "Lists are mutable sequences that can be modified in place, whereas tuples are immutable after creation.",
        "distractors": [
            "Tuples can only hold integers while lists only hold strings",
            "Lists automatically encrypt items on disk after execution",
            "Tuples cannot be iterated inside a for loop",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "rGezsHbz60Y",
        "title": "React Server Components Explained",
        "domain": "Web Development",
        "keywords": ["react", "server component", "hydration", "use client", "suspense", "streaming", "bundle"],
        "concepts": [
            "React Server Components",
            "Client Boundary",
            "Zero-Bundle Rendering",
            "Suspense Streaming",
            "Server Actions",
            "Selective Hydration",
        ],
        "sample_question": "How do React Server Components reduce client JavaScript bundle size?",
        "sample_answer": "They execute exclusively on the server and stream rendered UI payloads without shipping component code to the browser.",
        "distractors": [
            "They rewrite browser CSS into WebAssembly binaries",
            "They disable HTML rendering until all client scripts download",
            "They store every database row inside window.localStorage",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "7vTwy_x5_Bw",
        "title": "Docker in 100 Seconds",
        "domain": "Systems & DevOps",
        "keywords": ["docker", "container", "image", "dockerfile", "kernel", "layer", "namespace", "isolation"],
        "concepts": [
            "Containerization",
            "Immutable Image Layers",
            "Dockerfile Build",
            "Shared Host Kernel",
            "Process Isolation",
            "Reproducible Environments",
        ],
        "sample_question": "How do Docker containers differ from traditional virtual machines?",
        "sample_answer": "Containers share the host OS kernel with lightweight process isolation instead of booting a full guest OS per instance.",
        "distractors": [
            "Containers emulate separate physical BIOS chips for every process",
            "Containers require compiling JavaScript into bare-metal C++",
            "Containers delete the host kernel before running binaries",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "QuR969uMICM",
        "title": "How Quantum Computers Break Modern Encryption",
        "domain": "Physics & Math",
        "keywords": ["qubit", "superposition", "entanglement", "shor", "prime", "rsa", "interference", "orbit"],
        "concepts": [
            "Qubit Superposition",
            "Quantum Entanglement",
            "Shor's Algorithm",
            "Modular Period Finding",
            "Quantum Interference",
            "Post-Quantum Cryptography",
        ],
        "sample_question": "Why does Shor's algorithm threaten RSA public-key encryption?",
        "sample_answer": "It uses quantum period-finding and interference to factor large semiprime numbers exponentially faster than known classical algorithms.",
        "distractors": [
            "It brute-forces every password using standard Wi-Fi packets",
            "It relies on gravitational orbits of planetary rings",
            "It replaces binary bits with relational SQL indexes",
        ],
        "source": "seed_curriculum",
    },
    {
        "video_id": "saturn-demo",
        "title": "Saturn & its rings",
        "domain": "Physics & Math",
        "keywords": ["saturn", "gravity", "orbit", "rings", "water ice", "particle", "gas giant", "solar system"],
        "concepts": [
            "Gas Giant Structure",
            "Orbital Gravity",
            "Water Ice Ring Particles",
            "Keplerian Orbits",
            "Planetary Ring Dynamics",
        ],
        "sample_question": "What makes up most of Saturn's rings?",
        "sample_answer": "Mostly water ice particles, with each particle following its own gravity-bound orbit around Saturn.",
        "distractors": [
            "Solid molten iron sheets welded around the equator",
            "Compressed liquid hydrogen clouds stationary above the poles",
            "Dense volcanic rock slabs locked without orbital velocity",
        ],
        "source": "seed_curriculum",
    },
]


def ensure_seed_dataset() -> Path:
    """Create the initial JSONL dataset file if it does not already exist."""
    DATASET_DIR.mkdir(parents=True, exist_ok=True)
    if not DATASET_FILE.exists() or DATASET_FILE.stat().st_size == 0:
        with DATASET_FILE.open("w", encoding="utf-8") as fh:
            for rec in SEED_RECORDS:
                fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return DATASET_FILE


def load_dataset_df() -> pd.DataFrame:
    """Load the JSONL dataset into a Pandas DataFrame."""
    ensure_seed_dataset()
    rows: list[dict[str, Any]] = []
    with DATASET_FILE.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    if not rows:
        return pd.DataFrame(SEED_RECORDS)
    return pd.DataFrame(rows)


def _safe_int(val: Any, default: int = 0) -> int:
    if val is None or pd.isna(val):
        return default
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


def record_parsed_sample(record: dict[str, Any]) -> dict[str, Any]:
    """Append or update a parsed video record in the local ML dataset and return dataset stats."""
    ensure_seed_dataset()
    df = load_dataset_df()
    key = (
        str(record.get("video_id", "")),
        _safe_int(record.get("trim_start"), 0),
        _safe_int(record.get("trim_end"), 0),
    )
    existing_keys = set()
    if not df.empty and {"video_id"}.issubset(df.columns):
        for _, row in df.iterrows():
            existing_keys.add(
                (
                    str(row.get("video_id", "")),
                    _safe_int(row.get("trim_start"), 0),
                    _safe_int(row.get("trim_end"), 0),
                )
            )
    if key not in existing_keys:
        with DATASET_FILE.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(record, ensure_ascii=False) + "\n")
        df = load_dataset_df()
    return get_dataset_stats(df)


def get_dataset_stats(df: pd.DataFrame | None = None) -> dict[str, Any]:
    """Compute Pandas summary statistics over the dataset."""
    if df is None:
        df = load_dataset_df()
    vocab: set[str] = set()
    domains: dict[str, int] = {}
    titles: list[str] = []
    for _, row in df.iterrows():
        domain = str(row.get("domain") or "General")
        domains[domain] = domains.get(domain, 0) + 1
        title = str(row.get("title") or "").strip()
        if title and title not in titles:
            titles.append(title)
        kws = row.get("keywords")
        if isinstance(kws, list):
            for kw in kws:
                vocab.add(str(kw).lower())
        concepts = row.get("concepts")
        if isinstance(concepts, list):
            for concept in concepts:
                vocab.add(str(concept).lower())
    return {
        "total_samples": int(len(df)),
        "domains": domains,
        "vocab_size": len(vocab),
        "sample_titles": titles[:12],
        "dataset_path": str(DATASET_FILE.relative_to(DATASET_DIR.parent.parent)),
    }


if __name__ == "__main__":
    stats = get_dataset_stats()
    print(json.dumps(stats, indent=2))
