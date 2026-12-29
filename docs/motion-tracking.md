# Motion tracks and smart redaction

Choose **Smart → Smart redaction** with a video selected on the main or overlay track. Pause where the target is visible, then draw a box or choose **Detect faces**. Drag inside the box to move it or drag its corners to resize it. When the canvas has focus, the arrow keys move the box and Shift plus an arrow resizes it.

**Start tracking** analyzes both sides of the selected frame. **Fixed mask** holds a box in place for the whole clip. Add more areas separately. To fix drift, pause on the affected frame, redraw the box and start tracking again. Manual corrections limit the portion that is recomputed. Changing style, strength or margin reuses the existing path.

## Privacy and review

- Tracking runs locally. The bundled MediaPipe detector proposes face boxes and checks opt-in face tracks. Other boxes use the same OpenCV optical flow without requiring a face.
- A missing track, an unobserved interval or a detected loss covers the entire affected source frame with an opaque fill. Other layers remain independent. Use the review link to jump to the first gap. If a subject returns after an obstruction, seek to a frame where it is visible before drawing again.
- Fast motion, occlusion and similar-looking targets can produce incorrect tracks without a warning. Inspect the exported video, particularly near cuts. Use a solid fill for sensitive text.
- Only the rendered video has the masks baked in. The source view, asset library and editable project retain original media. The simplified headless FFmpeg exporter rejects protected clips. Use browser export for these projects.

## Reusing a track

A clip stores independent `motionTracks` and `redactions` arrays. A redaction refers to a track by `trackId`. Observed samples store a source timestamp in seconds, a normalized top-left rectangle and a positive confidence value. A gap marker stores only `time` and `confidence: 0`. A manual sample anchors corrections. A fixed track holds a single sample. Moving or resizing a detected face keeps `detector: "face"` for subsequent corrections, including after using a fixed mask. Drawing a fresh box starts generic region tracking. To keep face checks when choosing a new target, use **Detect faces** again. Face landmarks are discarded.

Consumers can sample the same path at clip-local time without invoking a detector or reading redaction settings.

```js
import { motionAtTime } from "../src/lib/motionTracks.js";
import { getVisualSourceTime } from "../src/lib/visualEffects.js";

const track = clip.motionTracks?.find(item => item.id === trackId);
const box = motionAtTime(track, getVisualSourceTime(clip, localTime));
if (box) {
  const center = [box.x + box.width / 2, box.y + box.height / 2];
  // Project the normalized source position through the clip's layout.
}
```

`motionAtTime` returns null outside a moving track’s observed range or inside a gap. A fixed track returns its one valid sample at any finite source time. Consumers choose how to handle that result. The redaction renderer applies its masks before cropping, transforms, depth, transitions and overlay compositing. Split clips keep source coordinates and source time. Replacing the underlying asset clears the old tracks.

## Regression checks

Run `node --test src/lib/motionTracks.test.js`. For browser verification, start tracking in the middle of a moving clip, add a fixed second box, switch styles, undo and redo, then export and reimport a project. Verify both sides of an occlusion after adding a correction. Compare exported frames with preview for trimmed and retimed clips, a cropped vertical canvas, transitions and a timeline with only a video overlay.
