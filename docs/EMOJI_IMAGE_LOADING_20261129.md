# Emoji image loading - 2026-11-29

The picker now shares an image scheduler across categories. Visible custom emoji
images load first, with at most 16 pending loads/decode operations per picker.
Nearby preloading uses at most four pending slots and is disabled by Save-Data.
Failures retry the same URL after 1, 2 and 4 seconds, then stop. Closing the picker
cleans up its observer, timers and queued images.

The existing category selection, representative icons, per-user category order,
desktop drag scrolling, click suppression and emoji data/worker/cache paths are
preserved. Both CommonJS and ES module builds of emoji-mart receive the optional
shared observer; callers without it keep the library's existing behavior.

Validation: TypeScript, targeted ESLint, scheduler and category-order tests,
production asset build; Chromium using the actual Picker component in StrictMode
with a 768-image/12-category fixture. Browser tests verify maximum 16 concurrent
custom image requests, selected category order and icons, drag without accidental
selection, category jump, search selection, retry and close/reopen. Test fixture
data and CSS are isolated from production; this is not an Internet speed benchmark.

Rollout updates only the main and Beta Web images, preserving old hashed assets
for open browser tabs and rollback. No database migration or preference reset.
Deployment receipt and public readback are recorded separately on the server.
