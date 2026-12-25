# Saras AI changes

## 2026-12-25 · Student workspace

- Redesigned the landing page with an original illustrated lesson demo, direct YouTube ingestion, responsive feature cards and theme preferences. The grid uses a CSS pointer highlight inspired by [React Bits Magic Bento](https://reactbits.dev/components/magic-bento).
- Added the study dashboard, source notebooks, mistake reviews, prerequisite roadmaps and JavaScript practice lab. The original campus dashboard remains at /fy.
- Added transcript search, speed selection, input validation for YouTube links, clearer camera consent, fallback notices and plain-text syllabus import.
- Moved learner identity into signed HTTP-only sessions, restricted notebook and exam mutations, and added server-side checkpoint grading. Personal flashcard records override shared templates without editing another learner's deck.
- Added isolated Playwright tests, a PostgreSQL schema generation path, local font files and strict rendering checks.

### Architecture and limits

Guest and Firebase sessions have separate namespaces. All personal APIs depend on Next middleware replacing the internal learner header. Run requests through the Next server. The shared lecture catalog and course answer keys remain available to students for study. Checkpoints support practice and do not prove watch time or exam integrity. Older campus and community APIs still require a complete authorization review.

The dashboard derives recent activity from retained lesson timestamps and revision answers in UTC. Repeated visits to a lesson overwrite the previous visit, so the heatmap can undercount activity. Notes use Markdown text. Retrieval ranks passages by term overlap and checks quoted excerpts. It does not verify every generated assertion. No embedding index, OCR or presentation ingestion is provided. Roadmaps use the existing prerequisite relationships and estimated study times. The lab runs three JavaScript exercises in QuickJS inside a disposable browser worker. No application server executes submissions.

The new workspace and landing page support light, dark and system preferences. Existing campus and lecture pages still use legacy colors. Remaining work includes full theme migration, adaptive mock exams, wider file and language support, account migration, continuous activity logging and staging validation of external providers.
