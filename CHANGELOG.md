# Changelog

## 1.0.0

- 将 bilibili-video 与 bilibili-obsidian-notes 合并为单仓库插件。
- 普通 `git clone` 即可获得全部组件，不再需要 Git Submodule。
- 新增一键安装器，复制 Skill、注册视频子代理并执行运行时检查。
- 保留上游 Sense Now 视频索引引擎与 Apache-2.0 许可。
- 保留原生 1080p 视频、真实截图、时间戳、手写批注、知识图谱和 iPad 导入。

## 1.0.1

- 许可元数据改为 MIT AND Apache-2.0，明确原创组件与上游 Sense Now 组件的许可证边界。
- README、LICENSE、NOTICE 增加组合许可与上游归属说明。

## 1.1.0

- 新增可选联网 AI 插件 `study-ai-assistant`（0.1.0）：AI 悬浮球与侧栏聊天、OpenAI 兼容视觉模型、全屏/框选页面渲染截图、原生设置弹框、两个截图按钮独立开关、系统安全存储保存 API Key 并掩码显示、回答 Markdown 与公式渲染；随 skill 内置在 `assets/study-ai-assistant/`，每个 vault 原样复制到 `.obsidian/plugins/study-ai-assistant/` 并启用。
- 生成的 vault 启用三个插件：`["video-notes","study-notes-enhanced","study-ai-assistant"]`；`verify_learning_vault.py` 与 `scripts/install.mjs` 纳入 `study-ai-assistant`（manifest 0.1.0、三文件、`isDesktopOnly=false`、主入口关键词、`community-plugins.json` 启用）校验，原有 `study-notes-enhanced` 0.4.2 校验规则保持不变。
- 根 `package.json` 版本升至 1.1.0，新增 `npm run build:ai`（`node assets/study-ai-assistant/build.mjs`）与 `npm run build`，固定开发依赖 `esbuild 0.25.5`、`html2canvas 1.4.1`（仅开发/发布构建需要）。
- `NOTICE.md` 记录 html2canvas 1.4.1（MIT，打包进新插件）与 Mobile UX（MIT，交互参考/适配）归属；CaptureAI（AGPL-3.0）与 Copilot 仅调研参考、未并入代码。
- `study-notes-enhanced` 0.4.2 继续作为离线手写与图谱插件，不联网；AI 请求、设置和会话全部隔离在 `study-ai-assistant` 中，截图仅在用户点击发送后上传。
- 已知限制：AI 插件在 iPad 阅读模式下的交互与真实 OpenAI 兼容 API 调用尚待实测，文档按“待实测”标注。

## 1.2.0

- `study-ai-assistant` 升级到 0.2.0：设置弹框改为快速设置（服务商 OpenAI / Kimi / DeepSeek → 模型 → API Key），切换厂商自动带入 Base URL 与默认模型；模型下拉标注「支持截图 / 仅文字」，DeepSeek Flash 支持截图、DeepSeek V4 Pro 仅文字且带截图发送会在发请求前被阻止并提示；Base URL、模型 ID 与允许不安全 HTTP 移入独立「高级设置」弹框，自定义接口/模型仍可用；0.1.0 旧设置自动迁移；插件不自动请求模型列表。
- `assets/study-ai-assistant/` 源码同步 0.2.0（新增 `src/providers.mjs`、`src/advanced-settings-modal.mjs`，`build.mjs` banner 版本改为读取 `manifest.json`）；`tests/study-ai-assistant.test.cjs` 同步并改为引用 `assets/study-ai-assistant/src/`。
- `scripts/install.mjs` 与 `scripts/verify_learning_vault.py` 的 AI 插件版本校验升至 0.2.0；verify 的旧文案检查先剔除 `study-ai-assistant 0.2.0` 版本引用，再判 `study-notes-enhanced` 旧版 `0.2.0` 残留。
- 根 `package.json` / `package-lock.json` 版本升至 1.2.0；README、SKILL.md、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.2.0 的快速设置、高级设置与仅文字模型保护说明；`study-notes-enhanced` 0.4.2 与离线手写规则不变，`NOTICE.md` 无新增第三方。
- 已知限制：iPad 交互与真实 API 调用仍待实测。

## 1.3.0

- `study-ai-assistant` 升级到 0.3.0：请求失败时面板内错误框改为高对比固定配色（浅色 `#fdecea`/`#7a1c1c`，暗色 `#3a1c1c`/`#ffd9d4`）、可选中并自动换行，同时弹出 8 秒 Obsidian Notice，显示同一条脱敏后的失败原因（API Key 替换为 `[已隐藏]`，请求头与请求体不写入日志）；HTTP 402 提示「账户余额不足（HTTP 402），请到服务商控制台充值后重试」；输入区（composer）移到消息列表上方（标题栏 → 输入区 → 附件预览 → 警告/错误 → 消息列表）；新增 `src/swipe.mjs`，左右面板可从内侧边缘朝外滑动收起（内侧 34px 识别区、滑动 ≥64px 且以横向为主、交互元素/纵向滚动/文字选择不触发，草稿与附件保留，也可点最小化按钮收起）。
- **发送失败根因尚未确认**：本次只让错误信息可见（高对比错误框、Notice 脱敏诊断、402 提示），不改变请求逻辑，不代表已修复 API。
- `assets/study-ai-assistant/` 源码同步 0.3.0（新增 `src/swipe.mjs`，更新 `src/chat.mjs`、`src/panel.mjs`、`src/plugin.mjs`、`styles.css`、`main.js`、`manifest.json`）；`tests/study-ai-assistant.test.cjs` 同步并新增 swipe 识别区/收起方向/意图判断与 402 提示测试，引用改回 `assets/study-ai-assistant/src/`。
- `scripts/install.mjs` 与 `scripts/verify_learning_vault.py` 的 AI 插件版本校验升至 0.3.0；verify 的旧文案检查改为按现行版本动态剔除 `study-ai-assistant` 版本引用，`study-notes-enhanced` 旧版 `0.2.0` 与旧 AI 版本引用仍判旧文案，未放宽。
- 根 `package.json` / `package-lock.json` 版本升至 1.3.0；README、SKILL.md、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.3.0 的错误诊断、402 提示、输入区位置与滑动收起说明；`study-notes-enhanced` 0.4.2 与离线手写规则不变，`NOTICE.md` 无新增第三方。
- 已知限制：iPad 交互（含滑动收起、输入区位置）与真实 API 调用仍待实测。

## 1.4.0

- `study-ai-assistant` 升级到 0.4.0——回车发送：桌面端、iPad 屏幕键盘与外接键盘下按 Enter 直接发送当前草稿（`src/chat.mjs` 新增 `shouldSendOnEnter`；输入法组合输入期间 `isComposing` / `keyCode === 229` / `key === 'Process'` 按 Enter 只确认候选、不发送；Shift+Enter 或 Alt+Enter 换行；Ctrl/Cmd+Enter 同样发送；`src/panel.mjs` 去掉移动端豁免，发送按钮 title 改为「发送（Enter 发送，Shift+Enter 换行）」）。
- `study-ai-assistant` 侧滑收起补全退出动画：达到滑动阈值松手后不再瞬间关闭，而是从当前拖动位置用约 200ms 缓动完整滑出视口后再调用 `closePanel()`（`src/swipe.mjs` 新增 `SWIPE_CLOSE_DURATION_MS = 200`、`SWIPE_CLOSE_TIMEOUT_MS = 360`、`SWIPE_CLOSE_MARGIN = 24`、`SWIPE_DEFAULT_PANEL_WIDTH = 320`、`computeCollapseShift`、`buildCollapseKeyframes`；`src/panel.mjs` 用 WAAPI `panelEl.animate(...)`、`fill: 'forwards'`、缓动 `cubic-bezier(0.22, 0.61, 0.36, 1)`，按面板实际宽度加 24px 余量计算位移、左右方向正确，360ms 超时兜底，`open()`/`close()` 取消动画，无 WAAPI 时直接关闭）；取消、反向、短距离滑动仍回原位。
- `study-ai-assistant` 截图保真：`src/capture.mjs` 新增 `CAPTURE_IMAGE_TIMEOUT_MS = 3000`、`CAPTURE_FALLBACK_LIMITATION = 'foreign-object-fallback'`、`buildCaptureOptions`（默认 `foreignObjectRendering: true`、`imageTimeout: 3000`、`useCORS: true`、`allowTaint: false`）、`buildFallbackCaptureOptions`、`isValidCaptureCanvas`、`isValidCaptureDataUrl`、`shouldFallbackToCanvasRenderer`；截图主路径优先 `foreignObject` 渲染以保留当前阅读模式渲染，不主动切换 Obsidian 阅读/编辑模式，抛错、空画布或编码失败时自动回退一次兼容 Canvas 渲染并提示「当前设备不支持高保真渲染，已回退到兼容渲染，画面可能与当前阅读界面不同」；`imageTimeout` 从 8 秒收紧到 3 秒；整张截图只在捕获阶段编码一次，`captureViewport` 返回 `dataUrl` 与 `renderer`，`src/plugin.mjs` 两处改用 `result.dataUrl`（不再自行编码），全屏与框选背景复用同一张编码，框选只对裁剪区重新编码；保持分辨率上限。
- Apple Pencil 笔杆双击（pencil double-tap）明确**未实现**：官方需要原生层 `UIPencilInteraction`，Excalidraw 实测网页中没有对应事件，Obsidian 当前也没有桥接；文档不写成已支持，本次也不修改 `study-notes-enhanced` 手写插件。
- `assets/study-ai-assistant/` 源码同步 0.4.0（更新 `src/capture.mjs`、`src/chat.mjs`、`src/panel.mjs`、`src/plugin.mjs`、`src/swipe.mjs`、`styles.css`、`main.js`、`manifest.json`）；`tests/study-ai-assistant.test.cjs` 同步并新增回车发送判定（含 IME）、滑出位移与关键帧、截图选项/回退策略/编码复用测试，引用保持 `assets/study-ai-assistant/src/`。
- `scripts/install.mjs` 与 `scripts/verify_learning_vault.py` 的 AI 插件版本校验升至 0.4.0；verify 的旧文案检查继续按现行版本动态剔除 `study-ai-assistant` 版本引用，`study-notes-enhanced` 旧版 `0.4.0` 与旧 AI 版本引用仍判旧文案，未放宽检查。
- 根 `package.json` / `package-lock.json` 版本升至 1.4.0；README、SKILL.md、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.4.0 的回车发送、滑出动画、截图保真与回退、`imageTimeout` 3 秒、整图一次编码与 Apple Pencil 笔杆双击未实现说明；`study-notes-enhanced` 0.4.2 与离线手写规则不变，`NOTICE.md` 无新增第三方。
- 已知限制：发送失败根因仍未确认（0.4.0 未改请求逻辑，只让错误可见）；真实 iPad 上的 `foreignObject` 渲染保真与截图耗时、松手后 200ms 滑出动画手感、iPad 屏幕/外接键盘 Enter 与输入法行为、各服务商真实 OpenAI 兼容 API 调用均待实测；回车发送、滑出动画与截图回退策略目前只有单元测试覆盖。

## 1.5.0

- `study-ai-assistant` 升级到 0.5.0——SnapDOM 截图单一路径：移除 html2canvas 与 `foreignObject` → Canvas 双重渲染及兼容回退，改用打包进插件的 `@zumer/snapdom` 3.11.1（`src/capture.mjs` 的 `CAPTURE_RENDERER = 'snapdom'`、`CAPTURE_LIMITS = { maxSide: 2560, maxPixels: 4500000 }`、`CAPTURE_TIMEOUT_MS = 30000`、`CAPTURE_IGNORE_SELECTOR = '[data-saia-root]'`；`buildSnapdomOptions` 返回 `clip: 'viewport'`、`excludeMode: 'remove'`、排除 `[data-saia-root]`）；`captureViewport` 对 `doc.body` 调用一次 `snapdom()` → `toCanvas()` → `toDataURL('image/png')`，整图只编码一次，不主动切换 Obsidian 阅读/编辑模式；失败只抛出脱敏错误（`sanitizeCaptureError`：截断 200 字、统一「截图失败：」前缀、data URL / URL / token / API Key 脱敏），不自动二次渲染；SnapDOM warnings 经 `mapSnapdomWarnings` 映射为静态中文并聚合计数，`describeLimitations` 生成「页面渲染截图与系统截屏可能不同：…（N 处）」，没有 warnings 时返回空串、不弹提示；`src/plugin.mjs` 仅在存在 warning 时弹 6 秒 Notice。
- `study-ai-assistant` 侧滑全程跟手与快速轻扫收起：移除 `SWIPE_MAX_SHIFT` 96px 位移上限，`clampSwipeShift(side, dx)` 只允许向外且不设上限；新增 `SWIPE_VELOCITY_WINDOW_MS = 120`、`SWIPE_FAST_VELOCITY = 0.45`、`SWIPE_VELOCITY_HORIZONTAL_RATIO = 1.5`、`appendSwipeSample`（只保留最近 120ms 采样）、`computeSwipeVelocity`（最近窗口逐区间速度中位数，返回 `{ vx, vy, spanMs, sampleCount }`）、`isFastCollapseSwipe`（朝外速度 ≥0.45 px/ms 且 `|vy| × 1.5 ≤ 朝外速度`）、`shouldCollapseSwipe`（`isCollapseSwipe || isFastCollapseSwipe`）、`isSwipeExitComplete`（向外位移 ≥ 面板宽 + 24 即已完全离屏）；达到阈值或快速轻扫松手后播放 200ms WAAPI 退出动画（360ms 超时兜底），动画结束后才调用 `closePanel()`，已完全离屏时直接收尾不往回跳；取消、反向、短距离滑动仍回原位，草稿/附件/会话保留。
- `study-notes-enhanced` 升级到 0.5.0——Apple Pencil 在画笔/擦除按钮上左右滑动切换工具：仅 `pointerType === 'pen'` 触发，右滑切擦除、左滑切画笔（`TOOL_SWIPE_THRESHOLD = 24`、`TOOL_SWIPE_RATIO = 1.4`、`TOOL_SWIPE_COOLDOWN_MS = 300`），起笔后移出按钮仍继续跟踪（`setPointerCapture` + window 捕获阶段监听），`pointercancel` 或未达阈值不切换，切换后 300ms 冷却并拦截紧随的 click 防误点；全程只改提示类名（`sn-hw-swiping` / `sn-hw-swipe-hint`）不触碰画布、不产生或擦除笔迹；手指与鼠标滑动不触发、手指点击保留原逻辑、原按钮点击保留；Apple Pencil 笔杆双击仍未实现。手写插件的阅读模式手写、JSON 兼容与离线行为不变，`tests/study-notes-enhanced.test.cjs` 保持 1154 条断言。
- 合并仓库：`study-ai-assistant` 源码统一为根目录的 `manifest.json`/`main.js`/`styles.css`/`build.mjs`/`THIRD_PARTY_NOTICES.md` 与整个 `src/`，由独立 AI 仓同步到 `assets/study-ai-assistant/`；`tests/study-ai-assistant.test.cjs` 的引用路径由 `../src/` 改为 `../assets/study-ai-assistant/src/`（104 条测试）。
- 根 `package.json` 版本升至 1.5.0，开发依赖移除 `html2canvas`（及其 4 个传递依赖 `base64-arraybuffer`、`css-line-break`、`text-segmentation`、`utrie`），新增固定 `@zumer/snapdom 3.11.1`，保留 `esbuild 0.25.5`；`package-lock.json` 经 `npm install --ignore-scripts` 更新（避免触发 install 脚本复制 Skill）；`NOTICE.md` 的 html2canvas 归属条目替换为 SnapDOM（MIT，`https://github.com/zumerlab/snapdom`，许可文件 `assets/study-ai-assistant/THIRD_PARTY_NOTICES.md`）。
- `scripts/install.mjs` 与 `scripts/verify_learning_vault.py` 的两插件版本校验均升至 0.5.0；verify 的 `OLD_DOC_PHRASES` 新增 `0.4.2`，AI 正向关键词由 `html2canvas` 改为 SnapDOM 实际产物特征（`snapdom`、`excludeMode`、`data-saia-root`、`maxSide`），旧文案检查继续按现行版本动态剔除 `study-ai-assistant` 0.5.0 版本引用。
- 根 `README.md`、`SKILL.md`（Skill 版本 1.5.0，行 1–206 保持 CRLF）、`CHANGELOG.md`、`references/obsidian-format.md`、`references/agent-prompts.md` 同步两插件 0.5.0 的 SnapDOM 单一路径、全程跟手/快速轻扫收起、Apple Pencil 按钮滑动切工具与版本规则；`study-notes-enhanced` 手写 JSON 兼容与离线规则不变。
- 已知限制：发送失败根因仍未确认（0.4.0 与 0.5.0 均未改请求逻辑，只让错误可见）；真实 iPad 上的 SnapDOM 截图渲染保真、滚动行为与主线程耗时，侧滑全程跟手与快速轻扫收起手感，Apple Pencil 画笔/擦除按钮滑动切工具手感/300ms 冷却/手指不误触发，各服务商真实 OpenAI 兼容 API 调用均待真机实测；Apple Pencil 笔杆双击未实现；SnapDOM 选项与警告映射、滑动速度判定/离屏收尾目前只有单元测试覆盖。

## 1.5.1

- `study-ai-assistant` 升级到 0.5.1——截图改用显式页面坐标裁剪矩形：`src/capture.mjs` 的 `buildSnapdomOptions` 返回 `clip: toClipRect(...)`（`{ x, y, width, height }`，由当前视口 left/top/width/height 换算，兼容 x/y 与 left/top；替代 `clip: 'viewport'`）、`fast: true`、`excludeMode: 'remove'`、排除 `[data-saia-root]`，`maxSide: 2560` / `maxPixels: 4500000`、`CAPTURE_TIMEOUT_MS = 30000` 不变；`captureViewport` 仍只调用一次 `snapdom(doc.body, options)`，不重新渲染、不重新克隆。
- `study-ai-assistant` 0.5.1 空白图检测与一次重试：新增 `hasVisibleCaptureContent(doc)`（扫描文本、IMG/VIDEO/CANVAS/SVG，跳过 SCRIPT/STYLE/NOSCRIPT/TEMPLATE/HEAD/META/LINK/TITLE/BASE 与隐藏节点、`data-saia-root`）、`isLikelyBlankCanvas(canvas)`（24×24 网格采样、基线首点、通道容差 8，`getImageData` 抛错或不可用时返回 false，空白页面与无法读取像素不误判）、`waitForBlankRetryFrames(win)`（两个 `requestAnimationFrame`，无 rAF 时 32ms 延时，500ms 超时）；首次 `toCanvas()` 结果可疑时等待两帧后在同一个 SnapDOM 结果上再 `toCanvas()` 一次，第二次正常则采用并在 limitations 前插入 `{ type: 'raster-blank-retry', detail: '首次栅格化为空，已重试', count: 1 }`；连续两次空白抛出 `BLANK_CAPTURE_MESSAGE`「截图失败：截图引擎返回空白图像，请重试」，且不编码、不作为附件；PNG 只对最终采用的画布编码一次（`canvasToPngDataUrl`），全屏附件与框选背景复用该结果，框选仅裁剪区重新编码。
- `study-ai-assistant` 0.5.1 未知 warning code 安全显示：`mapSnapdomWarnings` 对不在 `WARNING_DETAILS` 的 code 先经 `WARNING_CODE_RE = /^[A-Za-z0-9_-]{1,40}$/` 与 `redactText` 校验，合规显示为「部分页面效果未能完全还原（<code>）」，不合规按 `render-warning` 用 `DEFAULT_WARNING_DETAIL` 默认文本；不输出 URL、detail 或 token；`describeLimitations` 无 warnings 时仍返回空串。
- `study-notes-enhanced` 升级到 0.5.1——Apple Pencil 画笔/擦除按钮滑动方向无关：`resolveToolSwipe(dx, dy)` 对任意方向的有效横向滑动（横向 ≥24px 且横向/纵向比 ≥1.4，`TOOL_SWIPE_THRESHOLD = 24`、`TOOL_SWIPE_RATIO = 1.4`）均返回 `'toggle'`，在当前画笔/擦除之间反复切换；保留仅 `pointerType === 'pen'`、从 `✎ 画笔` / `⌫ 擦除` 按钮起笔、`setPointerCapture` + window 捕获阶段监听（移出按钮仍跟踪）、`TOOL_SWIPE_COOLDOWN_MS = 300` 冷却并拦截紧随的 click、`pointercancel` 或未达阈值不切换、全程只改提示类名（`sn-hw-swiping` / `sn-hw-swipe-hint`）不触碰画布、不产生笔迹、手指与鼠标滑动不触发且点击保留、原按钮点击保留；Apple Pencil 笔杆双击仍未实现。手写 JSON 格式、阅读模式手写与离线行为不变；`tests/study-notes-enhanced.test.cjs` 为 1165 条断言（0.5.0 为 1154 条，新增方向无关切换断言）。
- 合并仓库：独立 AI 仓的 `manifest.json`/`main.js`/`styles.css`/`build.mjs`/`THIRD_PARTY_NOTICES.md` 与整个 `src/` 同步到 `assets/study-ai-assistant/`；`assets/study-notes-enhanced/` 的 `main.js` 与 `manifest.json` 同步 0.5.1；`tests/study-ai-assistant.test.cjs` 同步 0.5.1（113 项测试，引用 `assets/study-ai-assistant/src/`）。依赖保持 `@zumer/snapdom 3.11.1` 与 `esbuild 0.25.5`，无 html2canvas。
- 根 `package.json` 版本升至 1.5.1，`scripts/install.mjs` 与 `scripts/verify_learning_vault.py` 两插件版本校验升至 0.5.1；verify 的 `OLD_DOC_PHRASES` 新增 `0.5.0`，AI 现行版本动态剔除按 0.5.1 执行（`study-ai-assistant` 后 16 字符内出现 `0.5.1` 才视为现行引用），其他检查未放宽。
- 根 `README.md`、`SKILL.md`（Skill 版本 1.5.1）、`CHANGELOG.md`、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.5.1 的显式页面坐标 clip、`fast: true`、空白图检测与两帧后同一结果一次重试、两次空白报错且不作为附件、只编码最终画布、未知 warning code 安全显示与 Apple Pencil 按钮任意方向滑动切工具；`NOTICE.md` 无新增第三方。
- 已知限制：发送失败根因仍未确认（0.4.0、0.5.0 与 0.5.1 均未改请求逻辑，只让错误可见）；真实 iPad 上的 SnapDOM 渲染保真、空白重试效果、滚动行为与主线程截图耗时，按钮任意方向滑动切工具手感/300ms 冷却/手指不误触发，侧滑全程跟手与快速轻扫收起手感，各服务商真实 OpenAI 兼容 API 调用均待真机实测；Apple Pencil 笔杆双击未实现。

## 1.6.0

- `study-ai-assistant` 升级到 0.6.0——截图捕获目标与可见交集裁剪：`src/capture.mjs` 新增 `CAPTURE_TARGET_SELECTORS = ['.app-container', '.workspace']` 与 `selectCaptureTarget(doc)`（优先 `.app-container`，其次 `.workspace`，都不存在时回退 `doc.body`），新增 `computeCaptureClip({ target, viewRect, win } = {})`（取目标 `getBoundingClientRect()` 加 `win.scrollX/scrollY` 换算为页面坐标，再与当前可视视口 `viewRect` 求实际可见交集 `left/top = max(...)`、`right/bottom = min(...)`，目标无有效矩形、宽高为 0 或交集为空时回退视口矩形）；`captureViewport` 改用 `selectCaptureTarget(doc) || doc.body` 作为捕获目标、`computeCaptureClip` 得到 `clip` 传给 `buildSnapdomOptions`，对捕获目标只调用一次 `snapdom(target, options)` → `toCanvas()`；`clip: { x, y, width, height }`（`toClipRect` 兼容 x/y 与 left/top）、`fast: true`、`excludeMode: 'remove'`、排除 `[data-saia-root]`、`maxSide: 2560` / `maxPixels: 4500000`、`CAPTURE_TIMEOUT_MS = 30000` 不变；0.5.1 的空白图检测（`hasVisibleCaptureContent`、`isLikelyBlankCanvas` 24×24 网格容差 8）、`waitForBlankRetryFrames`（两帧 rAF / 32ms / 500ms 超时）后同一结果再 `toCanvas()` 一次、两次空白抛 `BLANK_CAPTURE_MESSAGE` 且不作为附件、`raster-blank-retry` limitation、只编码最终画布、`mapSnapdomWarnings` 未知 code 安全显示全部保留。
- `study-ai-assistant` 0.6.0 新增「导入图片」：新增 `src/import.mjs`（`IMPORT_MAX_BYTES = 32 * 1024 * 1024`、`IMPORT_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp']`、`IMPORT_ACCEPT`、`IMPORT_LABEL = '导入图片'`、`IMPORT_KIND = 'import'`、`IMPORT_ERROR_PREFIX = '导入失败：'`、`validateImportFile`、`computeImportedSize`、`buildImportedAttachment`、`importImageFile`：`FileReader.readAsDataURL` → `Image` 解码 → 超过 `maxSide: 2560` / `maxPixels: 4500000` 按 `min(1, maxSide/max(w,h), sqrt(maxPixels/(w*h)))` 向下取整等比缩小 → canvas 重编码，PNG 无损、JPEG/WebP 质量 0.92，产出 `{ dataUrl, width, height, kind: 'import', label: '导入图片' }`）；`src/panel.mjs` 工具行新增 `importBtn`（`.saia-tool-btn.saia-btn-import`）与隐藏 `<input type="file">`（`.saia-file-input`，`styles.css` 中 `display: none`），工具行 `toolsEl.hidden = false` 常显、导入按钮不受两个截图开关影响、发送中禁用；`src/plugin.mjs` 新增 `importImageFromFile(file)`（`_importSeq` 防竞态、发送中/截图中拒绝并弹 Notice、成功后设为 `pendingAttachment`、失败写入 `error` + 6 秒 Notice + `console.warn('导入图片失败：' + sanitizeErrorForLog(err))`）；导入图片仅作待发送附件，不自动上传、不发送、不写 vault；发送逻辑、120 秒请求超时与取消/重试逻辑未改。
- 合并仓库：独立 AI 仓的 `manifest.json`/`main.js`/`styles.css`/`build.mjs`/`THIRD_PARTY_NOTICES.md` 与整个 `src/`（含新增 `src/import.mjs`）同步到 `assets/study-ai-assistant/`；`tests/study-ai-assistant.test.cjs` 同步 0.6.0，动态 import 与 `path.join` 读源码/样式路径统一改回 `../assets/study-ai-assistant/`（138 项测试）；`assets/study-notes-enhanced/` 保持 0.5.1 不动。
- 根 `package.json` 与 `package-lock.json` 版本升到 1.6.0；`scripts/install.mjs` 两插件版本分别为 `study-notes-enhanced` 0.5.1、`study-ai-assistant` 0.6.0；`scripts/verify_learning_vault.py` 新增 `REQUIRED_AI_PLUGIN_VERSION = "0.6.0"`，`EXPECTED_DOC_PLUGIN_VERSION` 与 `REQUIRED_PLUGIN_VERSION` 保持 `0.5.1`，AI 现行版本引用动态剔除按 0.6.0 执行，`OLD_DOC_PHRASES` 仍含 `0.5.0`（不含 `0.5.1`），其他检查未放宽。
- 根 `README.md`、`SKILL.md`（Skill 版本 1.6.0，行 1–206 保持 CRLF）、`CHANGELOG.md`、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.6.0 的 `.app-container` → `.workspace` → `body` 捕获目标、目标 rect 加滚动换算与视口可见交集 `clip`、保留空白检测/同一结果重试、新增「导入图片」按钮与 0.6.0 版本规则；`study-notes-enhanced` 0.5.1 与任意方向切换工具的现行说明不变；`NOTICE.md` 无新增第三方。
- 已知限制：发送失败根因仍未确认（0.4.0、0.5.0、0.5.1 与 0.6.0 均未改请求逻辑，只让错误可见）；真实 iPad 上的 `.app-container` 捕获目标与滚动/缩放下的可见交集裁剪、SnapDOM 渲染保真与主线程耗时、空白重试效果、导入图片（相册/文件选择、WebP 解码、大图等比缩小与失败保留草稿）、侧滑与按钮手感、各服务商真实 OpenAI 兼容 API 调用均待真机实测；Apple Pencil 笔杆双击未实现。

## 1.7.0

- `study-ai-assistant` 升级到 0.7.0——截图清晰度 `captureQuality`：`src/geometry.mjs` 新增 `CAPTURE_QUALITIES = Object.freeze(['fast', 'original'])`、`DEFAULT_CAPTURE_QUALITY = 'fast'`、`normalizeCaptureQuality(value)`（仅 `original` 保留，否则回退 `fast`）与 `computeCaptureQualityScale(cssWidth, cssHeight, dpr, quality = 'fast', limits = CAPTURE_LIMITS)`：`original` 返回 `dpr > 0 ? dpr : 1`（不套 `maxSide: 2560` / `maxPixels: 4500000` 上限、不人为放大；实际最大像素受设备屏幕与 SnapDOM 限制），`fast` 仍走 `computeCaptureScale`（x = min(dpr, 4)、最长边上限 `maxSide`、像素上限 `maxPixels`、下限 0.1、向下取两位小数）；`captureVisibleRoot` / `captureViewport` 透传 `quality`；设置弹框新增「截图清晰度」下拉（快速设置区域与系统设置页共用），普通设置默认 `fast` 保持上限、响应快，`original` 使用 `window.devicePixelRatio`（无效回退 1）更清晰但可能更占内存；旧配置迁移补 `fast`（不涉及 secretStorage）；导入图片在 `original` 时 `plugin.importImageFromFile` 向 `importImageFile` 传 `limits = false`，`computeImportedSize` 直接返回原尺寸（`scaled: false`、不缩小）；0.7.0 的细节提升可能有助于细微文字可读，实际 AI 识别效果还取决于模型与画面，不作保证。
- `study-ai-assistant` 0.7.0 防屏闪：`src/dom.mjs` 新增 `loadBackdropImage(dataUrl, options)`（`Image` + `src` + `decode()`，无 `decode` 时回退 `onload`，超时 5 秒、尺寸无效视为失败，resolve `{ img, width, height }`，失败抛 `BACKDROP_LOAD_ERROR`）与 `prepareBackdropElement(doc, preloaded, dataUrl)`（复用预载 `<img>` 并加 `saia-sel-backdrop`，无预载时新建）；`src/plugin.mjs` 的 `startSelectionCapture` 捕获成功后先 `await loadBackdropImage(result.dataUrl)`（捕获状态标记包裹），成功后才创建 `SelectionOverlay`（传入 `backdropImage`）并 `rootEl.classList.add('is-selecting')`，预载失败走 `_handleCaptureError` 只显示中文错误、不创建遮罩；不再给助手根节点加 `is-capturing` 隐藏类、不再调用 `waitPaint`（仍导出但无引用；助手 UI 仍按 `[data-saia-root]` 排除，重入保护由捕获状态标记承担）；遮罩容器移除纯黑底色（选区外暗化由选区框阴影呈现）；空白检测与一次重试仍在显示遮罩前完成；0.6.0 的捕获目标、可见交集 `clip`、`fast: true`、未知 warning code 安全显示与只编码最终画布全部保留。
- 合并仓库：独立 AI 仓根 `manifest.json`/`main.js`/`styles.css`/`build.mjs`/`THIRD_PARTY_NOTICES.md` 与整个 `src/` 同步到 `assets/study-ai-assistant/`；`tests/study-ai-assistant.test.cjs` 同步 0.7.0，动态 import 与 `path.join` 读源码/样式路径统一改为 `assets/study-ai-assistant/`（152 项测试）；`assets/study-notes-enhanced/` 保持 0.5.1 不动。
- 根 `package.json` 与 `package-lock.json` 版本升到 1.7.0（Skill 1.7.0）；`scripts/install.mjs` 两插件版本分别为 `study-notes-enhanced` 0.5.1、`study-ai-assistant` 0.7.0；`scripts/verify_learning_vault.py` 的 `REQUIRED_AI_PLUGIN_VERSION` 升到 `0.7.0`，`EXPECTED_DOC_PLUGIN_VERSION` 与 `REQUIRED_PLUGIN_VERSION` 保持 `0.5.1`，AI 现行版本引用动态剔除按 0.7.0 执行，`OLD_DOC_PHRASES` 仍含 `0.5.0`（不含 `0.5.1`），其他检查未放宽。
- 根 `README.md`、`SKILL.md`（Skill 版本 1.7.0）、`CHANGELOG.md`、`references/obsidian-format.md`、`references/agent-prompts.md` 同步 0.7.0 的 `captureQuality`、防屏闪与 0.7.0 版本规则；vault 只同步 `study-ai-assistant` 三文件并增量更新 `使用说明.md`、`截图手写与图谱使用说明.md`、`知识地图/知识图谱使用说明.md` 三份说明（`study-notes-enhanced` 0.5.1 与手写插件不变）；`NOTICE.md` 无新增第三方。
- 已知限制：发送失败根因仍未确认（0.4.0、0.5.0、0.5.1、0.6.0 与 0.7.0 均未改请求逻辑，只让错误可见）；真实 iPad 上的 `.app-container` 捕获目标与滚动/缩放下的可见交集裁剪、SnapDOM 渲染保真与主线程耗时、空白重试效果、`captureQuality` 快速/原分辨率切换（原分辨率真实 DPR 与原图导入的内存/耗时）、框选前无黑屏与预载失败不显示遮罩、导入图片（相册/文件选择、WebP 解码、大图等比缩小与失败保留草稿）、侧滑与按钮手感、各服务商真实 OpenAI 兼容 API 调用均待真机实测；original 是否提升 AI 识别效果未实测，不作保证；Apple Pencil 笔杆双击未实现。

## 1.7.1

- `study-ai-assistant` 升级到 0.7.1（`study-notes-enhanced` 保持 0.5.1）——移除 SnapDOM 渲染 warnings 的用户提示：删除 `src/capture.mjs` 的 `WARNING_DETAILS`、`DEFAULT_WARNING_DETAIL`、`WARNING_CODE_RE`、`BLANK_RETRY_LIMITATION`、`mapSnapdomWarnings`、`describeLimitations` 与结果中的 `limitations`（`captureViewport` 只返回 canvas/dataUrl/renderer/scale/quality/viewRect，且不再记录 `raster-blank-retry`）；面板移除顶部警告条 DOM 与 `setWarning`；`src/plugin.mjs` 移除 `warning` 状态与截图后的警告 Notice；`src/selection.mjs` 移除 `limitations`，框选工具栏提示改为「拖动框选区域，调整边角后点「截取」。」；`styles.css`（16049 B）移除 `.saia-warning`/`.saia-warning-text`；未知 warning code 如 `reconcile-risk` 不再显示任何界面提示；真实错误提示保留：捕获失败 `_handleCaptureError`、连续两次空白仍报「截图失败：截图引擎返回空白图像，请重试」、导入失败「导入失败：…」、裁剪失败「裁剪截图失败，请重试」、请求失败与配置/发送拦截等 Notice 与面板错误框不变。
- 文档补充分辨率事实：`original` 示例截图 2732×2048、聊天界面展示可能再次压缩；DeepSeek 官方 vision 文档（https://api-docs.deepseek.com/guides/vision/）会在服务端自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，插件仍按设置生成原图。
- 合并仓：同步独立 AI 仓根 `manifest.json`/`main.js`/`styles.css`/`build.mjs`/`THIRD_PARTY_NOTICES.md` 与整个 `src/` 到 `assets/study-ai-assistant/`，`tests/study-ai-assistant.test.cjs` 同步 0.7.1（155 项测试；独立仓 157 项中包含 2 项依赖独立仓根 manifest/README 的测试未并入）；`assets/study-notes-enhanced/` 保持 0.5.1 不动。
- 根 `package.json` 与 `package-lock.json` 版本升至 1.7.1，Skill 1.7.1；`scripts/install.mjs` 插件版本分别为 `study-notes-enhanced` 0.5.1、`study-ai-assistant` 0.7.1；`scripts/verify_learning_vault.py` 的 `REQUIRED_AI_PLUGIN_VERSION` 改为 `0.7.1`，`EXPECTED_DOC_PLUGIN_VERSION` 与 `REQUIRED_PLUGIN_VERSION` 保持 `0.5.1`，`OLD_DOC_PHRASES` 仍含 `0.5.0` 不含 `0.5.1`，AI 现行版本动态剔除按 0.7.1 执行。
- 同步 `README.md`、`SKILL.md`（Skill 版本 1.7.1）、`references/obsidian-format.md`、`references/agent-prompts.md` 至 0.7.1 事实（警告移除与真实错误保留、DeepSeek vision 分辨率说明）；vault 只同步 `study-ai-assistant` 三文件并增量更新 `使用说明.md`、`截图手写与图谱使用说明.md`、`知识地图/知识图谱使用说明.md` 三份说明，`study-notes-enhanced` 0.5.1 与手写插件不动。
- 已知限制：发送失败根因仍未确认（0.4.0、0.5.0、0.5.1、0.6.0、0.7.0 与 0.7.1 均未改动请求逻辑），只让错误可见；iPad 真机上的 `.app-container` 捕获与滚动/缩放可见交集裁剪、SnapDOM 保真与耗时、空白重试、`captureQuality` 快速/原分辨率切换（原分辨率内存与耗时、原图导入）、框选前无黑屏与预载失败不显示遮罩、导入图片与文件选择、侧滑手感、真实 OpenAI 兼容 API 调用、DeepSeek vision 自动调整下原分辨率的实际识别效果仍待实测；Apple Pencil 笔杆双击未实现。

## 1.8.0

- `study-notes-enhanced` 升级到 0.6.0（`study-ai-assistant` 保持 0.7.1）：新增手指轻点画笔/擦除按钮反复切换——仅 `pointerType === 'touch'`（`isToolTouchPointer`），`HW_SETTINGS_DEFAULTS = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false }`，`normalizeHwSettings` 归一化非法值；`planToolButtonClick` 判定：非 touch 或 `fingerClickToggle=false` 按原按钮选择，`single` 立即 `toggle`（`toolToggleNext` 在画笔/擦除间切换），`double` 首次挂起、`TOOL_TOUCH_DOUBLE_DELAY_MS = 290`（约 0.3 秒）窗口内第二次点击只切换一次并清挂起、超时（`TOUCH_CLICK_RECORD_MS = 1000`）按原按钮选择、不切换当前工具；Apple Pencil 与鼠标点击不受影响。
- 清空按钮默认隐藏：`showClearButton` 默认 `false`，`_syncClearButtonVisibility` 设 `display:none` 并加 `.sn-hw-clear-hidden`，可在插件设置开启。
- 新增原生手写设置页 `HwSettingTab`（`addSettingTab`，标题「Study Notes Enhanced 手写设置」，三个 `data-setting` key：`fingerClickToggle`「手指点击反复切换」、`touchTrigger`「手指触发方式」single/double、`showClearButton`「显示清空按钮」；`HW_SETTINGS_DEFAULTS`、`hwSettingDefinitions`；有 `NS.Setting` 时用原生控件、否则 DOM 回退）与命令 `open-handwriting-settings`「打开手写设置」（有 `app.setting.open` 时打开设置并切到本插件页，否则 Notice「请在「设置 → 第三方插件 → Study Notes Enhanced」中调整手写设置」）；设置由 `loadData`/`saveData` 只存三个 key，不写笔记；`_loadHwSettings`/`getHwSettings`/`updateHwSettings`/`applyHwSettings` 实时应用并清除挂起；工具栏不设齿轮按钮，不依赖 `study-ai-assistant`。
- 保留 Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具（仅 `pointerType=pen`，横向 ≥24px 且 ≥ 纵向 1.4 倍、`TOOL_SWIPE_COOLDOWN_MS = 300` 冷却并拦截紧随 click、移出按钮仍跟踪、不产生笔迹、手指与鼠标滑动不触发）；手写 JSON 格式未变，笔杆双击仍未实现。
- 合并仓库：同步 `assets/study-notes-enhanced/manifest.json`（description 更新）、`main.js`、`styles.css`（新增 `.sn-hw-clear-hidden`）到 0.6.0；`tests/study-notes-enhanced.test.cjs` 增至 1367 项断言（`node --test tests/study-notes-enhanced.test.cjs` 全通过）。
- 根 `package.json` 与 `package-lock.json` 版本升至 1.8.0（Skill 1.8.0）；`scripts/install.mjs` 插件版本分别为 `study-notes-enhanced` 0.6.0、`study-ai-assistant` 0.7.1；`scripts/verify_learning_vault.py` 的 `EXPECTED_DOC_PLUGIN_VERSION` 与 `REQUIRED_PLUGIN_VERSION` 改为 `0.6.0`，`REQUIRED_AI_PLUGIN_VERSION` 仍为 `0.7.1`，`OLD_DOC_PHRASES` 新增 `0.5.1`（AI 现行版本 0.7.1 引用先剔除不误伤，其他规则不放宽），`PLUGIN_POSITIVE_KEYWORDS` 新增 `fingerClickToggle`、`touchTrigger`、`TOOL_TOUCH_DOUBLE_DELAY_MS`、`showClearButton`、`HwSettingTab`、`打开手写设置`，`styles.css` 检查新增 `sn-hw-clear-hidden`。
- 同步 `README.md`、`SKILL.md`（Skill 版本 1.8.0）、`references/obsidian-format.md`、`references/agent-prompts.md` 至 0.6.0 事实（手指轻点反复切换、单击/双击约 0.3 秒窗口与超时按原按钮、清空按钮默认隐藏可开启、原生设置页与命令「打开手写设置」、工具栏无齿轮、不依赖 AI、Apple Pencil 滑动保留）；vault 只同步 `study-notes-enhanced` 三文件并增量更新 `使用说明.md`、`截图手写与图谱使用说明.md`、`知识地图/知识图谱使用说明.md`，`study-ai-assistant` 三文件、AI 0.7.1 说明与 `community-plugins.json` 不动。
- 已知限制：真实 iPad 上的手指轻点反复切换手感、单击立即切换与双击约 0.3 秒窗口、窗口内只切一次与超时按原按钮不误切、关闭后恢复「点哪个用哪个」、原生设置页与命令「打开手写设置」入口、清空按钮默认隐藏与开启、旧配置升级到 0.6.0 取默认值及 Apple Pencil 滑动仍待真机验证（目前只在单元测试层面验证）；发送失败根因仍未确认（0.4.0、0.5.0、0.5.1、0.6.0、0.7.0 与 0.7.1 均未改动请求逻辑）。

## 1.8.1

- `study-notes-enhanced` 升至 0.6.1：手指单击/双击切换改为在触摸 `pointerup` 直接判定，记录起笔按钮、同一 pointerId 与 12px 点击位移，随后合成的 click 由 600ms 一次性守卫消费，避免 iPad 转成鼠标点击后不切换或重复切换。
- 保留默认开启单击反复切换、双击选项、清空按钮默认隐藏、原生手写设置页，以及 Apple Pencil 任意方向滑动切换；手写 JSON、AI 插件和发送逻辑不变。
- 新增完整 `pointerdown → pointerup → lostpointercapture → click` 测试，覆盖单击反复切换、双击只切一次、滚动位移、跨按钮、取消/销毁、迟到定时器与设置变更；手写测试共 1487 项断言通过。
- `scripts/install.mjs`、`verify_learning_vault.py` 和使用文档同步 SNE 0.6.1；Skill 升至 1.8.1。真机手势仍由用户验收。

## 1.9.0

- `study-notes-enhanced` 升至 0.7.0：原生手写设置页新增“默认笔尖粗细”滑杆，范围 2–24、默认 8，支持实时显示与保存；fallback 控件同样可用。
- 粗细优先级为已有批注文件的 `penWidth` > 新图/无记录图片的 `defaultPenWidth` > 内置 8。当前已打开组件不会因修改默认值而突然改变；原有滑杆仍按图片保存。
- 新增默认粗细归一化、边界、已有批注优先、当前组件不打断、原生/fallback 设置控件与持久化测试；手写测试共 1585 项断言通过。
- 安装与 vault 校验同步 SNE 0.7.0，AI 插件仍为 0.7.1；Skill 升至 1.9.0。真实滑杆手感与重启后读取待 iPad 验收。

## 1.9.1

- `study-notes-enhanced` 升至 0.7.1：只要手写板没有笔迹，就使用设置中的 `defaultPenWidth`，包括以前打开过的笔记、空批注文件与空缓存；有笔迹时才保留该图上次使用的 `penWidth`。
- 当前打开且无笔迹、无活动指针的面板会在默认值变化时立即更新宽度与滑杆；撤销至零笔、清空或擦掉最后一笔后也恢复默认。不会为了同步设置强制改写旧空批注文件。
- 新增空批注/缓存、书写中、撤销/清空/擦掉最后一笔等测试，手写共 1604 项断言通过。AI 仍为 0.7.1；Skill 升至 1.9.1。
- 主项目 Release 提供一体化 `bilibili-obsidian-video-notes.zip`，同时包含视频理解引擎、Skill、手写插件与 AI 悬浮球；用户不再需要单独下载 AI 插件。

## 1.10.0

- `bilibili-video` 升至 0.2.0 并同步进 `vendor/bilibili-video`：默认主动尝试浏览器已有 B 站 Cookie（Windows 优先 Edge，可配置/禁用），支持原生 1080p 下载与真实规格记录；浏览器不可用时可回退既有二维码 Cookie 或启动二维码登录。Cookie、SESSDATA 等不进入日志、仓库或公开 descriptor。
- 新增 `login` / `browser-or-qr` 备用流程，兼容 `qr --wait` 与 `formats --browser`；主项目保留高清访问授权和凭据目录边界。
- Skill 正式别名 `bov` / `BOV` 写入 frontmatter description、触发词与 `metadata.aliases`，README、调度提示和安装自检同步；陌生环境首次安装后可直接说“用 bov 生成笔记”，无需依赖某台机器上的 AGENTS。
- 完整 ZIP 同时包含更新后的引擎、课程 Skill、手写插件和 AI 悬浮球；上游发布见 `bilibili-video v0.2.0`。
