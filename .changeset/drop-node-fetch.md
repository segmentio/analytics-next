---
"@segment/analytics-next": patch
---

Remove the `node-fetch` dependency. `AnalyticsNode` now sends events with the global `fetch` (Node 18+).
