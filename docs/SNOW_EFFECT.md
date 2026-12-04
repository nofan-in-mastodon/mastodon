# Site snow effect

Admin: Administration -> Server settings -> Appearance -> Snow effect.
The boolean nofan_snow_enabled uses the existing settings table; its default is
false. No database migration is required. Main and Beta share this setting when
NOFAN_SHARED_DATA=true. Save and refresh pages to apply the global switch.
The administrator controls when the seasonal feature is enabled; no months are
hard-coded.

When enabled, normal built frontend assets load the canvas animation and its CSS.
Existing CSP policies remain unchanged. There is no inline script/style injection,
external snow dependency or extra CSP allowlist. The UI switch preserves the old
snowVisible localStorage key (0 disables, 1 enables) per browser origin. Unavailable
storage is handled without breaking page functionality. Reduced-motion disables
animation; hidden pages and the off switch stop requestAnimationFrame work.
Snow uses WebGPU when available and cached Canvas 2D sprites as a fallback.
Both renderers use 24 to 440 particles based on viewport area, with a pixel ratio
cap of 2 and a fall speed of 12 to 36 CSS pixels per second. The overlay passes
pointer events through except for its switch.

Validation: per-version five request specs covering administrator control,
authorization, on/off page flags and unchanged strict CSP; TypeScript, ESLint,
Stylelint, RuboCop, Haml lint, production builds and Chromium strict-CSP tests.
Browser tests cover animation, click-through, retained preferences, media-query
changes, visibility events, mobile layout, global disable and blocked storage.

Cloudflare migration: remove the snoweffect Worker routes bound to nofan. Merely
commenting out animation while still deleting Content-Security-Policy does not
restore CSP. Do not delete unrelated routes/Workers. Verify response CSP after
removal, including plain URLs and query-string URLs. Runtime rollout evidence is
stored separately; this document does not assert that Cloudflare was changed.
