# Smart framing · 智能构图

Select a main-track photo or video and open **Smart → Smart framing**. Start with a preset, choose the target ratio, then click **Analyze and preview**. **Apply** changes the project canvas ratio and saves a path on the selected clip. **Cancel** discards the draft. The original media stays intact.

选中主画面的图片或视频，打开 **智能 → 智能构图**，选择预设和目标画幅，点击 **分析并预览**。点击 **应用** 后，整个工程使用新画幅，只有当前片段会保存这条运镜路径。点击 **取消** 可放弃本次预览。不会改写原片。

| Preset | Behavior | 使用建议 |
| --- | --- | --- |
| Speech · 口播 | Gently push in around timeline markers and subtitle cues with emphasis words. With no cues the push spans the clip. | 在重点句放时间线标记。也会参考字幕中的关键词、感叹号和百分比，不分析声音。 |
| Dance · 舞蹈 | Follow the torso. Pull back before a wide gesture and fill the gaps with a blurred copy of the source. | 舞蹈转竖屏时优先保留头、手和脚。有大幅度道具动作时，增加留白或勾选「保留完整画面」。 |
| Interview · 访谈 | A longer smoothing window dampens small movements. | 减少说话时因轻微晃动引起的镜头移动。 |
| Sports · 运动 | Respond sooner and leave space in front of the moving subject. | 跟随快速移动的人物，并沿运动方向预留空间。 |

Pose analysis samples short clips ten times per second. Longer clips use at most 1,201 poses across the entire selection. For fast movement in takes over five minutes, split the action into shorter clips to improve temporal detail.

人物姿态分析在短片中每秒取样 10 次，长片最多均匀取样 1,201 次。超过 5 分钟的快速动作建议分段分析，能保留更细的动作变化。

## Review and adjust

- **Reframe** changes the crop. **Camera** adds follow, push, pull, pan or emphasis. **Keep in frame** protects the detected bounds. Use **Keep full frame** for a static fit without analysis.
- Switch between **Original** and **Framed**. Click a warning to visit the corresponding time. Amber ranges indicate potential clipping, a subject near an edge, missing detections or sparse sampling. They are review hints, not guarantees.
- Use the arrows to step between camera keyframes. Drag the playhead and adjust scale, X or Y to create or change a key. The diamond adds or removes a key. Reset restores the computed path. To check a precise caption cue after changing markers, reanalyze or recalculate the path from the current track.
- Choose an existing tracking area to frame that region. Smart redaction can copy a continuous person track from a framed video for review. This covers the **person**, not just the face. The area is an independent snapshot. Changes to framing never move an applied privacy mask.
- Slow motion, camera changes, dark scenes, people crossing and props extending beyond the body can defeat automatic tracking. Check the export before sharing. A frame cannot recover content outside the source.

## 检查与微调

- 「改画幅」调整裁切，「智能运镜」可以跟随、推近、拉远、平移或在重点处推近，「人物保护」按识别范围留出空间。勾选「保留完整画面」无需分析。
- 在「原始画面」和「构图结果」之间切换。关键帧条下方的提示可点击跳转。橙色标记表示靠近边缘、可能有裁切、跟踪中断或采样较稀疏的时段。
- 用左右箭头逐个检查关键帧。拖动播放头并调节缩放、X、Y 即可添加或更新关键帧，菱形按钮用于添加或删除。重置会恢复自动路径。
- 选择已有的打码区域即可沿该区域运镜。反过来，连续且未跨切镜的人物轨迹可以在「智能跟踪打码」里复用，先预览再应用。此时遮挡范围是整个人。两处各自保存一份轨迹，改构图不会移动原有的打码。
- 暗光、快速动作、人物交错、遮挡和身体以外的道具都可能造成误判，原片以外的画面也无法补回。分享前请检查导出视频。

## Implementation

The browser loads [Pose Landmarker Lite v1](../public/assets/effects/models/smart-frame/MODEL_CARD.md) on demand. A dedicated worker estimates visible joints and sends back only source-relative bounds and focus information. Object mode retains the existing YOLOS and optical-flow path. Adjusting the crop reuses the selected analysis. Detection samples span the complete trimmed interval with a cap on sample count for long material.

The path stores source timestamps. Preview and offline export use the same camera interpolation and layout. Wide poses use a virtual viewport with a blurred background to avoid stretching. Cuts split the smoothing window. Local project files retain the derived track and editable keyframes. Older crop and full-frame records remain readable.

During redaction scrubbing, the slider follows the requested time independently from video decoding. A bounded local cache can supply low-resolution frames with their decoded timestamps. The same redaction rules are applied before display. Without WebCodecs, native seeks are coalesced and the last complete canvas stays visible until fresh pixels arrive. Preview buffers are discarded on close and never enter project archives or exports.
