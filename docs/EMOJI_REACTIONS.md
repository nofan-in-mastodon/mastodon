# Emoji reactions (local implementation)

Based on glitch-soc PR #2462, head b44599baaf3a62e297a7a3a6e5ffd5803f51cf23 (AGPL-3.0).
https://github.com/glitch-soc/mastodon/pull/2462

This branch is local only. Do not deploy or run migrations on production yet.

`nofan_reactions_enabled` is false by default. Administration > Server settings > Appearance enables it.
Each account has one interaction per post. A Mastodon favourite stores the interaction and an optional StatusReaction stores a selected emoji.
The timeline shows six reaction kinds by default and keeps the viewer’s own reaction visible. An ordinary like is the default heart reaction. The post detail shows all reaction kinds.

The native nofan picker retains existing category preferences, cover icons, ordering, desktop drag scrolling and lazy image loading. Both legacy and redesigned main views and Beta views are adapted.

Backend changes include synchronous undo, per-actor quota locking, origin-aware unique identity, bulk aggregation, safe viewer-specific flags and optional notifications/mail. Announcement reactions retain their original serializer.

Incoming EmojiReact and content-bearing Like reactions and corresponding Undo are supported. Outbound reactions use EmojiReact by default. For wxw.moe, delivery uses Like with emoji content, and Undo references the same activity. Both sites treat the ordinary heart and a selected emoji as one interaction per account and post. Remote support varies; ordinary Mastodon clients need not display reactions. Foreign custom emoji reuse is limited to local posts.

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


## Local UX refinement (2026-11-29)

UI patterns reviewed against wxw.moe's AGPL-3.0 reaction module:
https://github.com/wxwmoe/mastodon/tree/main/modules/status_emoji_reactions

Both POST and PUT `/api/v1/statuses/:status_id/react/:id` set the one interaction atomically. A heart selects the existing Mastodon favourite representation. The original favourites endpoint is idempotent when an interaction exists, and unfavourite removes the current interaction. A failed replacement keeps the previous selection.

Reaction chips keep their existing order while counts update. Initial and newly arriving types use descending counts; the viewer's own response remains visible beyond the feed limit. Details show all types. Collapsed feed overflow expands with image rendering preserved.

Click the emoji to add/remove your reaction. Hover anywhere over a reaction chip with a mouse, or activate its count by touch or keyboard, to open paginated accounts. Account lookup enforces original post visibility, read scope, and account exclusion rules. Escape/outside click dismisses the panel. No account list is fetched before the panel opens.

The picker adds an eight-item quick tray. Successful selections, including local custom images, are remembered through the existing per-account web settings; malformed preferences fall back to defaults. Existing custom category covers, selection/order, drag scrolling and lazy loading remain unchanged. Both Unicode and custom reactions use existing emoji rendering rather than injected scripts. No CSP change or dependency/migration is required for this refinement.

Local-only endpoints: main http://localhost:3217, beta http://localhost:3218. Production deployment is not part of this work. Real external instance interoperability and production-scale fan-out remain separate acceptance items.

### Appearance preferences

See the [wxw.moe reaction module](https://github.com/wxwmoe/mastodon/tree/main/modules/status_emoji_reactions) for the reference design. In tray mode, clicking Like opens the existing picker, which includes a distinct Like action. Hiding the reaction bar restores the direct Like button. Automatic merging groups matched sources in timelines and shows separate sources in the detail view. Matching uses the shortcode, file size and media type of an enabled local emoji. This is a metadata heuristic, not a file hash. Merged counts add responses across sources, and the accounts endpoint shows each account once. Undo addresses the original selection.
