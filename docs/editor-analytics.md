# Optional editor analytics

The hosted editor offers opt-in usage measurement. No Google Analytics requests are made by default. Nothing needs to be configured to develop, build, self-host, embed or export. This feature is separate from the Anna edition, the local host and third-party generation providers.

## Deployment

The official production build reads the public `VITE_GA4_MEASUREMENT_ID` at build time. It also checks for a top-level window on exactly `https://video-editor.ai-creator.top`. Keep the variable unset on previews and forks. To switch it off, remove that one production variable and rebuild. Do not put secrets in a Vite client variable.

Use a dedicated GA4 stream. Keep Enhanced Measurement, advertising, Google signals, and user-provided data collection disabled. Avoid a second tag or a script injected by the hosting provider. Register `provider`, `export_size` and `export_format` as event-scoped custom dimensions if needed. Mark `video_export_success` as a key event.

## Choice and data boundaries

The prompt appears on the empty editor after language selection. Settings → Google Analytics is available during edits. The tag loads only after an affirmative choice, including a previously saved one. Global Privacy Control, Do Not Track and unavailable storage disable measurement. No events are replayed for the period before consent.

The editor stores the choice in `timeline-studio-analytics-v1`. After an observed successful export it stores a Shanghai calendar day or return marker in `timeline-studio-first-export-day-v1`. The tag uses host-only cookies prefixed with `ts4` and a configured 90-day expiry. Withdrawal disables tracking and clears these cookies and the day marker. It does not delete previously collected events.

A single explicit page view uses a constant title and URL. Referrals are limited to known public origins. The tag can still see ordinary connection and device metadata. The event boundary accepts only the names and enumerated values below. Never forward project data, URLs, filenames, error messages, prompts, provider credentials, or media to analytics. See the [privacy notice](https://video-editor.ai-creator.top/privacy/#analytics).

## Reading the events

| Event | Meaning |
| --- | --- |
| `media_imported` | Once per file selection or drop when at least one image loads, video metadata is available or audio decodes. |
| `project_imported`, `project_saved` | A project file was applied, or a project archive download initiated. Autosaves are excluded. |
| `video_export_start` | A video export passed the initial guards. Audio-only, busy and blocked requests are excluded. |
| `video_export_success` | The generated video passed container checks and the browser download was initiated. A fallback counts once with its actual format. No proof of disk persistence. |
| `video_export_failed`, `video_export_cancelled` | An attempt ended in a failure or cancellation before delivery. No error text is sent. |
| `first_video_export` | First observed video delivery in this browser since opt-in or local data reset. |
| `repeat_export_7d` | Once on the first repeat on calendar days 1–7 following that first delivery, Asia/Shanghai. Day zero is excluded. |
| `provider_selected`, `provider_key_click` | A provider card was clicked, or a user clicked its external key link where available. |
| `provider_connected`, `generation_completed` | An adapter connection succeeded, or a generation result was committed to the editor. Neither proves purchase. |

Video attempts can include `export_size` (720p, 1080p, 1440p, 2160p). Success can include `export_format` (mp4, mov, webm). Provider events include only an allowlisted `provider` ID.

Use **Total users** filtered to `video_export_success` to estimate distinct consenting browsers over a date range. Event count includes repeats and separate batch items. Use a closed funnel for import → export, as projects and generated media can bypass file import. For retention, select a cohort by first export date, allow seven full follow-up days, then count members with `repeat_export_7d`. Comparing two aggregate event totals in a single date window mixes cohorts. Neither measurement covers opt-outs, blockers or historical traffic.

## Verification

Run `node --test src/lib/editorAnalytics.test.js` and `npm run check`. In a clean browser, intercept collection requests before exercising a production build. Confirm no analytics traffic on dismissal or refusal, one sanitized page view on acceptance, and a single successful event after a real download. Include a synthetic query and referring path in the test. Verify both are absent on the wire, the editor remains cross-origin isolated, and opting out removes the two analytics cookies without removing unrelated cookies. Keep test requests out of production reports.
