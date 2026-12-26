# Performance report

P2 — The root client layout imported chat and tasks even on the landing path. app/ClientShell.tsx splits those modules dynamically. The server layout owns metadata and retains existing local font styles. next.config.mjs allows AVIF and WebP for optimized images.

No before or after field data is available. Compare production network waterfalls on / and /dashboard and check drawer latency. Run Lighthouse on mobile and desktop after deployment. Track 75th percentile LCP, INP and CLS against 2.5 seconds, 200 ms and 0.1 respectively. These are targets only.

Local next build passed. Next reported 88.3 kB of shared first-load JavaScript and 34.1 kB of middleware. These are build estimates, not field measurements.
