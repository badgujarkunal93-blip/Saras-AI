# Saras AI — Local Python ML Video Trimmer, Quiz Generator & Dataset

Zero-token local NLP/ML pipeline powered by **NumPy** (TF-IDF + cosine topic-shift trimming + extractive salience scoring) and **Pandas** (`python_ml/dataset/video_quiz_dataset.jsonl`).

## Automatic Integration
Next.js calls this module automatically when you use `/api/video-parser`, `/api/videos/ingest`, or the **Video Link Trimmer & ML Quiz Generator** inside the Dashboard (`/dashboard`) and Notebook Studio.

## Easy CLI Usage (0 External LLM Tokens)
```bash
# Parse & trim a YouTube link (auto-detects ?t= / &start= / &end=)
npm run ml:parse -- --url "https://www.youtube.com/watch?v=aircAruvnKk&t=30" --end 240

# Inspect dataset stats & domains
npm run ml:dataset

# Parse the built-in interactive demo lesson
python3 python_ml/video_ml_parser.py --url demo
```
