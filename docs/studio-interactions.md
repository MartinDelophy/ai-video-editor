# Timeline Studio 交互规范

[English guide](#english-guide)

用户应该能从反馈看出手指或鼠标作用在哪个控件上。预览画面、播放头和时间线位置始终跟手，装饰动画不参与项目渲染、撤销历史或导出。

## 时长与手感

所有控件从 [motion.css](../src/styles/studio/motion.css) 读取下表变量。修改节奏时改变量，并同步这张表。

| 动作 | 变量                    | 时长   | 视觉处理                                        |
| ---- | ----------------------- | ------ | ----------------------------------------------- |
| 按下 | `--studio-press-time`   | 75 ms  | 表面出现内阴影，可动图标轻轻收缩。              |
| 悬停 | `--studio-hover-time`   | 150 ms | 文字、边缘、底色提亮。小图标可放大至 1.065 倍。 |
| 切换 | `--studio-switch-time`  | 230 ms | 选中底板滑向目标。内容立即切换，文字留在原位。  |
| 松开 | `--studio-release-time` | 260 ms | 只给图标、滑块和装饰层轻微回弹。                |

- 普通表面使用 `--studio-control-transition`。图标复位使用 `--studio-release`。禁止给整个按钮加位移、全局亮度滤镜或 `transition: all`，否则容易改变命中区或干扰媒体色彩。
- 主操作、次操作、图标按钮沿用 `.panel-primary`、`.panel-secondary`、`.icon-button`。有独立布局的轻操作用 `.studio-action`，可选卡片用 `.studio-card`，配合原生按钮语义。禁用控件不响应按压。选中、错误和禁用状态优先于悬停。
- 画面处理卡片在鼠标悬停或键盘聚焦时直接预览效果。加载时保留上一帧，失败时回到封面。缩略图只叠加分析进度和实验功能等必要状态。触屏可直接点按卡片。对比预览图加载期间的[旧版空白](screenshots/effect-preview-before.png)和[新版封面](screenshots/effect-preview-after.png)。
- 左侧选中的工具与顶栏「预览」共用 [GlassRipples](../src/components/GlassRipples.jsx) 和[透明玻璃样式](../src/styles/studio/glass.css)。侧栏保留选中高光，预览按钮仅在悬停、按下或键盘聚焦时显示玻璃边缘。水纹从指针落点向外扩散，悬停约 780 ms，按下约 580 ms。每个控件最多同时三道，静止后结束。水纹不拦截指针，不移动文字、图标和点击区域。
- 插件图形和颜色由提供方的 `Icon` 与 `tone` 决定。目录、详情与授权共用 `PluginBrandMark`。色彩只属于图标和底板，连接状态单独用文字表示。
- [EditorRange](../src/components/EditorRange.jsx) 保持原生键盘与触摸操作。只动画滑块的外观，数值、已填充长度和指针位置立即同步。
- [WorkspaceDividers](../src/components/WorkspaceDividers.jsx) 负责桌面分隔条。窗口宽度至少为 1280 px 时可调整左右面板，高度还需达到 480 px 才能调整时间线。整条分隔区都可以拖动和接收键盘焦点，高亮只显示在中间短柄上。
- [滚动布局](../src/styles/studio/scrolling.css) 由实际面板尺寸决定。把滚动条放进已有内边距，固定标题与必要操作，内容确实放不下时让正文滚动。长译文允许换行，最后一行和末尾按钮必须可达。

## 新增标签组

少量等宽标签使用 [StudioTabs](../src/components/StudioTabs.jsx)。传入稳定 ID、本地化文案及可选的禁用状态。标签有自然宽度且可能溢出时使用 `ScrollableStudioTabs`，并传入已翻译的 `previous` 和 `next`。选择保持在业务组件中。

```jsx
<StudioTabs
  label={t("media")}
  value={mediaTab}
  onChange={setMediaTab}
  tabs={[
    ["upload", t("uploadTab")],
    ["library", t("libraryTab")],
    ["mine", t("mineTab")],
  ]}
/>
```

## 验收

1. 在 1552 × 880、1440 × 812、1280 × 720 桌面和 412 × 915 触屏窗口测试中文和至少一种长译文。缩短面板，滚到底，检查标题、滚动条、末行和固定按钮。
2. 指针贴着按钮边缘反复进出，按住后移出再松手。检查无闪烁、无位移、无残留，禁用项保持安静。快速切换标签时只保留最后一项。
3. 用 Tab 进入标签组，方向键切换，Home 和 End 到达首尾。跳过禁用项，选中标签不被滚动箭头挡住。在桌面端用方向键调节分隔条，拖动时按 Esc 取消，双击恢复默认。
4. 开启减少动态效果后重新测试。状态仍即时可辨，关闭位移、回弹和水纹。强制颜色模式保留选中下划线与独立的键盘焦点。触屏不依赖悬停。
5. 运行 `npm run check`，其中包含布局、预览、标签、多语言和时间线的回归测试。在浏览器验证实际视觉结果，附上变更前后截图或短录屏。

## English guide

Use the timing tokens in [motion.css](../src/styles/studio/motion.css). Press feedback takes 75 ms, hover 150 ms, selection changes 230 ms and release 260 ms. Animate the surface or glyph. Keep the hit target, labels, playhead, media and slider values stable under the pointer.

- Use `.panel-primary`, `.panel-secondary` and `.icon-button` for standard controls. Apply `.studio-action` or `.studio-card` to custom buttons. Preserve disabled, destructive and selected states. Avoid global filters and transitions on every property.
- Use `StudioTabs` as shown above for equal widths. The optional third tuple entry disables a tab. Use `ScrollableStudioTabs` with localized `previous` and `next` labels for overflow. Keep one tab stop, visible keyboard focus, arrow navigation and Home/End support.
- Preview image processing effects on hover or keyboard focus. Keep the last frame visible while loading and fall back to the cover on error. Reserve overlays for progress and experimental features. On touchscreens, a tap opens the tool. Compare the [blank card](screenshots/effect-preview-before.png) with the [retained cover](screenshots/effect-preview-after.png) during a slow request.
- The active rail tool and Preview share clear glass highlights. Ripples start at the pointer, reuse up to three layers and settle when idle. Read plugin marks from the manifest, and keep connection status separate from provider colors.
- Use [EditorRange](../src/components/EditorRange.jsx) for sliders. Keep the value and track fill in sync with the pointer.
- [WorkspaceDividers](../src/components/WorkspaceDividers.jsx) handles desktop resizing. Side dividers appear at widths of 1280 px and above. The timeline divider also requires at least 480 px of height. The whole divider accepts dragging and keyboard focus. Highlight only the center grip.
- Fit scrollbars into the panel inset and keep the last control reachable.
- Check desktop and touch layouts at the sizes above. Exercise fast clicks, pointer edges, long translations, keyboard navigation, reduced motion and forced colors. On desktop, press Escape during a drag to cancel it and double-click a divider to reset it. Run `npm run check` and include screenshots or a recording with the change.
