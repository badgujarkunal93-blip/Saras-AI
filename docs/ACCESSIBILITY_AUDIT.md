# Accessibility audit

P2 — Keyboard users previously had to traverse the shell before content. app/layout.tsx now links directly to a focusable main in ClientShell or components/workspace/Shell. app/globals.css adds visible focus and reduces CSS motion for opted-in users.

Local Chrome at 390 × 844 passed Tab then Enter navigation and the horizontal overflow check. Axe returned zero violations on the initial homepage. No pre-change scan was recorded. This sample cannot establish WCAG conformance. Manually check screen readers, dialog focus return, editor controls, charts, zoom and dark theme contrast across authenticated screens. CSS settings alone cannot stop script-driven animation.
