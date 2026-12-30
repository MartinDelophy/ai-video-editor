# Optional editor analytics

The hosted editor offers opt-in usage measurement. No Google Analytics requests are made by default. Nothing needs to be configured to develop, build, self-host, embed or export. This feature is separate from the Anna edition, the local host and third-party generation providers.

## Deployment

The official production build reads the public `VITE_GA4_MEASUREMENT_ID` at build time. It also checks for a top-level window on exactly `https://video-editor.ai-creator.top`. Keep the variable unset on previews and forks. To switch GA4 off, remove that one production variable and rebuild. Do not put secrets in a Vite client variable.

Use a dedicated GA4 stream. Keep Enhanced Measurement, advertising, Google signals, and user-provided data collection disabled. Use only the editor’s built-in Google tag. Do not inject another GA4 script through the hosting provider or a tag manager. Register the parameters below as event-scoped dimensions to use them in reports. Mark `video_export_success` as a key event.

The production host also injects Simple Analytics separately from the app bundle. Its page views and automated link events can occur independently of the GA4 toggle. Verify the deployed HTML when auditing the two services. A website link click cannot establish a completed render. Update the [hosted privacy notice](../public/privacy/index.html) if either service changes.

## Choice and data boundaries

The prompt appears on the empty editor after language selection. Settings → Google Analytics is available during edits. The Google tag loads only after an affirmative choice, including a previously saved one. Global Privacy Control, Do Not Track and unavailable storage disable GA4 measurement. No GA4 events are replayed for the period before consent.

The editor stores the choice in `timeline-studio-analytics-v1`. After an observed successful export it stores a Shanghai calendar day or return marker in `timeline-studio-first-export-day-v1`. The tag uses host-only cookies prefixed with `ts4` and a configured 90-day expiry. Withdrawal disables tracking and clears these cookies and the day marker. It does not delete previously collected events.

A single explicit page view uses a constant title and URL. Referrals are limited to known public origins. The tag can still see ordinary connection and device metadata. The event boundary accepts only the names and enumerated values below. Never forward project data, URLs, filenames, error messages, prompts, provider credentials, or media to analytics. See the [privacy notice](https://video-editor.ai-creator.top/privacy/#analytics).

## Product questions

| Question | Events and interpretation |
| --- | --- |
| Can a visitor get started? | `editor_ready` follows opt-in. Count unique browsers reaching `media_imported`, `preview_started` and `video_export_success` in order. Preview is optional. Also consider imports of saved projects and generated media. |
| Is the problem discovery or adoption? | Compare `tool_opened`, `panel_opened` and `smart_tool_opened` by `feature`. These measure explicit selections, not default tabs, exposures or completed work. For templates, compare `template_selected`, `template_blocked` and `template_applied` for the same ID. |
| Did an AI tool produce a usable result? | Compare `ai_task_started`, `ai_task_completed`, `ai_task_failed`, `ai_task_cancelled` and `ai_task_blocked` by feature. In instrumented flows, `ai_result_applied` means the result was committed to the timeline or asset library. This includes immediate application. Only interpret it as a user decision for tools with an explicit acceptance step. |
| What went into finished videos? | `export_feature_used` reports each present category once per successful full export. These are composition flags, not pixel inspection or proof of causation. A single export can contain several categories. Custom ranges are excluded. Voiceover means synthesized or cloned speech. Sound effects, uploads on the audio track, separated stems and music have their own flags. Muted and zero-volume clips are excluded from these audio flags. |
| Where are users losing work? | Consecutive autosave failures count once until a successful save. Look at `project_restore_failed`, `autosave_failed`, `project_import_failed` and `project_save_failed` by issue group. Compare export failures and cancellations by engine, selected resolution and elapsed band. |
| Does usage persist? | Cohort by `first_video_export`, allow seven full follow-up days, then count cohort members with `repeat_export_7d`. Comparing totals from two events within the same date window mixes cohorts. |

## Event reference

| Events | Trigger |
| --- | --- |
| `editor_ready`, `preview_started` | Once on an opted-in editor page and once when playback first starts. No playback ticks or seeks. |
| `guide_shown`, `guide_completed`, `guide_dismissed`, `language_changed`, `canvas_ratio_changed` | The first visual guide and explicit changes to language or aspect ratio. |
| `media_import_started`, `media_imported`, `media_import_failed`, `media_import_partial` | Once per file batch. The first loaded image, video metadata or decoded audio counts as imported. A partly successful batch also gets a partial flag. Entirely unsupported selections can fail before decoding starts. |
| `media_compatibility_started`, `media_compatibility_ready`, `media_compatibility_failed`, `media_thumbnails_failed` | Fallback media preparation and timeline frame extraction. A missing filmstrip alone does not mean import failed. |
| `timeline_action` | Selected discrete edits such as a split, undo, redo, marker, overlay, sticker, subtitle import or filter change. No pointer trajectories or keystrokes. |
| `project_import_started`, `project_imported`, `project_saved`, `project_restored` | A file import started, an imported project was applied, an archive download began, or a local snapshot was restored. Automatic saves are excluded from downloads. |
| `export_panel_opened`, `video_export_blocked`, `video_export_start` | Opening the dialog, a missing visual or pending analysis, and a job passing initial guards. Busy or pre-cancelled calls are excluded. Agent and batch exports can bypass the panel. |
| `video_export_success`, `video_export_failed`, `video_export_cancelled` | A video passed container checks and a download was initiated, or the job failed or was cancelled before delivery. One terminal event per attempt. No proof of disk persistence. |
| `first_video_export`, `repeat_export_7d` | First observed delivery since opt-in or local reset. First repeat on calendar days 1–7 after that first delivery, Asia/Shanghai. Same-day repeats are excluded. |
| `audio_export_start`, `audio_export_success`, `audio_export_failed`, `audio_export_cancelled` | Audio-only attempts, counted separately from video. |
| `clip_batch_started`, `clip_batch_completed` | A selected-clip batch started or completed. Its individual video deliveries remain separate. |
| `provider_selected`, `provider_key_click` | Clicks on a provider card or its external key link, where available. No link URLs or credentials. |
| `provider_connect_started`, `provider_connected`, `provider_connect_failed`, `provider_connect_cancelled` | Explicit provider connection attempts and terminal results. |
| `generation_started`, `generation_completed`, `generation_failed`, `generation_cancelled` | External generation attempts and results. Completion requires saving outputs into the editor and does not establish a purchase. |
| `agent_action_completed`, `agent_action_failed` | Selected WebMCP commands only. No polling, command input or results. Idempotent replays marked as already started or applied are excluded. Accepting a start command is separate from job completion. |

## Report dimensions

- `feature` identifies the selected tool, sub-panel, template, timeline action, AI task, command or exported composition category. Always pair it with event name. `provider` is a known integration ID.
- `media_kind` distinguishes image, video, audio and mixed file batches. `ui_language` is the editor locale. `runtime_support` indicates whether the browser exposes the WebGPU API. It does not test an adapter or identify the GPU.
- `elapsed_band` groups processing time into under 1 s, 1–5 s, 5–15 s, 15–60 s, 1–3 min and 3 min or longer. `issue_group` is a best-effort local classification. Neither exact durations nor raw exceptions are sent.
- `export_size`, `export_format`, `export_engine`, `export_scope`, `export_entry` and `canvas_ratio` describe the preset, actual file type, pipeline, full or custom range, editor or agent origin and aspect ratio.

Use **Total users** filtered to `video_export_success` to estimate distinct consenting browsers. Event counts include repeated deliveries. Do not treat them as unique people. Ad blockers, consent, local storage expiry and tabs closed mid-task affect the results. There is no historical backfill. Use closed, ordered funnels and same-cohort follow-up when comparing steps. There is no identity link to a provider account.

The [event vocabulary](../src/lib/editorAnalyticsEvents.js) and [tests](../src/lib/editorAnalytics.test.js) are the source of truth for allowed values.

## Verification

Run `node --test src/lib/editorAnalytics.test.js` and `npm run check`. In a clean browser, intercept collection requests before exercising a production build. Confirm no analytics traffic on dismissal or refusal, one sanitized page view on acceptance, and a single successful event after a real download. Include a synthetic query and referring path in the test. Verify both are absent on the wire, the editor remains cross-origin isolated, and opting out removes the two analytics cookies without removing unrelated cookies. Keep test requests out of production reports.
