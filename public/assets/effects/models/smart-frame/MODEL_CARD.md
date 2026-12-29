# MediaPipe Pose Landmarker Lite

Google's unmodified float16 v1 bundle (5,777,746 bytes) includes a pose detector and a landmark detector. Timeline Studio loads it on demand in the Smart Framing worker. Inference runs locally. The project stores normalized subject and head bounds, tracking confidence and camera keyframes. It does not store landmark arrays.

- [Original task bundle](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task)
- [Model card](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) · [Pose Landmarker overview](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker)
- [Apache License 2.0](./LICENSE.txt)
- SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`

The model estimates 33 landmarks on a visible human body. Occlusion, fast movements, unusual poses and overlapping people can cause missed detections or changes of subject. Props outside the detected body are not identified. Review the preview and use extra margin or the full-frame option when necessary.
