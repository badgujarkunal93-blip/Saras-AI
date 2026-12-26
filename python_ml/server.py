"""Optional standalone FastAPI microservice for the Python ML video trimmer & quiz parser."""

from __future__ import annotations

import os
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel

from python_ml.dataset.seed_dataset import get_dataset_stats
from python_ml.video_ml_parser import parse_video_with_ml

app = FastAPI(title="Saras AI Python ML Video Parser", version="1.0.0")


class ParseRequest(BaseModel):
    url: str = "demo"
    trimStart: int | None = None
    trimEnd: int | None = None
    targetSegments: int | None = None
    title: str | None = None
    transcriptItems: list[dict[str, Any]] | None = None
    saveToDataset: bool = True


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "tokens_used": 0, "dataset": get_dataset_stats()}


@app.get("/dataset")
def dataset() -> dict[str, Any]:
    return get_dataset_stats()


@app.post("/parse")
def parse_video(body: ParseRequest) -> dict[str, Any]:
    return parse_video_with_ml(
        url=body.url,
        trim_start=body.trimStart,
        trim_end=body.trimEnd,
        target_segments=body.targetSegments,
        custom_title=body.title,
        provided_transcript=body.transcriptItems,
        save_to_dataset=body.saveToDataset,
    )


if __name__ == "__main__":
    try:
        import uvicorn  # type: ignore

        uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("ML_PORT", "8001")))
    except ImportError:
        print(
            "uvicorn is not installed. You do not need to run this server manually — "
            "Next.js invokes python_ml/video_ml_parser.py directly, or use CLI:\n"
            "  python3 python_ml/video_ml_parser.py --url 'https://youtu.be/aircAruvnKk?t=30' --end 240"
        )
