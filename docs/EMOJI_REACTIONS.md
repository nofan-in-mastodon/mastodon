# Emoji reactions (local implementation)

Based on glitch-soc PR #2462, head b44599baaf3a62e297a7a3a6e5ffd5803f51cf23 (AGPL-3.0).
https://github.com/glitch-soc/mastodon/pull/2462

This branch is local only. Do not deploy or run migrations on production yet.

`nofan_reactions_enabled` is false by default. Administration > Server settings > Appearance enables it.
`MAX_REACTIONS` defaults to 1 distinct emoji per account/post; favorites are separate.
User appearance preferences control visible reaction kinds (0 hides, default 6, maximum 30).

The native nofan picker retains existing category preferences, cover icons, ordering, desktop drag scrolling and lazy image loading. Both legacy and redesigned main views and Beta views are adapted.

Backend changes include synchronous undo, per-actor quota locking, origin-aware unique identity, bulk aggregation, safe viewer-specific flags and optional notifications/mail. Announcement reactions retain their original serializer.

Incoming EmojiReact and content-bearing Like reactions and corresponding Undo are supported. Outbound EmojiReact follows the PR implementation. Remote support varies; ordinary Mastodon clients need not display reactions. Foreign custom emoji reuse is limited to local posts.

Updates reuse DistributionWorker with update=true and skip_notifications=true; no post-edit or mention notifications are generated. This performs follower fan-out, so large-account/high-reaction traffic needs workload measurement before release. Counts on remote posts reflect locally known reactions, not a guaranteed global total.

Future rollout must update both Web services and all shared Sidekiq consumers before enabling the flag. Apply the single new additive migration only once. Disabling the flag retains stored reactions; do not roll back to binaries unaware of StatusReaction notifications/jobs while these exist. No CSP changes are required.

Local validation on 2026-11-29:
- Main: 3,922 selected frontend regression tests; 182 reaction/notification/backend tests plus 119 status/cache/account-delete/poll regressions.
- Beta: 3,944 selected frontend regression tests; 182 reaction/notification/backend tests plus 120 status/cache/account-delete/poll regressions.
- TypeScript, production builds, Ruby lint, native TypeScript ESLint and reaction SCSS lint passed. Existing JSX exclusions remain excluded from ESLint and were exercised through builds/browser tests.
- Chromium main legacy/redesign and Beta: Unicode/custom reactions, undo, real local streaming, cross-version shared data, reaction notifications, category dragging, Escape, desktop/mobile viewports; no page errors or added CSP violations.
- Administrator switch disables both API entrypoints and re-enables them. Preview uses the existing NOFAN_SHARED_DATA safeguards and separate per-version cache databases.
- No public deployment or Git push. External federation has fixture tests, not a real remote-instance acceptance test. Physical mobile devices and load tests remain future work.

Preview launch/stop scripts, test credentials location and screenshots are documented in:
E:/codex-projects/operations/nofan-emoji-reactions-20261129/README.md
