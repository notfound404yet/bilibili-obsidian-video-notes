# Obsidian 学习笔记格式规范

本文件是 `bilibili-obsidian-notes` 生成内容的格式契约。`scripts/verify_learning_vault.py` 按本规范校验 vault；生成课程笔记、课程视频入口、章节总结、知识点、知识图谱、Canvas 与说明文档时以本文件为准。文中 `{{...}}` 是占位符，实际使用时替换为课程对应的值。

## 1. Vault 目录结构

```
{{VAULT}}/
├── .obsidian/
│   ├── community-plugins.json          # ["video-notes","study-notes-enhanced","study-ai-assistant"]
│   ├── graph.json                      # 全局 Graph 默认过滤：search="tag:#知识点"，隐藏附件/标签/未解析
│   └── plugins/
│       ├── video-notes/                # rekby/obsidian-video-notes（运行时获取）
│       ├── study-notes-enhanced/       # 自研本地插件 v0.6.0（从 skill assets 原样复制；严格阅读模式截图手写（仅阅读模式挂载，编辑区跳过；默认闭合、需要时下拉扩白）、笔尖滑杆/顺滑笔锋、Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具（仅 Apple Pencil）、手指轻点画笔/擦除按钮反复切换（默认开启、单击立即切换、可关闭或改为双击约 0.3 秒窗口）、清空按钮默认隐藏可开启、设置入口（Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」，工具栏无齿轮、不依赖 AI）、Pxx 联动并集高亮）
│       └── study-ai-assistant/         # 自研联网 AI 插件 v0.7.1（从 skill assets 原样复制；AI 悬浮球/侧栏聊天，快速设置服务商 OpenAI/Kimi/DeepSeek → 模型 → API Key，Base URL/模型 ID/允许不安全 HTTP 在独立高级设置弹框，DeepSeek Flash 支持截图、V4 Pro 仅文字带图发送前阻止；默认不联网，仅点击发送时上传文字与截图；API Key 存 secretStorage/系统 Keychain，不写 data.json；MarkdownRenderer 渲染；错误框高对比可选中换行、发送失败弹 8 秒脱敏 Notice、HTTP 402 余额不足提示、输入区在消息列表上方、Enter 发送（桌面端/iPad 屏幕键盘/外接键盘，Shift/Alt+Enter 换行，IME 组合输入期间不发送）、内侧边缘朝外全程跟手滑动收起（无位移上限，最近约 120ms 速度中位数 ≥0.45 px/ms 的快速轻扫或滑动足够距离即收起，剩余距离动画结束后再隐藏）、截图 SnapDOM 3.11.1 单一路径（捕获目标 .app-container → .workspace → body，clip 为目标 rect 加 scrollX/scrollY 换算后与可见视口求实际交集、无有效目标或无交集回退视口，fast: true、排除助手 UI、无双重渲染与兼容回退、有可见内容时检测单色/透明白图、首次空白等两帧后同一结果重试一次 toCanvas、两次空白报错且不作为附件、0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 warning code 如 reconcile-risk）的任何提示、只编码最终画布）、导入图片（工具行「导入图片」按钮，从系统相册或文件选择 PNG/JPEG/WebP ≤32MB，解码后超 maxSide 2560 / maxPixels 4500000 等比缩小重编码并作为待发送附件，不自动上传、不写 vault）、截图清晰度 captureQuality 可选快速（默认，保持 2560/4500000 上限）或原分辨率（设备真实像素倍率、不套上限也不人为放大、可能更占内存，导入同样保留原图不缩小；示例 2732×2048，DeepSeek vision 服务端自动调整约 1300×1300、每张约 1024 tokens，原分辨率不保证提高识别效果，仍按设置生成原图）、框选前不隐藏助手界面并等背景 decode() 成功才显示遮罩（复用同一张图片，失败不显示遮罩）、不主动切换笔记模式；发送失败根因尚未确认（只让错误可见）；Apple Pencil 笔杆双击未实现；需 Obsidian ≥1.11.4；iPad 交互、全程跟手滑动与快速轻扫收起手感、SnapDOM 截图保真、.app-container 捕获与可见交集裁剪、导入图片（相册/文件选择与大图缩小）、截图清晰度（原分辨率内存/耗时）、框选前无黑屏与失败不显示遮罩、空白重试效果与主线程耗时及真实 API 待实测）
├── 00 课程总览.md                       # 总目录：课程信息 + 全部课程笔记链接 + 知识地图入口（KG-MAP 块，含章节总结/入口/知识点数）
├── 使用说明.md                          # 0.6.0：阅读/播放/截图/手写（严格阅读模式：仅阅读模式挂载，编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；默认闭合、需要时下拉扩白、笔尖滑杆、笔锋、Apple Pencil 画笔/擦除按钮任意方向滑动切工具、手指轻点反复切换（默认开启、单击可关可改双击约 0.3 秒窗口）、清空按钮默认隐藏可开启、设置入口（设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」）、旧高度保留）/章节总结（核心结论下含课件思维导图截图）/知识地图（Pxx 并集高亮、Canvas 文本卡）/导入 iPad 的说明
├── 截图手写与图谱使用说明.md             # 0.6.0：严格阅读模式手写（仅阅读模式挂载，编辑区不挂载不重复工具栏；默认闭合、下拉扩白、旧高度与旧笔迹兼容）、手写主动扫描与「重新扫描截图手写」命令、Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具、手指轻点反复切换（默认开启、可关可改双击）、清空按钮默认隐藏（可在设置或命令「打开手写设置」中开启）、笔尖滑杆/笔锋、Pxx 联动并集高亮、Canvas 文本卡与紫色 Wiki 链接、graph.json、JSON 备份
├── 课程笔记/
│   └── P{{p2}} {{课标题}}.md            # 每 P 一篇，文件名以 P01、P02… 开头；无内嵌图谱块，00:00 首节显示真实视频标题；KG-LINKS 列入口 + 知识点 + 章节总结（如有）
├── 课程视频/
│   └── P{{p2}} {{课标题}}.md            # 每 P 一篇课程视频入口（首节 startSec=0），数量 = 课数
├── 章节总结/
│   └── 第{{c}}章 本章思维导图.md        # 每章 1 篇，取自章末「本章思维导图」小节；「## 核心结论」下含本章课件思维导图截图（1920×1080）；不算知识点、无 kp_id、不占 KP 编号、不进原生 Graph
├── 知识点/
│   └── KP{{n3}} {{知识点标题}}.md        # 第 2 节起每小节一个知识点（章末「本章思维导图」小节除外）；入口与章节总结占用序号但编号留空；frontmatter 带 type/chapter/lesson
├── 知识地图/
│   ├── 00 知识图谱总地图.canvas          # 总 Canvas（仅关键知识点 + 分章分组 + typed edges；不含课程视频入口与章节总结）
│   ├── {{章标题}}.canvas               # 每章一张分章 Canvas（含课程视频入口 + 知识点 + 章末章节总结分组）
│   ├── knowledge_graph.json            # Canvas 与插件（Pxx 联动高亮）读取的 vault 图谱（源图谱 + 坐标 + key/overview）
│   ├── 知识点总目录.md                   # 按章/课列出全部课程视频入口、知识点与章节总结
│   └── 知识图谱使用说明.md
├── 附录/
│   └── 附{{一}} {{附录标题}}.md          # 逐P索引表、课程大纲、术语表等
├── videos/
│   └── p{{p2}}.mp4                     # 每 P 一份原生 1920×1080 本地视频
├── {{SCREENSHOTS_DIR}}/
│   └── p{{p2}}_{{MMSS}}_{{描述}}.jpg     # 真实画面截图，原始尺寸 1920×1080
├── 手写批注/                            # 可选：首次书写后由插件自动生成，每张截图一个 JSON
│   └── {{SCREENSHOTS_DIR}}__p{{p2}}_{{MMSS}}_{{描述}}.json
└── 插件说明/
    └── Video Notes 插件说明.md
```

命名规则：

- 课程笔记统一 `P%02d 标题.md`（超过 99 可自然扩展位数，校验按 `P{p}` 前缀匹配）。标题中的 Windows 非法字符 `< > : " / \ | ? *` 替换为全角或删除。
- 课程视频入口统一 `课程视频/P%02d 标题.md`，标题取该 P 的真实视频标题（index `lessons[].title`），数量必须等于课数；入口不计知识点。
- 章节总结统一 `章节总结/第N章 本章思维导图.md`（如 `第1章 本章思维导图.md`），取自该章章末标题为「本章思维导图」的小节；每章恰好 1 篇，数量 = 章数；不算知识点、不写 `kp_id`、不占 KP 编号；正文「## 核心结论」下嵌入本章课件思维导图高清截图（`![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]`，来自该小节真实画面、原生 1920×1080）。
- 知识点统一 `知识点/KP%03d 标题.md`。KP 编号按全课程小节顺序（P 升序、课内顺序）从 1 递增编号；每课首节（课程视频入口）与章末「本章思维导图」小节占用序号但编号留空，因此 KP 编号不连续。知识点数 = 总小节数 − 课数 − 章节总结数。`知识点/` 目录下不得出现文件名含「本章思维导图」的笔记。
- 截图 `pXX_MMSS_描述.jpg`：`MMSS` 是该截图在 P 内的分钟秒（例如 `sec=64` → `0104`），必须与 index 的 `sec` 一致；文件放在 `screenshotsDir` 指定目录（默认 `notes_assets`）。
- Canvas / JSON 文件名可含中文；YAML frontmatter 中 `chapter`、`lesson` 等含冒号/特殊字符的值必须加双引号。
- `手写批注/` 目录由插件在首次保存笔迹时创建；生成阶段不预建、不伪造 JSON。0.4.1 起书写区默认闭合（`DEFAULT_EXTRA_HEIGHT = 0`，`extraHeight` 缺省为 0），旧 JSON 里的 `extraHeight` 原样保留；0.4.2 起严格阅读模式：仅阅读模式挂载手写，编辑模式 / 源码模式（`.cm-editor` / `.markdown-source-view`）不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图。0.5.1 起 Apple Pencil 在画笔/擦除按钮上任意方向滑动都可快速切换工具（仅 pointerType=pen，有效横滑（横向 ≥24px 且 ≥ 纵向 1.4 倍）都在当前画笔/擦除间反复切换，手指与鼠标不触发）。0.6.0 起手指轻点 `✎ 画笔` / `⌫ 擦除` 按钮可反复切换（仅 `pointerType === 'touch'`，`isToolTouchPointer`；`HW_SETTINGS_DEFAULTS = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false }`，`normalizeHwSettings` 归一化非法值；`fingerClickToggle=false` 或 Apple Pencil/鼠标点击仍按原按钮选择；`touchTrigger='single'` 立即 `toolToggleNext` 在画笔/擦除间切换；`touchTrigger='double'` 首次点击挂起，`TOOL_TOUCH_DOUBLE_DELAY_MS = 290`（约 0.3 秒）窗口内第二次点击只切换一次并清挂起，超时按原按钮选择、不切换当前工具，`TOUCH_CLICK_RECORD_MS = 1000`；清空按钮 `showClearButton=false` 时 `display:none` 并加 `.sn-hw-clear-hidden`；设置入口为 Obsidian 设置 → 第三方插件 → Study Notes Enhanced，或命令面板「打开手写设置」，工具栏无齿轮、不依赖 study-ai-assistant）。

## 2. 课程笔记格式

每篇课程笔记顶部为服务块，随后按小节组织：首节标题行（`00:00`）显示该 P 的真实视频标题（= index `lessons[].title`，也等于课程视频入口的 H1），其后各小节用小节标题。笔记内**不放任何内嵌图谱块**；末尾是知识地图回链（`KG-LINKS`）。截图手写不需要在笔记里加任何标记——插件在阅读模式下自动把 `课程笔记/` 里独立成行的 `![[...]]` 图片挂载为手写画布（编辑模式 / 源码模式不挂载，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入）（书写区默认闭合，需要时下拉扩白），原始 Markdown 图片嵌入保持不变。

````markdown
# P{{p2}}｜{{该 P 标题}}

> [[00 课程总览|← 课程总览]] ｜ 本地视频：[[videos/p{{p2}}.mp4#t=0|00:00]] ｜ B 站备用：[在线视频]({{URL}}?p={{p}}&t=0) ｜ 时长 {{mm:ss}}（{{DURATION}} s） ｜ 截图 {{n}} 张 · 小节 {{n}} 个

- 在线视频：[P{{p2}} {{该 P 标题}}]({{URL}}?p={{p}}&t=0)　｜　本地视频：`videos/p{{p2}}.mp4`　｜　时长 {{mm:ss}}（{{DURATION}} s）　｜　截图 {{n}} 张
- 跳转方法：点小节标题前的本地 `mm:ss` 时间戳；标题后的 `B 站` 链接是在线备用。

### [[videos/p{{p2}}.mp4#t=0|00:00]] {{该 P 标题}} · [B 站 00:00]({{URL}}?p={{p}}&t=0)

{{首节正文；首节对应课程视频入口 [[课程视频/P{{p2}} {{该 P 标题}}]]，不单独提取知识点}}

### [[videos/p{{p2}}.mp4#t={{start}}|{{mm:ss}}]] {{小节标题}} · [B 站 {{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

{{按转写整理的小节正文，保留关键定义、公式、例子；公式用 $...$ / $$...$$}}

[[videos/p{{p2}}.mp4#t={{sec}}|{{mm:ss}}]] · [B 站备用 {{mm:ss}}]({{URL}}?p={{p}}&t={{sec}})

![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]

> 图：{{画面里真实能看到的内容，含公式/板书/图表标题}}

---

<!-- KG-LINKS-START -->
## 关联知识点

本课 {{n}} 个小节 = 1 个课程视频入口 + {{k}} 个知识点 + {{s}} 个章节总结（KP{{a}}–KP{{b}}）：

- [[课程视频/P{{p2}} {{该 P 标题}}|P{{p2}} {{该 P 标题}}]]（课程视频入口）
- [[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]]
- [[章节总结/第{{c}}章 本章思维导图|第{{c}}章 本章思维导图]]（章节总结）

- 知识地图：[[知识地图/知识点总目录|知识点总目录]] ｜ [[知识地图/第{{c}}章 {{章标题}}.canvas|本章 Canvas]]
<!-- KG-LINKS-END -->
````

说明：`{{k}}` 为本课知识点数，`{{s}}` 为本课所含章节总结数（仅该课含章末「本章思维导图」小节时 `{{s}} = 1`，否则为 0）。`{{s}} = 0` 时统计行省略“+ {{s}} 个章节总结”，链接行也省略章节总结条；`{{k}}`/`{{s}}`/`{{c}}` 都取实际值。

硬规则：

1. 每个 index 小节的 `startSec` 都必须出现 `[[videos/p{{p2}}.mp4#t={{startSec}}|` 与 `?p={{p}}&t={{startSec}}`（`?p=` 是 obsidian 中 B 站备用链接；校验只认精确的 `?p=N&t=start`）。
2. 每张 index 截图都必须以 `![[{{SCREENSHOTS_DIR}}/文件名` 嵌入，且正文含 `[[videos/p{{p2}}.mp4#t={{sec}}|` 与 `?p={{p}}&t={{sec}}`。
3. `#t=秒` 必须是整数真实秒数，且不超过该 P 实际时长；显示文本为 `mm:ss`（可带“本地视频 ”前缀），必须与秒数一致。
4. 行内代码、代码块内的 `[[...]]` 示例会被链接扫描忽略；真实链接不要放在代码里。
5. 本地视频链接一律 `[[videos/pXX.mp4#t=秒|mm:ss]]`，B 站只作备用链接（`?p=N&t=秒`）。
6. 截图必须是对应视频原始时间戳抽取的原生分辨率画面；不允许放大低清截图冒充 1080p。
7. **不生成内嵌图谱**：全 vault 0 个 `STUDY-GRAPH` 标记、0 个内嵌图谱代码块；课程笔记、00 总览与说明文档都不放图谱块。看图统一走 `知识地图/` 下的 Canvas 入口与原生全局 Graph。
8. 首节 `00:00` 的标题行显示真实视频标题（= index `lessons[].title` = 课程视频入口的 H1），其后各小节标题行用小节标题（section title；章末「本章思维导图」小节照写 section.title）。首节不提取知识点。
9. 每课恰好 1 篇 `课程视频/` 入口笔记（见 5A）；入口属于小节、不计入知识点。
10. 章末标题为「本章思维导图」的小节归章节总结（见 5B）：每章恰好 1 篇，不算知识点、不占 KP 编号；「## 核心结论」窗口内须嵌入本章课件思维导图高清截图（原生 1920×1080，来自该小节的真实画面）。
11. 笔记正文以 `<!-- KG-LINKS-END -->` 结尾；KG-LINKS 区块内先列课程视频入口链接，再列该课全部知识点链接，该课含章节总结时在知识点链接后追加本章章节总结链接。

## 3. Video Notes 插件

- 来源：`https://github.com/rekby/obsidian-video-notes`（release 产物 `main.js`、`manifest.json`、`styles.css`、`LICENSE`；许可证 AGPL-3.0-or-later）。
- Skill 不捆绑 Video Notes 代码；运行时从官方仓库获取，放入 `{{VAULT}}/.obsidian/plugins/video-notes/`。
- 核验 `manifest.json`：`"id": "video-notes"`、`"isDesktopOnly": false`（必须为 false，否则 iPad/移动端不可用）。
- 笔记里的 `[[videos/p01.mp4#t=64|01:04]]` 由 Video Notes 识别为可点击时间戳；`插件说明/Video Notes 插件说明.md` 记录来源、版本与用法。

## 4. study-notes-enhanced 插件（手写批注 + Pxx 联动高亮）

### 4.1 来源与安装

- 自研本地插件，源码随本 skill 内置在 `assets/study-notes-enhanced/`，版本 **`0.6.0`**，仅 3 个文件：
  - `manifest.json`（sha256 `bb8b076b564a1b271e741e52896d1d2422862dd0b856072aadfb09b1149a4c97`）
  - `main.js`（sha256 `1b020640c91bb479a978f214d4ab1562d16d096a5f1c23c447a07b7eabf903c8`）
  - `styles.css`（sha256 `861cf9bd8fd010be635c8ebaebac56c11676330b53c88da0ade6b93f5ddf2583`）
- 每个 vault 原样复制到 `{{VAULT}}/.obsidian/plugins/study-notes-enhanced/`，不修改源码、不从网络下载；`.obsidian/community-plugins.json` 设为 `["video-notes","study-notes-enhanced","study-ai-assistant"]`。
- `manifest.json` 字段：`id: "study-notes-enhanced"`、`name: "Study Notes Enhanced"`、`version: "0.6.0"`、`minAppVersion: "1.8.7"`、`isDesktopOnly: false`、`author: "local"`、`description: "本地学习笔记增强：阅读模式截图手写批注（按图存 JSON、可加高书写区；书写区默认闭合、需要时下拉扩白；Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具；手指轻点画笔/擦除按钮反复切换工具，单击/双击触发与开关可在插件设置调整；清空按钮默认隐藏、可在插件设置开启），以及原生全局 Graph 高亮当前已打开的笔记节点。完全离线，不联网。"`。
- 插件完全离线：不联网，不读写 vault 外的路径；只依赖 Obsidian API。

### 4.2 截图手写批注

- 作用范围：**仅阅读模式（Reading view）**下 `课程笔记/` 里独立成行的 `![[...]]` 截图，由 `isHandwritingRenderContext(img)` 判定，且 `isInEditorContext(el)` 拒绝任何位于 `.cm-editor` / `.markdown-source-view` 祖先内的元素；嵌入块 `.markdown-embed`、链接内图片、编辑视图（Live Preview）与源码模式一律跳过。
- 主动扫描：`onLayoutReady` 后与 `active-leaf-change`/`layout-change`/`file-open` 事件后延迟执行 `scanReadingViews`，只遍历阅读视图（`_isReadingView` 为真）中的独立截图，视图 root 落在编辑区上下文时跳过；`MutationObserver` 发现阅读视图新增图片/嵌入节点时再扫，变更目标或新增节点位于 `.cm-editor` / `.markdown-source-view` 内时直接跳过；另有启动后一次延迟补扫。每张截图被挂载后不再重复处理；`_pruneDetachedComponents` 对处于编辑区上下文或已断连超时的手写组件执行 `destroy()` 并移出 `components`。
- 点击捕获兜底：文档级捕获 `pointerdown`/`click`（`_handleHandwritingInteraction`）定位命中的截图 `<img>`（跳过已挂载的手写组件；命中元素位于编辑区上下文时不拦截、不挂载），命中后先挂载手写组件再拦截该次点击（仅阅读模式）；同一张图 800 ms 内只处理一次；解析不到图片路径时只记诊断，不影响阅读。
- 命令面板「重新扫描截图手写」（id `rescan-handwriting`）：手动触发一次全量扫描，完成后通知 `手写扫描：视图 N，图片 N，新挂载 N，已挂载 N，解析失败 N`。
- 每张截图下方渲染工具栏、书写层、调节杆与提示行；**原截图文件不被修改**。
- 交互：Apple Pencil / 鼠标指针在截图上书写，笔迹不会带动页面滚动；单指在书写区拖动由插件模拟滚动页面（`scrollTop` 跟随手指位移，向父级查找可滚动容器；找到的滚动容器若处于编辑区上下文则不写入 `scrollTop`），图片不放大。绘图区 `touch-action: none`，画布 pointer/touch 监听全部 `passive: false`；外层容器捕获阶段的 `pointerdown` 放行画布事件与按钮，点击/双击/右键仍被拦截。
- 工具栏：`✎ 画笔` / `⌫ 擦除`（整笔擦除）；黑 / 红 / 蓝三色；**笔尖粗细滑杆「粗细」**（`sn-hw-width`，范围 2–24，默认 8，只对新笔迹生效，逻辑坐标宽 2000）；`↶ 撤销`（书写/擦除/清空）；`清空`（带确认框）；右侧显示保存状态与笔数。0.5.0 起：仅 Apple Pencil（`pointerType === 'pen'`）从 `✎ 画笔` / `⌫ 擦除` 按钮起笔后可滑动切换工具；0.5.1 起方向无关——任意方向的有效横向滑动（横向位移 ≥24px 且横向/纵向比 ≥1.4，`TOOL_SWIPE_THRESHOLD = 24`、`TOOL_SWIPE_RATIO = 1.4`）都在当前画笔/擦除之间反复切换（`resolveToolSwipe` 方向无关返回 `'toggle'`），切换后 300ms 冷却（`TOOL_SWIPE_COOLDOWN_MS = 300`）内不再触发并拦截紧随的 click 防误点；起笔后移出按钮仍继续跟踪（`setPointerCapture` + window 捕获阶段监听），`pointercancel` 或未达阈值不切换，全程只改提示类名（`sn-hw-swiping` / `sn-hw-swipe-hint`）不触碰画布、不产生或擦除笔迹；手指与鼠标滑动不触发。0.6.0 起手指轻点按钮反复切换（详见 4.7）：仅 `pointerType === 'touch'`，默认 `fingerClickToggle: true`、`touchTrigger: 'single'`，单击立即切换；改为 `double` 时首次点击等待 `TOOL_TOUCH_DOUBLE_DELAY_MS = 290`（约 0.3 秒），窗口内第二次只切换一次，超时按原按钮选择、不切换当前工具；关闭开关或 Apple Pencil/鼠标点击按原按钮逻辑。清空按钮 `showClearButton` 默认 `false`（`display:none` + `.sn-hw-clear-hidden`），可在设置开启。工具栏无齿轮，设置入口见 4.7。
- 顺滑笔锋：落笔采样 `getCoalescedEvents` 合并事件并做指数平滑；按指针压力（`pressureWidthFactor`）与移动速度（`velocityWidthFactor`）计算每个点的宽度系数 `widthFactor`（0.2–2.5），首尾按 `STROKE_TAPER`（0.45 / 0.78）收锋（`taperStrokePoints`）；渲染用可变宽的二次贝塞尔笔画。鼠标/无压感设备按速度笔锋。
- 调节杆（截图下方斜纹横杆）：**默认闭合**——`DEFAULT_EXTRA_HEIGHT = 0`，截图下方默认不显示额外书写区；需要书写时上下拖动调节杆**下拉扩白**，改变 `extraHeight`（下方空白书写区高度，0–6000 逻辑像素）；键盘聚焦时 `↑`/`↓` 微调；只改变空白区，不移动已有笔迹；**旧高度保留**（旧 JSON 的 `extraHeight` 原样加载，不重置）。
- 落盘：停止书写约 0.4 秒后自动保存（串行排队），路径为 `手写批注/<图片 vault 相对路径去掉扩展名，/ 换成 __>.json`，例如 `notes_assets/p01_x.jpg` → `手写批注/notes_assets__p01_x.json`；`pagehide` / 切到后台时立即 flush。图片路径接受任意 vault 内图片相对路径（`_resolveImageLink` 先查 `metadataCache.getFirstLinkpathDest`，再查 vault 索引并按路径后缀/基名匹配；只接受 jpg/jpeg/png/webp/gif）。
- 批注 JSON 字段（`version` 固定 1）：

```json
{
  "version": 1,
  "image": "notes_assets/p01_0104_三个版本.jpg",
  "imageHeight": 1125,
  "extraHeight": 600,
  "strokes": [
    {"color": "red", "width": 8, "penWidth": 8, "points": [[120.5, 340.25, 0.45], [121.0, 342.0, 1.0], [122.5, 343.1, 0.6]]}
  ]
}
```

  `imageHeight` 是截图在 2000 宽逻辑坐标下的高度；`extraHeight` 为 0–6000，缺省按 0（0.4.1 起书写区默认闭合，旧 JSON 的值原样保留，示例中的 600 即旧笔记或拉高后的值）；`color` 为 `black`/`red`/`blue`（或 `#hex`）；`width` 为 1–40；`penWidth` 可选，整数 2–24（缺省按 8）；`points` 是 `[x, y, widthFactor?]` 数组（x ∈ [0, 2000]，y ∈ [0, 40000]，第三项可选 0.2–2.5，缺省按 1）。**旧笔迹兼容**：0.4.0 之前保存的 JSON（无 `penWidth`、点为 2 元素）直接按 `penWidth=8`、等宽、无笔锋渲染，无需转换；校验同时接受 2 元素与 3 元素点。
- 备份：整个 `手写批注/` 目录随 vault 备份；恢复时放回原位即可还原笔迹与高度（旧高度随 JSON 一起恢复）。
- iPad 注意：在 设置 → Apple Pencil 关闭「随手写 / Scribble」，避免笔迹被识别成文字；手写/滚动/调节杆的 iPad 真机表现需实测，说明文档如实标注。

### 4.3 兼容性说明

插件源码保留了早期内嵌图谱代码块处理器（`study-graph`）的兼容实现，只用于打开历史 vault；本流程不再生成、文档不再引导使用该代码块，课程笔记与 00 总览中都不出现它。看图与跳转使用 `知识地图/` 下的 Canvas 和原生全局 Graph。

### 4.4 原生 Graph 的 Pxx 联动高亮

- 打开课程笔记 `课程笔记/Pxx …` 或课程视频入口 `课程视频/Pxx …` 时，插件读取 `知识地图/knowledge_graph.json`（按 mtime 缓存；vault 内文件 modify/create/delete 时重读），在全局 Graph（`graph` / `localgraph` 视图）中把**本课全部 `kind=知识点` 节点**标为橙色 `#f59e0b`，即该课的 Pxx 联动高亮。入口（`kind=课程视频`）与章节总结（`kind=章节总结`）不作为高亮目标。
- 展开规则 `expandOpenHighlightKeys(openPaths, graphNodes)`：收集当前打开的 markdown 笔记路径；直接打开的路径本身加入高亮键；若路径属于某课 Pxx（`课程笔记/` 或 `课程视频/`），再并入该课全部知识点节点的 `file`；多篇并集去重。只打开某篇知识点笔记时只高亮它自身。
- 关闭笔记或切换后重新计算并恢复原色；图谱文件读取失败时只按直接打开的笔记路径高亮，不报错。
- 刷新时机：workspace 的 `active-leaf-change`/`layout-change`/`file-open` 后约 60 ms 合并刷新，另有 1.5 s 定时与 window `focus` 兜底；只改写渲染中的节点颜色，不改 `.obsidian/graph.json`。
- 通过内部渲染器能力检测实现；若 Obsidian 内部 API 变化导致检测不到渲染器，插件自动跳过高亮且不报错，不影响笔记阅读。
- iPad 真机上的高亮表现待实测。

### 4.5 Canvas 文本卡（跳转方式）

- 0.4.0 起插件**不再**向 Canvas 注入任何按钮或跳转逻辑：已移除 `CanvasFileNavigator`、`sn-canvas-open-btn` 按钮注入与 `openFile` 跳转代码，`styles.css` 也不含 `.sn-canvas-open-btn`。
- 知识地图的 Canvas 全部使用原生**文本卡**（`type: "text"`）+ 分组（`type: "group"`），**不使用 `file` 节点**。每张文本卡固定为：

```markdown
**短标题**

[[知识点/KP001 标题|KP001 标题]]

### 核心结论

- 第一条结论
- 第二条结论
```

- 读法：卡片第一行是加粗短标题；第二行是**紫色 Wiki 链接**（Obsidian 原生渲染），点击即打开对应知识点/课程视频入口/章节总结笔记；其下是 `### 核心结论` 列表项；卡片下方的彩色连线是章节图谱里的 typed edges（五类中文标签）。
- 因此不需要任何跳转按钮脚本，也不依赖 Obsidian 内部 Canvas DOM 结构；缩放/平移使用 Canvas 原生手势。iPad 真机上的文本卡点击与缩放表现待实测。

### 4.6 全局 Graph 过滤（`.obsidian/graph.json`）

按以下字段写入 `.obsidian/graph.json`（已有其他字段保留）：

```json
{
  "search": "tag:#知识点",
  "showAttachments": false,
  "showTags": false,
  "hideUnresolved": true,
  "showOrphans": true,
  "showArrow": true
}
```

含义：只显示 frontmatter `tags` 含 `知识点` 的笔记，排除课程视频入口（tags 含 `课程视频`）、章节总结（tags 含 `章节总结`）以及说明/导航/附录/附件节点；隐藏未解析链接与标签显示。全局 Graph 是辅助视图，按课/总览看图用 `知识地图/` 下的分章与总 Canvas；Pxx 联动高亮只作用于进入 Graph 的知识点节点。

### 4.7 手写设置（0.6.0）

- 设置入口：Obsidian「设置 → 第三方插件 → Study Notes Enhanced」打开 `HwSettingTab`（`extends BaseSettingTab`，标题「Study Notes Enhanced 手写设置」，经 `addSettingTab` 注册），或命令面板「打开手写设置」（命令 id `open-handwriting-settings`，`openHandwritingSettings()`）；工具栏无齿轮按钮，设置页与命令都不依赖 study-ai-assistant。命令在 `app.setting.open` 不可用时弹出 Notice「请在「设置 → 第三方插件 → Study Notes Enhanced」中调整手写设置」。
- `hwSettingDefinitions` 三项与 `data-setting` key：`fingerClickToggle`「手指点击反复切换」、`touchTrigger`「手指触发方式」（`single` / `double`）、`showClearButton`「显示清空按钮」。默认值 `HW_SETTINGS_DEFAULTS = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false }`；`loadData` / `saveData` 只持久化这三个 key（旧配置缺失字段取默认值，非法值由 `normalizeHwSettings` 归一化）。
- 设置页使用 Obsidian 原生 `NS.Setting`（`NS` 为 `obsidian` 命名空间），不可用时回退原生 DOM；修改后经 `updateHwSettings` → `applyHwSettings` 即时生效（含 `_syncClearButtonVisibility`）。
- 触发行为：仅 `pointerType === 'touch'`（`isToolTouchPointer`）才走手指轻点逻辑；`planToolButtonClick` 判定：`fingerClickToggle=false`、Apple Pencil 或鼠标点击按原按钮选择；`single` 立即 `toolToggleNext` 在画笔/擦除间切换；`double` 首次点击挂起，`TOOL_TOUCH_DOUBLE_DELAY_MS = 290`（约 0.3 秒）窗口内第二次点击只切换一次并清挂起，超时按原按钮选择、不切换当前工具（`TOUCH_CLICK_RECORD_MS = 1000`）。
- 清空按钮：`showClearButton=false` 时 `display:none` 并加 `.sn-hw-clear-hidden`，开启后恢复显示并保留确认框。
- Apple Pencil（`pointerType === 'pen'`）在画笔/擦除按钮上任意方向滑动切换工具的行为保持不变（见 4.2）。
- 完全离线，不依赖 study-ai-assistant，也不读写其数据。

## 4A. study-ai-assistant 插件（联网 AI 悬浮球 / 侧栏，可选）

### 4A.1 来源与安装

- 自研插件，源码随本 skill 内置在 `assets/study-ai-assistant/`，版本 **`0.7.1`**；每个 vault 只需 3 个文件：`manifest.json`、`main.js`、`styles.css`（源码、构建脚本 `build.mjs` 与 `src/`（含 0.6.0 新增的 `src/import.mjs`、0.7.0 的 `captureQuality` 与 `loadBackdropImage`，0.7.1 起已移除 `mapSnapdomWarnings`/`describeLimitations`/`limitations` 与 `.saia-warning`）留在 skill 资产中，不复制进 vault）。
- 每个 vault 原样复制到 `{{VAULT}}/.obsidian/plugins/study-ai-assistant/`，不修改源码、不从网络下载；`.obsidian/community-plugins.json` 设为 `["video-notes","study-notes-enhanced","study-ai-assistant"]`。
- `manifest.json` 字段：`id: "study-ai-assistant"`、`name: "Study AI Assistant"`、`version: "0.7.1"`、`minAppVersion: "1.11.4"`、`isDesktopOnly: false`、`author: "local"`、`description: "悬浮球 AI 助手：在笔记阅读界面呼出对话面板，支持全屏/框选页面截图提问（SnapDOM 单一渲染路径）、导入本地图片（PNG/JPEG/WebP）、Markdown 回答渲染、输入区置顶、回车发送、面板内侧边缘全程跟手滑动与快速轻扫收起并完整滑出。内置 OpenAI / Kimi / DeepSeek 厂商预设，也兼容自定义 OpenAI 格式接口。API Key 保存在系统安全存储，不写入 data.json。"`。
- 需 Obsidian ≥ 1.11.4（使用 `app.secretStorage` 保存 API Key）。
- 与完全离线的 `study-notes-enhanced` 0.6.0 相互独立：不读写 `手写批注/`、不参与 Pxx 高亮；不启用本插件不影响笔记、手写与图谱。

### 4A.2 功能与交互

- AI 悬浮球 + 侧栏聊天面板；悬浮球可拖动、吸附左右边缘并避让侧栏，面板左右自适应。
- 厂商与模型预设（快速设置）：内置三家服务商——OpenAI（Base URL `https://api.openai.com/v1`，模型 `gpt-5.4-mini`（默认）/ `gpt-5.4` / `gpt-5.2`，均支持截图）、Kimi（月之暗面，`https://api.moonshot.cn/v1`，`kimi-k3.1-pro`（默认）/ `kimi-k3.1-pro-highspeed` / `kimi-k3`，均支持截图）、DeepSeek（深度求索，`https://api.deepseek.com`，`deepseek-flash`（默认）支持截图 / `deepseek-v4-pro` 仅文字）；切换服务商自动填入对应 Base URL 与默认模型；模型下拉使用易懂名称并标注「支持截图 / 仅文字」。
- 仅文字模型保护：选择仅文字模型（如 DeepSeek V4 Pro）且附带截图时，发送会被阻止并提示，请求不会发出；去掉截图后纯文字可正常发送。自定义接口/自定义模型不做截图兼容性校验。插件不自动请求模型列表，除用户点击发送外不产生额外 API 请求。
- 自定义接口仍可用：Base URL 留空恢复 OpenAI 默认，填回某家预设地址自动识别为该厂商，其他地址视为自定义；模型 ID 可在「高级设置」手动指定任意模型；0.1.0 旧设置按 Base URL 自动迁移（自定义模型显示为当前自定义项）。
- 请求使用 Obsidian `requestUrl` 发往 `<Base URL>/chat/completions`，`content` 为多模态数组，截图以 Data URL（`data:image/...`（或 `base64,`））随消息发送。
- 截图：全屏截图 = 当前 Obsidian 可见视口（页面渲染，不是整篇长文，也不是系统原生屏幕截图）；0.5.0 起只走 SnapDOM 单一渲染路径（打包 `@zumer/snapdom` 3.11.1，`CAPTURE_RENDERER = 'snapdom'`；0.6.0 起 `selectCaptureTarget(doc)` 按 `CAPTURE_TARGET_SELECTORS = ['.app-container', '.workspace']` 优先取 Obsidian 应用根容器 `.app-container`，其次 `.workspace`，都不存在时回退 `doc.body`；`computeCaptureClip({ target, viewRect, win } = {})` 取目标 `getBoundingClientRect()` 加 `win.scrollX/scrollY` 换算为页面坐标，再与当前可视视口 `viewRect`（页面坐标）求实际可见交集（`left = max(...)`、`top = max(...)`、`right = min(...)`、`bottom = min(...)`），目标无有效矩形、宽高为 0 或交集为空时回退视口矩形；`buildSnapdomOptions` 返回显式页面坐标裁剪矩形 `clip: { x, y, width, height }`（`toClipRect` 支持 x/y 或 left/top，替代 `'viewport'`，0.5.1 起引入）、`fast: true`、`excludeMode: 'remove'`、排除 `[data-saia-root]`、默认 `fast` 的尺寸上限 `maxSide: 2560` / `maxPixels: 4500000`（`CAPTURE_LIMITS`）、`CAPTURE_TIMEOUT_MS = 30000`；0.7.0 起新增 `captureQuality`（`CAPTURE_QUALITIES = ['fast', 'original']`、`DEFAULT_CAPTURE_QUALITY = 'fast'`、`normalizeCaptureQuality(v)` 仅 `original` 保留否则回退 `fast`），`captureVisibleRoot({ ..., quality })` 与 `captureViewport({ ..., quality })` 透传 `quality`，`computeCaptureQualityScale(cssWidth, cssHeight, dpr, quality, limits)`：`original` 返回 `dpr > 0 ? dpr : 1`（不套上限、不人为放大），`fast` 仍走 `computeCaptureScale`（x = min(dpr, 4)、最长边上限、像素上限、下限 0.1、向下取两位小数），结果含 `scale` 与 `quality`），`captureViewport` 用 `selectCaptureTarget(doc) || doc.body` 作为捕获目标、`computeCaptureClip` 得到 `clip`，对捕获目标只调用一次 `snapdom(target, options)` → `toCanvas()`；0.7.0 起框选前不再给助手根节点加 `is-capturing` 隐藏类、不再调用 `waitPaint`（`src/dom.mjs` 仍导出但无引用；助手 UI 全程显示，但仍按 `[data-saia-root]` 排除，重入保护由捕获状态标记承担），`startSelectionCapture` 捕获成功后先 `await loadBackdropImage(result.dataUrl)`（`Image` + `src` + `decode()`，无 `decode` 时回退 `onload`，超时 5 秒、尺寸无效视为失败），`capturing` 状态包裹，成功后才创建 `SelectionOverlay` 并 `rootEl.classList.add('is-selecting')` 且复用同一张 `<img>`（`prepareBackdropElement` 加 `saia-sel-backdrop` 等属性，无预载时回退新建 `<img src=dataUrl>`），预载失败走 `_handleCaptureError` 只显示中文错误、不创建遮罩，移除遮罩容器纯黑底色（选区外暗化由选区框阴影呈现），空白检测与一次重试仍在显示前完成；不主动切换 Obsidian 的阅读/编辑模式；不再有 html2canvas / foreignObject 双重渲染与兼容回退；页面存在可见文本/图片/画布/SVG 时（`hasVisibleCaptureContent`，跳过隐藏与 `data-saia-root`）检查生成画布是否近乎单色或全透明（`isLikelyBlankCanvas`：24×24 网格采样、基线首点、通道容差 8，`getImageData` 抛错或不可用时返回 false 不误判），首次可疑先等待两个 `requestAnimationFrame`（`waitForBlankRetryFrames`，无 rAF 时 32ms 延时，500ms 超时），再在同一份 SnapDOM 结果上调用一次 `toCanvas()`（不重新渲染、不重新克隆），第二次正常则采用（0.7.1 起不再记录 `raster-blank-retry`、结果也不含 `limitations`），连续两次空白抛出「截图失败：截图引擎返回空白图像，请重试」（`BLANK_CAPTURE_MESSAGE`）且不编码、不作为附件；空白页面不误判；失败时只抛出脱敏错误（`sanitizeCaptureError`：截断 200 字、统一「截图失败：」前缀、data URL / URL / token / API Key 脱敏），不自动二次渲染；0.7.1 起移除 SnapDOM 渲染 warnings 的用户提示：`WARNING_DETAILS`、`DEFAULT_WARNING_DETAIL`、`WARNING_CODE_RE`、`BLANK_RETRY_LIMITATION`、`mapSnapdomWarnings`、`describeLimitations` 均已删除，`captureViewport` 返回结果不含 `limitations`，warnings（含未知 code 如 `reconcile-risk`）不再显示为面板警告条、框选工具栏说明或截图后的 Notice；真实错误仍会提示（捕获失败 `_handleCaptureError`、两次空白仍抛「截图失败：截图引擎返回空白图像，请重试」、导入失败「导入失败：…」、裁剪失败「裁剪截图失败，请重试」、请求失败与配置/发送拦截等 Notice 与面板错误框保留）；PNG 只对最终采用的画布编码一次（`canvasToPngDataUrl`），复用于全屏附件与框选背景，框选只对裁剪后的区域重新编码；保持分辨率上限；框选截图带取消/确定；支持视频当前帧与手写 Canvas 作为附件，发送前显示待发送附件缩略图；真实 iPad 上的 SnapDOM 渲染保真、空白重试效果、`.app-container` 捕获目标与可见交集裁剪（含滚动/缩放）、导入图片（相册/文件选择与大图缩小）、`captureQuality` 快速/原分辨率切换（原分辨率真实 DPR 与原图导入的内存/耗时）、框选前无黑屏与预载失败不显示遮罩、滚动行为与主线程截图耗时待真机验证；`original` 截图示例为 2732×2048、聊天界面展示可能再次压缩，DeepSeek 官方 vision 文档（https://api-docs.deepseek.com/guides/vision/）会在服务端自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，插件仍按设置生成原图。
- 导入图片（0.6.0 起，`src/import.mjs`）：输入区工具行（`toolsEl`）在「全屏截图」「框选截图」之后新增「导入图片」按钮（`importBtn`，`.saia-tool-btn.saia-btn-import`，`aria-label` 为「导入图片」，title 为「从系统相册或文件选择图片（可先用系统截屏并裁剪）」，图标 `image-plus` 可选），并配一个隐藏的 `<input type="file" accept="image/png,image/jpeg,image/webp" tabindex="-1" aria-hidden="true">`（`fileInput`，`styles.css` 新增 `.saia-file-input { display: none; }`）；点击按钮先清空 `fileInput.value` 再触发 `.click()`（面板已销毁或发送中跳过），`change` 取第一个文件、重置 value 后调用 `plugin.importImageFromFile(file)`；`toolsEl.hidden = false` 保证工具行常显，「导入图片」按钮不受「显示全屏截图按钮」「显示框选截图按钮」开关影响（窄面板可换行），发送中按钮禁用（`importBtn.disabled = busy`）。校验与处理：`IMPORT_MAX_BYTES = 32 * 1024 * 1024`（32MiB）、`IMPORT_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp']`、`IMPORT_ACCEPT`、`validateImportFile(file)`（未选文件 / 类型不支持 / 空文件 / 超过 32MB 均返回中文错误），`FileReader.readAsDataURL` 读取 + `Image` 解码（`naturalWidth/naturalHeight`），`computeImportedSize(width, height, limits = CAPTURE_LIMITS)` 按 `scale = min(1, maxSide / max(w, h), sqrt(maxPixels / (w * h)))` 计算，未超限 `scaled: false` 原尺寸，超过 `maxSide: 2560` 或 `maxPixels: 4500000` 时向下取整等比缩小；0.7.0 起 `plugin.importImageFromFile(file)` 在「截图清晰度」为 `original` 时传 `limits = false`，`computeImportedSize` 直接返回原尺寸（`scaled: false`、不缩小）；绘入 canvas 后重编码，PNG 用 `toDataURL('image/png')`（无损），JPEG/WebP 用 `toDataURL(mime, 0.92)`，并校验 `isImageDataUrl`；`buildImportedAttachment` 产出 `{ dataUrl, width, height, kind: 'import', label: '导入图片' }`。`plugin.importImageFromFile(file)` 以 `++this._importSeq` 防竞态（「新对话」`clearConversation()` 也会递增序号并清空附件，过期导入结果丢弃）；插件已销毁直接返回，发送中弹 Notice「请等待当前回复完成」，截图或框选进行中弹 Notice「正在截图中，请稍候」；成功后设为 `pendingAttachment`、清除 error、打开面板并重绘；失败 `console.warn('导入图片失败：' + sanitizeErrorForLog(err))`，错误文案已以「导入失败」开头则原样使用，否则「导入失败：处理图片时出错，请重试」，写入 `error = { text, retry: false }`、弹 6 秒 Notice 并打开面板重绘。错误文案（均带「导入失败：」前缀）：未选择图片、仅支持 PNG、JPEG 或 WebP 图片、图片文件为空、图片大小超过 32MB，请先裁剪或压缩后再导入、当前环境不支持读取图片、当前环境不支持解码图片、读取图片失败，请重试、读取图片已取消、图片无法解码，请确认是有效的 PNG、JPEG 或 WebP 图片、图片处理失败，请重试、无法生成有效的图片数据。导入的图片只是待发送附件：不自动上传、不自动发送、不写入 vault、不创建 object URL；可先用 iPad 系统截屏并在相册裁剪后再导入；导入失败保留草稿与原有附件。
- 回答使用 Obsidian `MarkdownRenderer` 渲染（标题、列表、代码、表格、图片、`$...$` 与 `$$...$$` 公式）；用户消息按纯文本显示，模型返回的原始 HTML 不直接注入；复制回答只复制正文。
- 只有输入文字或存在截图时才允许发送；请求期间防重复提交，失败保留输入与附件并可重试；当前会话在内存中保留有界文本上下文，最新截图作为视觉上下文；「新对话」清空上下文与附件。
- 输入区位于消息列表上方（DOM 顺序：标题栏 → 输入区 → 附件预览 → 错误 → 消息列表）；回车发送：桌面端、iPad 屏幕键盘与外接键盘行为一致，按 Enter 发送当前草稿，输入法组合输入期间（`isComposing` / `keyCode === 229` / `key === "Process"`）按 Enter 只确认候选、不发送，Shift+Enter 或 Alt+Enter 换行，Ctrl/Cmd+Enter 同样发送（发送按钮 title 为「发送（Enter 发送，Shift+Enter 换行）」）；草稿、输入区伸缩、截图、发送与重试行为不变。
- 左右面板可从面板内侧边缘朝外滑动收起（右侧面板从内侧左边缘向右滑，左侧面板从内侧右边缘向左滑）：内侧边缘 34px 为识别区（`SWIPE_ZONE_WIDTH = 34`），滑动距离 ≥64px 且以横向为主（`SWIPE_HORIZONTAL_RATIO = 1.5`）触发收起；按钮、输入框等交互元素不触发，纵向滚动与文字选择不触发；手势中面板跟随位移，0.5.0 起全程跟手、无位移上限（`clampSwipeShift(side, dx)` 只允许向外滑动、不设上限，移除旧的 `SWIPE_MAX_SHIFT` 96px），取消或未达阈值回弹；达到阈值松手后收起，或用快速轻扫收起：`appendSwipeSample` 只保留最近 120ms 采样（`SWIPE_VELOCITY_WINDOW_MS = 120`），`computeSwipeVelocity(samples, { windowMs, endTime })` 取最近窗口逐区间速度中位数返回 `{ vx, vy, spanMs, sampleCount }`，`isFastCollapseSwipe` 判定朝外速度 ≥0.45 px/ms（`SWIPE_FAST_VELOCITY = 0.45`）且 `|vy| × 1.5 ≤ 朝外速度`（`SWIPE_VELOCITY_HORIZONTAL_RATIO = 1.5`），`shouldCollapseSwipe = isCollapseSwipe || isFastCollapseSwipe`；退出动画（`src/swipe.mjs` 的 `SWIPE_CLOSE_DURATION_MS = 200`、`SWIPE_CLOSE_TIMEOUT_MS = 360`、`SWIPE_CLOSE_MARGIN = 24`、`SWIPE_DEFAULT_PANEL_WIDTH = 320`，`computeCollapseShift(side, panelWidth, margin)` 按面板实际宽度加余量计算位移、`buildCollapseKeyframes(fromShift, toShift)` 生成关键帧）从当前拖动位置用约 200ms 缓动（WAAPI `panelEl.animate(...)`，`fill: 'forwards'`，缓动 `cubic-bezier(0.22, 0.61, 0.36, 1)`）滑出视口；`isSwipeExitComplete(side, shift, panelWidth, margin = 24)` 判定向外位移 ≥ 面板宽 + 24 即已完全离屏，此时直接收尾、不往回跳；动画结束后才调用 `closePanel()`；取消、反向、短距离滑动仍回原位；动画可被取消并有 360ms 超时兜底，无 WAAPI 时直接关闭；`open()`/`close()` 会取消进行中的动画；收起后保留草稿、附件与会话，也可点最小化按钮收起。
- 错误显示：请求失败时面板内错误框使用高对比固定配色（浅色 `#fdecea`/`#7a1c1c`，暗色 `#3a1c1c`/`#ffd9d4`），文字可选中并自动换行；同时弹出 8 秒 Obsidian Notice，显示同一条脱敏后的失败原因；API Key 替换为 `[已隐藏]`，请求头与请求体不写入日志。
- HTTP 402：服务商返回 402 时提示「账户余额不足（HTTP 402），请到服务商控制台充值后重试」。
- **发送失败根因尚未确认**：0.4.0、0.5.0、0.5.1、0.6.0、0.7.0 与 0.7.1 均未改请求逻辑，只让错误信息可见（高对比错误框、Notice 脱敏诊断、402 提示），不改变请求逻辑，不代表已修复 API；文档不得宣称已修复 API 调用。
- 会话默认只存在内存中，不写入笔记或 vault。

### 4A.3 设置与 API Key

- 点击面板设置按钮打开原生 Modal 设置弹框，主界面为快速设置：依次选择服务商（OpenAI / Kimi / DeepSeek 或自定义）→ 模型（下拉带「支持截图 / 仅文字」标签）→ 填入 API Key。
- 「高级设置」为独立弹框（从设置弹框进入）：Base URL（HTTPS，或本机/用户明确允许的兼容服务；留空恢复 OpenAI 默认、填回预设地址自动识别厂商、其他地址为自定义）、模型 ID（手动指定任意模型）、允许不安全 HTTP（仅用于本机或可信局域网地址）。设置页与设置弹框共用同一表单。
- 「显示全屏截图按钮」与「显示框选截图按钮」是两个独立开关；隐藏后仍可从命令面板调用对应截图命令。
- API Key 存入 `app.secretStorage`（设备安全存储 / 系统 Keychain），不写入 `data.json`、笔记、日志或发布包；`data.json` 只保存模型名、Base URL、按钮显示、悬浮位置等非秘密配置。
- Key 输入框默认留空，以掩码显示（如 `sk-••••••••a1b2`）；掩码本身不会被当作真实 Key，只有用户明确输入新 Key 才替换；另提供删除 Key。
- 请求错误与日志不得包含 Authorization 头或请求体；面板错误框与 Obsidian Notice 显示的诊断文字同样先脱敏（API Key 替换为 `[已隐藏]`），不包含 Authorization 头或请求体。

### 4A.4 隐私与联网边界

- 默认不联网；只有用户点击发送时，才把输入文字与截图发往用户自配的服务商。
- 发布包不包含任何 API Key；生成的 vault、`data.json` 与笔记中也不含 Key。

### 4A.5 已知限制（待实测）

- iPad 阅读模式下的交互（悬浮球、边缘吸附、侧栏避让、框选截图、视频当前帧与手写 Canvas 捕获、内侧边缘全程跟手滑动与快速轻扫收起手感、输入区位置、回车发送与输入法组合输入）与真实 OpenAI 兼容 API 调用尚待实测；回车发送判定、滑动速度判定/离屏收尾、截图选项（0.7.1 起无渲染警告提示）与真实错误提示目前只有单元测试覆盖。
- 真实 iPad 上的 SnapDOM 截图渲染保真、滚动行为与主线程截图耗时待真机验证。
- 发送失败根因尚未确认：0.4.0、0.5.0、0.5.1、0.6.0、0.7.0 与 0.7.1 均未改请求逻辑，只让错误信息可见（高对比错误框、8 秒 Notice 脱敏诊断、HTTP 402 余额不足提示），不改变请求逻辑，不代表 API 调用已经修复。
- 截图是页面渲染（SnapDOM 单一路径，0.6.0 起捕获目标为 `.app-container` → `.workspace` → `body`，clip 为目标 rect 加 `scrollX/scrollY` 换算后与可见视口的实际可见交集、无交集回退视口，排除助手 UI；0.5.1 起带空白检测与一次重试；0.7.0 起「截图清晰度」可选 `fast`（默认，保持上限）或 `original`（真实 DPR、不套上限不人为放大、可能更占内存），框选前不再隐藏助手界面并等背景 `decode()` 成功才显示遮罩、失败不显示遮罩；0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 code 如 `reconcile-risk`）的任何界面提示，真实错误提示保留；「原分辨率」示例 2732×2048、聊天展示可能压缩，DeepSeek 官方 vision 文档（https://api-docs.deepseek.com/guides/vision/）会自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，仍按设置生成原图）；跨域图片、受保护视频或无法读取的图层可能无法捕获。
- 导入图片（0.6.0 起）只在点击「导入图片」时本地读取与解码：仅 PNG/JPEG/WebP、单张 ≤32MB，默认「快速」下超过 `maxSide: 2560` / `maxPixels: 4500000` 会等比缩小重编码（0.7.0 起「截图清晰度」为 `original` 时保留原图不缩小，可能更占内存）；iPad 相册/文件选择、WebP 解码与大图缩小、原分辨率下内存/耗时、DeepSeek vision 自动调整下原分辨率的实际识别效果、失败保留草稿尚待真机实测。
- Apple Pencil 笔杆双击（pencil double-tap）未实现：官方需要通过原生层接入 `UIPencilInteraction`，Excalidraw 实测网页中没有对应事件，Obsidian 当前也没有提供桥接；文档不得写成已支持，也不修改 `study-notes-enhanced` 手写插件。
- 需用户自备服务商 API Key 与额度；仅文字模型（DeepSeek V4 Pro）不能带截图，带截图发送会在发请求前被阻止；自定义模型不校验截图兼容性；插件不会自动拉取模型列表，预设之外的型号需在「高级设置」手动填写模型 ID。

## 5. 小节级笔记格式（课程视频入口、章节总结）

### 5A 课程视频入口

每课第 1 节（`startSec=0`）固定生成一篇课程视频入口，放在 `{{VAULT}}/课程视频/`；数量必须等于课数。

```markdown
---
type: 课程视频
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 课程视频
---

# {{课标题（真实视频标题）}}

> 课程视频入口 ｜ 原首节：{{首节小节标题}} ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t=0|本地视频 00:00]] ｜ B 站：[00:00]({{URL}}?p={{p}}&t=0)

## 核心结论

- {{本课概览/定位，来自首节转写与画面}}

## 关系

- **后续**：[[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]] —— {{原因}}
- **关联**：[[课程视频/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t=0|本地视频 00:00]]（00:00–{{mm:ss}}，第 1 个小节）
- B 站：<{{URL}}?p={{p}}&t=0>
```

规则：

- `type` 固定 `课程视频`，`tags` 含 `课程视频`；`chapter` 等于 node 的 `chapter_title`；`lesson` 为 `P{{p2}} {{课标题}}`。
- H1 为该 P 的真实视频标题（index `lessons[].title`）；正文含所属课回链、本地视频 `#t=0`、B 站链接、关系与来源。
- 入口属于小节但不属于知识点：图中 `kind` 为 `课程视频`、`kp_id` 为 `null`，不占 KP 编号；`课程视频/` 下的 md 集合必须与图中 `kind=课程视频` 的 `nodes[].file` 集合完全一致。
- 入口只出现在分章 Canvas 与总目录，不进总 Canvas、不进原生 Graph（`tags` 不含 `知识点`），也不是 Pxx 联动高亮的目标。

### 5B 章节总结（本章思维导图）

每章章末标题为「本章思维导图」的小节固定生成一篇章节总结，放在 `{{VAULT}}/章节总结/`；每章恰好 1 篇，数量 = 章数。

```markdown
---
type: 章节总结
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 章节总结
---

# 第{{c}}章 本章思维导图

> 章节总结 ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]] ｜ B 站：[{{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

## 核心结论

- {{本章思维导图的主要分支/结论，来自该小节转写与画面}}

### 本章思维导图（课件原图）

[[videos/p{{p2}}.mp4#t={{SHOT_SEC}}|{{SHOT_MMSS}}]] · [B 站备用 {{SHOT_MMSS}}]({{URL}}?p={{p}}&t={{SHOT_SEC}})

![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]
> 图：P{{p2}} {{SHOT_MMSS}} —— 第{{c}}章 {{章标题}} 本章思维导图（本地 videos/p{{p2}}.mp4）

## 关系

- **关联**：[[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]]（{{mm:ss}}–{{mm:ss}}，第 {{k}} 个小节）
- B 站：<{{URL}}?p={{p}}&t={{start}}>
```

规则：

- `type` 固定 `章节总结`，`tags` 含 `章节总结` 且**不含** `知识点`（因而不进原生 Graph）；frontmatter 不写 `kp_id`；`chapter` 等于 node 的 `chapter_title`；`lesson` 为 `P{{p2}} {{课标题}}`（与 node 的 `lesson_title` 一致）。
- **课件思维导图截图**：每篇章节总结在「## 核心结论」下嵌入 1 张本章课件思维导图高清截图，写在 `### 本章思维导图（课件原图）` 小节内，格式 `![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]`（`{{MMSS}}` 为截图秒数 `{{SHOT_SEC}}` 的分钟秒），前面一行写该时间点的本地视频 / B 站链接；图片取自该小节真实画面，必须是本章课件思维导图原图、原生 1920×1080，不得拉伸或二次压缩。verify 的 `summary-images` 检查每篇「## 核心结论」到下一个 `## ` 之间的窗口内至少有 1 个 `![[…jpg]]` 图片嵌入，图片可解析且尺寸为 1920×1080，图片总数 ≥ 章节总结数。
- 上述模板中的 `{{SHOT_SEC}}`/`{{SHOT_MMSS}}`/`{{MMSS}}` 为思维导图截图的时间戳（整数秒 / `mm:ss` / 分钟秒）。
- H1 为 `第{{c}}章 本章思维导图`，正文含「本章思维导图」；`## 关系` 用 `[[知识点/...]]` 连接到本章知识点，`## 来源` 含所属课回链与本地视频时间戳链接 `[[videos/p{{p2}}.mp4#t={{start}}|…]]`。
- 图中 `kind` 为 `章节总结`、`kp_id` 为 `null`、`title` 为 `本章思维导图`、`file` 在 `章节总结/`，`start_sec` 为该小节真实秒数（> 0）。每章恰好 1 篇（按章号）；`章节总结/` 下的 md 集合必须与图中 `kind=章节总结` 的 `nodes[].file` 集合完全一致。
- 章节总结只出现在分章 Canvas 末尾的 `章节总结（N 篇）` 分组、`知识地图/知识点总目录.md` 与所属课的 KG-LINKS 中；不进总 Canvas、不进原生 Graph、不作为 Pxx 联动高亮目标。
- `知识点/` 目录下不得出现文件名含「本章思维导图」的笔记；`kind=知识点` 节点的 `title`/`file` 不得含「本章思维导图」。

## 6. 知识点笔记格式

从第 2 节起每小节对应 1 个知识点（章末标题为「本章思维导图」的小节归章节总结，见 5B），放入 `{{VAULT}}/知识点/`；知识点数 = 总小节数 − 课数 − 章节总结数。

```markdown
---
type: 知识点
kp_id: KP{{n3}}
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 知识点
  - {{课程名}}
---

# KP{{n3}} {{知识点标题}}

> 知识ID：**KP{{n3}}** ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]] ｜ B 站：[{{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

## 核心结论

- {{一段定义/结论，必须来自课程转写或画面}}

## 关系

- **前置**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}
- **后续**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}
- **关联**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]]（{{mm:ss}}–{{mm:ss}}，第 {{k}} 个小节）
- B 站：<{{URL}}?p={{p}}&t={{start}}>
```

规则：`type` 固定 `知识点`，`tags` 含 `知识点`（全局 Graph 过滤与 Pxx 联动高亮依赖）；`chapter` 必须等于 node 的 `chapter_title`（即 `第N章 章标题`）；`lesson` 为 `P{{p2}} {{课标题}}`（与 node 的 `lesson_title` 一致）；`kp_id` 按全局小节序号编号（首节入口与章节总结小节留空，编号不连续），`file` 基名以 `kp_id` 开头；`知识点/` 目录下的 md 集合必须与图中 `kind=知识点` 的 `nodes[].file` 集合完全一致，且不得出现文件名含「本章思维导图」的笔记（`kind=知识点` 节点 `title`/`file` 也不得含「本章思维导图」）；从第 2 节起排除章末「本章思维导图」小节；每课至少 1 个知识点（打开课程笔记/课程视频 Pxx 的联动高亮目标非空）。

## 7. knowledge_graph.json 与 Canvas

### 7.1 源图谱 `{{WORK_DIR}}/knowledge_graph.json`

通用格式（脚本不关心具体学科）：

```json
{
  "meta": {
    "title": "{{COURSE_NAME}}",
    "bvid": "{{BV}}",
    "url": "{{URL}}",
    "section_count": 0,
    "node_count": 0,
    "entry_count": 0,
    "summary_count": 0,
    "kp_count": 0,
    "key_count": 0,
    "edge_count": 0,
    "edge_types": {"prerequisite": 0, "follows": 0, "related": 0, "confusable": 0, "application": 0},
    "chapter_rule": "…",
    "entry_rule": "每课第 1 节（startSec=0）为 kind=课程视频 的课程视频入口，kp_id 为 null，不占 KP 编号；文件位于 课程视频/ 目录",
    "summary_rule": "每章章末标题为「本章思维导图」的小节为 kind=章节总结 的章节总结，kp_id 为 null，不占 KP 编号；文件位于 章节总结/ 目录，不进入总地图，也不计入原生 Graph 的知识点过滤",
    "kp_range": "…",
    "total_canvas": "知识地图/00 知识图谱总地图.canvas"
  },
  "chapters": [
    {"id": "ch1", "no": 1, "title": "第1章 {{章标题}}", "theme": "…", "lessons": ["P01", "P02"],
     "entry_count": 0, "summary_count": 0, "kp_count": 0, "node_count": 0, "kp_start": "KP002", "kp_end": "KP015",
     "canvas": "知识地图/第1章 {{章标题}}.canvas"}
  ],
  "nodes": [
    {"id": "p01-s1", "kind": "课程视频", "kp_id": null, "title": "{{课标题}}", "section_title": "{{首节小节标题}}",
     "file": "课程视频/P01 {{课标题}}.md", "lesson": "P01", "lesson_title": "{{课标题}}",
     "section_index": 1, "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 0, "end_sec": 45, "url": "{{URL}}?p=1&t=0",
     "video": "videos/p01.mp4", "local_link": "videos/p01.mp4#t=0"},
    {"id": "p01-s2", "kind": "知识点", "kp_id": "KP002", "title": "…", "section_title": "…",
     "file": "知识点/KP002 标题.md", "lesson": "P01", "lesson_title": "…", "section_index": 2,
     "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 45, "end_sec": 100, "url": "{{URL}}?p=1&t=45",
     "video": "videos/p01.mp4", "local_link": "videos/p01.mp4#t=45"},
    {"id": "p02-s10", "kind": "章节总结", "kp_id": null, "title": "本章思维导图", "section_title": "本章思维导图",
     "file": "章节总结/第1章 本章思维导图.md", "lesson": "P02", "lesson_title": "…",
     "section_index": 10, "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 1070, "end_sec": 1097, "url": "{{URL}}?p=2&t=1070",
     "video": "videos/p02.mp4", "local_link": "videos/p02.mp4#t=1070"}
  ],
  "edges": [
    {"source": "p01-s1", "target": "p01-s2", "type": "follows", "reason": "…"}
  ]
}
```

- 每个 index 小节恰好一个 node：`id` 与 `lesson_index.json` 的 section `id` 相同（`pXX-sN`）；`start_sec`/`end_sec` 必须与 section 一致。
- `kind` 三种取值，由 `build_knowledge_graph.py` 判定：`startSec == 0` → `课程视频`（首节入口，`kp_id: null`，`file` 在 `课程视频/`）；`section.title == "本章思维导图"`（章末小节，`start_sec > 0`）→ `章节总结`（`kp_id: null`、`title: "本章思维导图"`，`file` 在 `章节总结/` 且文件名含 `本章思维导图`）；其余 → `知识点`（`kp_id` 匹配 `^KP\d+$`，`file` 在 `知识点/` 且文件名以 `kp_id` 开头）。旧图谱若无 `kind`，按“全部知识点/小节”兼容处理。
- edge `type` 五选一，`reason` 必填：
  - `prerequisite` 前置 → Canvas 标签「前置」、颜色 `"5"`
  - `follows` 顺承 → 标签「顺承」、无颜色
  - `related` 关联 → 标签「关联」、颜色 `"4"`
  - `confusable` 易混淆 → 标签「易混淆」、颜色 `"1"`
  - `application` 应用 → 标签「应用」、颜色 `"6"`
- 有效性：无自环、无重复 `(source,target,type)`、端点必须存在；每个 node 至少有 1 条边（无孤立点）；至少一条跨课边、一条跨章边；同一对节点可有不同类型边。
- `meta` 计数必须与实际一致：`section_count` = 总小节数，`node_count` = node 数，`entry_count` = `kind=课程视频` 节点数 = 课数，`summary_count` = `kind=章节总结` 节点数 = 章数（`summary_count + entry_count + kp_count == node_count`），`kp_count` = `kind=知识点` 节点数 = 总小节数 − 课数 − 章节总结数，`key_count` = 关键节点数，`edge_count` = edge 数，`edge_types` 与实际各类型计数一致。`meta.summary_rule` 说明章节总结的判定与去向（须含 `章节总结`、`kp_id`、`本章思维导图` 三个子串）。`chapters[]` 的 `entry_count`/`summary_count`/`kp_count`/`node_count`/`kp_start`/`kp_end`（给出时）同样要与本章节点一致（`summary_count` = 本章 `kind=章节总结` 节点数）。每课至少 1 个 `kind=知识点` 节点，且每个知识点/章节总结所属课都有对应入口。
- 关键节点：`meta.key_nodes`（node id 列表）、`chapters[].key` 或节点自身 `key: true`（均可选，取并集）指定总 Canvas 采用的关键节点。**key 只能包含 `kind=知识点` 的真实知识点，绝不能包含课程视频入口或章节总结**（`build_canvases.py` 检测到 key 中有入口/章节总结时打印 WARN 并自动排除，vault 图谱自检也会失败）。三者都缺省时总 Canvas 包含全部 `kind=知识点` 节点（兼容旧图谱时即全部节点）。`chapters[].canvas` 是分章 Canvas 的 vault 相对路径。

### 7.2 Canvas

Obsidian JSON Canvas 1.0：

```json
{
  "nodes": [
    {"id": "group-P01", "type": "group", "x": 0, "y": 0, "width": 520, "height": 420, "label": "P01 导论（1 个课程视频 + 2 个知识点）", "color": "5"},
    {"id": "p01-s1", "type": "text", "x": 40, "y": 70, "width": 440, "height": 180,
     "text": "**P01 导论**\n\n[[课程视频/P01 导论|P01 导论]]\n\n### 核心结论\n\n- …"},
    {"id": "p01-s2", "type": "text", "x": 40, "y": 280, "width": 440, "height": 180,
     "text": "**KP002 标题**\n\n[[知识点/KP002 标题|KP002 标题]]\n\n### 核心结论\n\n- …\n- …"}
  ],
  "edges": [
    {"id": "e-001", "fromNode": "p01-s1", "fromSide": "right", "toNode": "p01-s2", "toSide": "left",
     "fromEnd": "none", "toEnd": "arrow", "label": "顺承"}
  ]
}
```

- 0.4.0 起 Canvas 只用 `text`（原生文本卡）和 `group` 节点，**不使用 `file` 节点，也没有跳转按钮或跳转脚本**：点击文本卡里的紫色 Wiki 链接即可在 Obsidian 内打开对应笔记。
- 文本卡格式（`build_canvases.py` 生成）：
  - 标题行 `**{卡片标题}**`（课程视频入口/知识点用节点 `title`，章节总结用 `第{章号}章 章节总结`），空行后一行 `[[{nodes[].file 去 .md}|{笔记基名}]]`，空行后 `### 核心结论`，再逐条 `- {结论}`（结论优先取节点自带 `bullets`/`summary`，否则从 vault 里该笔记的 `## 核心结论` 节读取，最后回退到节点标题/所属课/章信息，保证至少 1 条）。
  - 卡宽固定 440；卡高按文本字符数估算（中文全角按字号、半角按 0.56 倍字号，行高 26、块间距 10、安全系数 1.15）后取整到 10 的倍数，并夹在 180–900 之间，保证卡内文字不被裁切。
  - 卡节点：`{"id": node id, "type": "text", "text": "…", "x": …, "y": …, "width": 440, "height": …}`，id 即 node id（如 `p01-s1`）；卡片之间上下间距 30，卡片全部落在所属分组框内。
- `build_canvases.py` 布局：
  - 分章 Canvas：放本章全部节点（课程视频入口 + 知识点，入口排在知识点前）。按课分组，组宽 520（= 440 + 2×40），列步长 640（组间留 120），组 `y = 0`，卡 `x = 组x + 40`、`y` 从 70 起逐卡 `+= 卡高 + 30`，组高 = 最后一张卡底边 + 30；group label `Pxx 课标题（m 个课程视频 + n 个知识点）`（本章无入口时为 `Pxx 课标题（n 个知识点）`）。章末章节总结在全部课分组之后单独成组：列位置按 640 顺延，组 id `group-summary-{{章id}}`、label `章节总结（N 篇）`、组宽 520、组高按卡计算。组色按章取 `GROUP_COLORS` 同色。
  - 总 Canvas：只放关键节点（`meta.key_nodes` / `chapters[].key` / 节点 `key: true`，课程视频入口与章节总结自动排除）；没有 key 信息时放全部 `kind=知识点` 节点。按章分组，组宽 520、列步长 660（组间留 140），组 `y = 0`，组高按卡计算（`y` 从 70 起逐卡 `+= 卡高 + 30`）；group label 两行：有关键节点时 `章标题\nP01–P02 · n 个关键知识点`（只有一章或单课模式为 `n 个知识点`）；组色按章序取 `GROUP_COLORS`。
  - 边只画两端都在本画布内的；同一列按目标 y 在上/下选 `top`/`bottom`，跨列按 x 选 `right`/`left`；`fromEnd: "none"`、`toEnd: "arrow"`；边标签为五类中文关系（前提/关联/易混/应用/顺承），颜色见 `EDGE_STYLE`。
  - 调色板 `GROUP_COLORS = ["5","3","4","2","6","1"]` 按章循环。
  - 写盘前自检：`file` 节点数必须为 0，否则报错中止；`--vault` 时额外校验每个 `nodes[].file` 在 vault 中存在。
- 覆盖保护：输出目录写入 `.canvas_manifest.json`；只覆盖由本生成器写入且内容未被人为改动的文件，否则拒绝并打印 `REFUSE`（`--force` 可强制）。不会删除非本生成器文件。

### 7.3 vault 图谱 `{{VAULT}}/知识地图/knowledge_graph.json`

`prepare_vault_graph.py --graph <源图谱> --vault <vault>` 在 Canvas 生成之后运行，产出供工具读取的 vault 图谱：

- `meta` = 源 `meta` 全部字段 + `vault_layout: {"generated_by": "prepare_vault_graph.py", "note": "…"}`。
- `chapters` = 源 `chapters` 原样。
- `nodes` = 源 node 全部字段 +：
  - 分章坐标 `x`、`y`、`width`、`height`（取自该章 Canvas 中 id 等于节点 id 的**文本卡**；默认 width 440 / height 180）；
  - `key`（bool）：该节点 id 出现在总 Canvas 的**文本卡 id 集合**中则为 `true`，否则 `false`；
  - `overview: {x, y, width, height}`：仅 `key: true` 的节点有，取自总 Canvas 中 id 等于节点 id 的文本卡（默认 width 440 / height 180）。
- `edges` = 源 `edges` 原样（`source/target/type/reason`）。
- Canvas 读取规则：`prepare_vault_graph.py` 只读 `type == "text"` 的卡片节点；遇到 `type == "file"` 节点直接报错（`Canvas 仍含 file 节点`），0.4.0 的 Canvas 不得再有文件节点。
- 自检：全部节点有分章坐标（含 `kind=章节总结` 节点，其 `key: false`）；`key` 节点集合 == 总 Canvas 文本卡 id 集合；`key` 节点全为 `kind=知识点`（含课程视频入口或章节总结即失败）；`overview` 与总 Canvas 文本卡坐标一致；所有 `nodes[].file` 在 vault 内存在（含 `课程视频/`、`章节总结/`）；不写死节点/边/关键节点数量。
- 覆盖保护：目标文件已存在且 `meta.vault_layout.generated_by` 不是 `prepare_vault_graph.py` 时拒绝写入并退出 2；`--force` 才覆盖。
- 源图谱（`{{WORK_DIR}}/knowledge_graph.json`）保留在 vault 外，不随 vault 分发。

## 8. 总览、附录与说明文档

- `00 课程总览.md`：课程标题、BV、时长、课数、小节数、截图数、课程视频入口数、章节总结数、知识点数；`<!-- KG-MAP-START -->` 块写“知识地图”入口：课程视频入口数 + 章节总结数 + 知识点数、总目录、知识图谱使用说明、总 Canvas（关键节点数）与每章分章 Canvas 链接（含章节总结数/入口数与知识点数）；课程列表每课首条 `00:00` 显示真实视频标题。**总览不放内嵌图谱块**。
- `知识地图/知识点总目录.md`：按实际章数、按课列出每章的课程视频入口、全部 `[[知识点/...]]` 与 `[[章节总结/...]]`（章末单列），带出处时间与一句话摘要；三类笔记都必须被它链接。
- `附录/` 至少一篇 md（如逐 P 索引表：课号、标题、时长、起止时间、知识点数、链接；建议 2 篇以上）。
- `截图手写与图谱使用说明.md`：必须写明 `study-notes-enhanced` 0.6.0 启用方式；严格阅读模式截图手写（仅阅读模式挂载，编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；Apple Pencil 书写、手指滚动、图片不放大、工具栏/擦除/撤销/清空、粗细滑杆 2–24 默认 8 只对新笔迹生效、顺滑笔锋、**书写区默认闭合（默认扩展高度 0）、需要时拖调节杆下拉扩白 0–6000、旧高度保留**、旧笔迹兼容）、手写主动扫描与点击捕获兜底、命令面板「重新扫描截图手写」、Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具（仅 Apple Pencil `pointerType=pen`，横向位移 ≥24px 且横向/纵向比 ≥1.4 的有效横滑都在当前画笔/擦除间反复切换，切换后 300ms 冷却，起笔后移出按钮仍跟踪，不产生笔迹，手指滑动不触发；手指轻点按 0.6.0 规则反复切换（默认开启、单击立即切换、可关闭或改为双击约 0.3 秒窗口、超时按原按钮选择不切换当前工具）、Apple Pencil 与鼠标点击按原按钮选择；清空按钮默认隐藏（`display:none` + `.sn-hw-clear-hidden`），可在设置开启；设置入口为 Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」，工具栏无齿轮、不依赖 AI）、`手写批注/` JSON 命名与字段（`penWidth` 与点第三项 `widthFactor`）及备份恢复；章节总结三种小节级笔记的读法与计数，**章节总结「核心结论」下含本章课件思维导图截图（1920×1080，Video Notes 新增截图）**；知识地图跳转（左侧文件列表 → 知识地图 → 总 Canvas / 分章 Canvas，Canvas 为原生文本卡，点击卡内紫色 Wiki 链接直接打开笔记，每卡有「核心结论」，iPad 待实测）；原生全局 Graph 的 Pxx 联动高亮（打开课程笔记 Pxx 或课程视频 Pxx 高亮本课全部知识点，多篇并集、关闭恢复、内部 renderer 检测、iPad 待实测）；`.obsidian/graph.json` 过滤 `tag:#知识点`；完全离线、无内嵌图谱、iPad 待实测项（可点名 Scribble 关闭）；Apple Pencil 笔杆双击未实现（官方需 `UIPencilInteraction`，Excalidraw 实测网页无对应事件，Obsidian 无桥接，不得写成已支持）；不得残留 `0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`0.4.2`、`0.5.0`、`0.5.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写` 等旧文案。
- `知识地图/知识图谱使用说明.md`：五类边含义与颜色；分章 Canvas（课程视频入口 + 知识点 + 章末章节总结分组）与总 Canvas（仅关键知识点）的区别与读法；Canvas 文本卡读法（加粗短标题、紫色 Wiki 链接、`核心结论`、带类型关系边）；`knowledge_graph.json` 字段（`kind` 三种取值/`kp_id`/`key`/坐标/`overview`/`vault_layout`/`summary_count`/`summary_rule`）与 `prepare_vault_graph.py`；写入边界与构建统计；如何跳到知识点和视频（点击文本卡内紫色 Wiki 链接）；原生 Graph 的 Pxx 联动并集高亮（课程视频入口与章节总结不进原生 Graph）；插件 0.6.0 的严格阅读模式截图手写摘要（仅阅读模式挂载，编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；书写区默认闭合、需要时下拉扩白、Apple Pencil 画笔/擦除按钮任意方向滑动切工具、手指轻点画笔/擦除按钮反复切换（默认开启、可关闭或改为双击约 0.3 秒窗口）、清空按钮默认隐藏可开启、设置入口（设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」）、旧高度保留、章节总结「核心结论」下的课件思维导图截图 1920×1080）；0.6.0。
- `插件说明/Video Notes 插件说明.md`：来源、版本、AGPL-3.0-or-later、`isDesktopOnly=false`、本地视频时间戳用法。
- `使用说明.md`：打开 vault、启用 Video Notes 与 study-notes-enhanced 0.6.0、点按时间戳、截图来源与时间戳规则、课程视频入口/章节总结/知识点计数、章节总结「核心结论」下含本章课件思维导图截图（1920×1080）、知识地图入口与 Canvas 文本卡（点击紫色 Wiki 链接跳转）、仅阅读模式手写（编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；笔尖粗细与笔锋、0.6.0 起保留 Apple Pencil 在画笔/擦除按钮上任意方向滑动切换工具（仅 Apple Pencil），并支持手指轻点画笔/擦除按钮反复切换（默认开启、单击立即切换、可关闭或改为双击约 0.3 秒窗口）、清空按钮默认隐藏（可在 Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」开启，工具栏无齿轮、不依赖 AI）、书写区默认闭合、需要时下拉扩白、旧高度保留）、Pxx 联动并集高亮、iPad 导入与实测状态；可选联网 `study-ai-assistant` 0.7.1（把 `assets/study-ai-assistant/` 的 manifest.json、main.js、styles.css 复制到 `.obsidian/plugins/study-ai-assistant/` 并启用，需 Obsidian ≥1.11.4；设置弹框按服务商（OpenAI / Kimi / DeepSeek）→ 模型 → API Key 快速设置，Base URL、模型 ID 与允许不安全 HTTP 在独立「高级设置」弹框中调整，Key 只存 `secretStorage` / 系统 Keychain 且掩码显示；模型标明支持截图/仅文字，DeepSeek Flash 支持截图、DeepSeek V4 Pro 仅文字且带截图发送前会阻止并提示，自定义模型不校验截图兼容性；截图仅在点击发送后上传，全屏为可见视口的页面渲染而非系统原生截图；SnapDOM 单一路径（`@zumer/snapdom` 3.11.1，0.6.0 起捕获目标为 `.app-container` → `.workspace` → `body`，clip 为目标 rect 加 `scrollX/scrollY` 换算后与可见视口的实际可见交集、无有效目标或无交集回退视口，fast: true、排除助手 UI）、不主动切换阅读/编辑模式，无双重渲染与兼容回退，有可见内容时检测单色/透明白图并在首次空白等两帧后于同一结果重试一次 toCanvas、两次空白报错且不作为附件，失败只返回脱敏错误，0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 warning code）的任何提示（面板警告条、框选工具栏说明、截图后 Notice 均已移除），真实错误（捕获失败、两次空白、导入失败、裁剪失败、请求失败与配置/发送拦截）仍提示，只编码最终画布；截图清晰度可选「快速」（默认，保持上限）或「原分辨率」（设备真实像素倍率、不套上限也不人为放大、可能更占内存，导入同样保留原图不缩小；示例 2732×2048，聊天展示可能压缩，DeepSeek 官方 vision 服务端会自动调整到约 1300×1300、每张约 1024 tokens，不保证提高 DeepSeek 识别效果，仍按设置生成原图）；框选前不再隐藏助手界面、不再等待绘制帧，背景 `decode()` 成功后才显示遮罩并复用同一张图片（失败不显示遮罩）；工具行新增「导入图片」按钮（PNG/JPEG/WebP，单张 ≤32MB，默认「快速」下解码后超 `maxSide: 2560` / `maxPixels: 4500000` 等比缩小，作为待发送附件，不自动上传、不写 vault，可先用 iPad 系统截屏并在相册裁剪）；会话默认仅内存、不写笔记；输入区位于消息列表上方，按 Enter（桌面端/iPad 屏幕键盘/外接键盘）发送，Shift/Alt+Enter 换行，输入法组合输入期间不发送；请求失败时错误框高对比且可选中换行并弹出 8 秒脱敏 Notice（API Key 替换为 [已隐藏]），HTTP 402 提示余额不足；左右面板可从内侧边缘朝外全程跟手滑动收起（无位移上限），最近约 120ms 速度中位数 ≥0.45 px/ms 的快速轻扫或滑动足够距离即收起，剩余距离动画结束后再隐藏；发送失败根因尚未确认，只让错误可见，不得写成已修复 API；Apple Pencil 笔杆双击未实现，不得写成已支持；iPad 交互、全程跟手滑动与快速轻扫收起手感、SnapDOM 截图保真、.app-container 捕获与可见交集裁剪、导入图片（相册/文件选择与大图缩小）、截图清晰度（原分辨率内存/耗时）、框选前无黑屏与失败不显示遮罩、空白重试效果与主线程耗时及真实 API 待实测）。

## 9. 校验口径（verify_learning_vault.py）

校验以 index 的**实际课数/小节数/章数**为准，不写死课程数量、文件名、BV 或节点数：

1. index 自洽（p 连续、时长合计、sections 覆盖 0..durationSec 且连续、screenshot 落在 section 内且文件名时间与 sec 一致）。
2. 每课：`videos/pNN.mp4` 存在、MP4 可解析、分辨率 ≥ 1920×1080（低于默认值需显式 `--allow-lower-resolution`，高于预期只报告）、时长误差 ≤ `--duration-tolerance`（默认 2s）。
3. 每课笔记：存在、含所有 section 本地链接 + B 站备用链接、所有截图嵌入 + 时间戳；首节 `00:00` 标题行含该 P 真实视频标题（index `lessons[].title`）。全 vault 内**内嵌图谱标记数与内嵌图谱代码块数均为 0**（课程笔记、00 总览、说明文档都不得出现）。
4. 每张截图存在且图片原始尺寸 1920×1080。
5. 课程视频入口：`课程视频/*.md` 数量 == 课数；每篇 frontmatter `type == "课程视频"`、`tags` 含 `课程视频`、H1 含对应课的真实视频标题；`课程视频/` 集合 == 图中 `kind=课程视频` 节点 `file` 集合。
6. 章节总结：`章节总结/*.md` 数量 == 章数且每章恰好 1 篇；集合 == 图中 `kind=章节总结` 节点 `file` 集合；每篇 frontmatter `type == "章节总结"`、`tags` 含 `章节总结` 且不含 `知识点`、无 `kp_id`、`chapter`/`lesson` 与节点一致，正文含「本章思维导图」与本地视频时间戳链接，并被知识点总目录链接；对应节点 `kp_id` 为 `null`、`title` 为 `本章思维导图`、`start_sec > 0`、`file` 在 `章节总结/`；每章 `chapters[].summary_count`（若给出）== 本章章节总结数；`meta.summary_count`（若给出）== 章节总结节点数且 `summary_count + entry_count + kp_count == node_count`；`meta.summary_rule`（若给出）含 `章节总结`/`kp_id`/`本章思维导图`；每篇章节总结在「## 核心结论」到下一个 `## ` 之间的窗口内至少有 1 张 `![[…jpg]]` 图片嵌入（`summary-images` 类），图片可解析且尺寸为 1920×1080，每篇至少 1 张、总数 ≥ 章节总结数。
7. 知识点：`知识点/*.md` 数量 == 总小节数 − 课数 − 章节总结数；集合 == 图中 `kind=知识点` 节点 `file` 集合；每篇 frontmatter 的 `type`/`kp_id`/`chapter`/`lesson` 与对应节点一致；`知识点/` 不得出现文件名含「本章思维导图」的笔记，知识点节点 `title`/`file` 不得含「本章思维导图」；每课至少 1 个知识点，且知识点/章节总结所属课都有入口。
8. 说明文档：`截图手写与图谱使用说明.md` 存在且含关键说明（手写批注、阅读模式、编辑模式、调节杆、`graph.json`、`study-notes-enhanced`、`0.6.0`、`iPad`、知识地图、Canvas、文本卡、Wiki、核心结论、高亮、`tag:#知识点`、章节总结、重新扫描截图手写、粗细、笔锋、旧笔迹、Pxx、并集、`默认`、`下拉`、`旧高度`、`思维导图`）；`知识地图/知识图谱使用说明.md` 存在且含关键说明（`knowledge_graph.json`、Canvas、文本卡、Wiki、核心结论、`0.6.0`、`tag:#知识点`、高亮、课程视频、知识点、章节总结、笔尖、Pxx、并集、阅读模式、编辑模式、`默认`、`思维导图`）；`使用说明.md` 存在且含关键说明（`study-notes-enhanced`、`0.6.0`、章节总结、文本卡、Wiki、核心结论、笔尖、笔锋、Pxx、并集、阅读模式、编辑模式、`默认`、`下拉`、`旧高度`、`思维导图`）；`00 课程总览.md` 含成对 `KG-MAP` 标记、知识地图块与总 Canvas / 分章 Canvas / 全部课程笔记 / 总目录链接，且不含 `study-graph` 代码块；四份文档（总览、使用说明、两份图谱/手写说明）均不得残留旧文案：`0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`0.4.2`、`0.5.0`、`0.5.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写`（其中先剔除 `study-ai-assistant` 现行版本（0.7.1）引用再判旧文案；旧 AI 版本如 `study-ai-assistant 0.2.0` 与其他 `0.2.0` 仍判旧文案；注意 `study-ai-assistant` 后 16 字符内出现 `0.7.1` 才会被视为现行 AI 版本引用；单独写 `0.5.0` 或写 `study-notes-enhanced 0.5.0` 仍判旧文案；1.5.1 起两插件同为 0.5.1，1.6.0 起 `study-notes-enhanced` 为 0.5.1、`study-ai-assistant` 为 0.6.0，1.7.0 起 `study-ai-assistant` 为 0.7.0、1.7.1 起为 0.7.1，1.8.0 起 `study-notes-enhanced` 为 0.6.0、`study-ai-assistant` 仍为 0.7.1，`0.5.0`、`0.5.1` 与 `0.4.2` 已列入旧文案）。
9. 图谱：节点 id 集合 == index 全部 section id 且每个 section 恰好一个节点；`kind` ∈ {课程视频, 知识点, 章节总结}（旧图无 `kind` 按知识点兼容）；入口 `kp_id` 为 `null` 且 `file` 在 `课程视频/`；章节总结 `kp_id` 为 `null`、`title == "本章思维导图"`、`start_sec > 0`、`file` 在 `章节总结/`；知识点 `kp_id` 匹配 `^KP\d+$` 且 `file` 在 `知识点/`、基名以 `kp_id` 开头；frontmatter `type`/`chapter`/`lesson`/`kp_id` 与节点一致；`meta` 与 `chapters[]` 计数字段（`section_count`/`node_count`/`entry_count`/`summary_count`/`kp_count`/`key_count`/`edge_count`/`edge_types`、章内 `entry_count`/`summary_count`/`kp_count`/`node_count`/`kp_start`/`kp_end`）与实际一致；节点 `kind` 按 `start_sec == 0` → 课程视频、`section_title == "本章思维导图"` → 章节总结、其余 → 知识点判定；边类型与理由、无孤立、跨课跨章、无自环/重复。
10. vault 图谱：`知识地图/knowledge_graph.json` 存在且与源图谱一致（节点 id 集合、各节点源字段与 `kind`/`kp_id`/`file`、边多重集、chapters、`meta` 源字段；`meta.vault_layout.generated_by == "prepare_vault_graph.py"`）；每个节点（含 `kind=章节总结`）有有限数值 `x/y/width/height`；`key` 为 bool 且 `key: true` 节点全为 `kind=知识点`（不得为课程视频入口或章节总结）；`key: true` 节点有数值 `overview` 且 `(x,y,width,height)` 等于总 Canvas 中 id 相同文本卡的坐标；`key: true` 节点 id 集合等于总 Canvas 文本卡 id 集合；所有节点 `file` 在 vault 存在；`.obsidian/graph.json` 的 `search == "tag:#知识点"`、`showAttachments == false`、`showTags == false`、`hideUnresolved == true`、`showOrphans == true`、`showArrow == true`。
11. Canvas：所有 `.canvas` 可解析、结构合法、边端点存在；节点类型只允许 `text` 与 `group`，**`file` 节点数为 0**；文本卡须有 id、有限数值 `x/y/width/height`、非空 `text`，宽 440、高 180–900，文本内恰含 1 个可解析 wikilink（目标笔记存在，等于该 id 对应节点的 `file`），含 `### 核心结论` 且其后至少 1 条 `- ` 条目，不含 frontmatter/`## 关系`/`## 来源`；卡片两两不重叠、group 两两不重叠、每张卡落在其所属 group 内；每章分章 Canvas 存在且文本卡 id 集合恰等于本章全部节点（课程视频入口 + 知识点 + 章节总结），有章节总结的章须有 label 含「章节总结」的 group；总 Canvas 存在，文本卡 id 集合恰等于关键节点 id 集合（关键节点取 `meta.key_nodes` / `chapters[].key`，其次 vault 图谱 `key: true` 节点；key 全为知识点、不含入口/章节总结）；都有分组与边。
12. 手写批注：`手写批注/` 不存在时通过（首次书写后才生成）；存在时逐个 `*.json` 校验可解析、`version == 1`、`image` 非空字符串、`imageHeight` 正数、`extraHeight` 在 0–6000（0.4.1 起缺省为 0，旧 JSON 的值原样保留）、`strokes` 为数组且每笔 `color` ∈ {black, red, blue, #hex}、`width` 1–40、`penWidth`（若有）为 2–24 整数、`points` 非空且每点为有限数值 `[x, y]` 或 `[x, y, widthFactor]`（x ∈ [0, 2000]，y ∈ [0, 40000]；`widthFactor` ∈ [0.2, 2.5]，缺省按 1；兼容旧版仅 `[x, y]` 的笔迹）。
13. 总览、知识点总目录、附录存在并链接完整（总目录须链接全部课程视频入口、知识点与章节总结）。
14. 全量链接扫描：遍历 vault 真实 md（跳过隐藏目录与嵌套 vault），剔除代码块/行内代码后检查 wikilink、本地 md 链接、视频时间戳 `#t=` 与 `?p=&t=`，坏链数为 0。
15. 插件：`video-notes`、`study-notes-enhanced` 与 `study-ai-assistant` 的 manifest 存在且 `isDesktopOnly == false`、`id` 正确；`video-notes` 需 `main.js`/`styles.css`/`LICENSE`；`study-notes-enhanced` 需 `main.js`/`styles.css`、`version == "0.6.0"`、`minAppVersion` 为非空字符串，且 `main.js` 含 `知识地图/knowledge_graph.json`、`重新扫描截图手写`、`penWidth`、`sanitizePenWidth`、`taperStrokePoints`、`sn-hw-width`、`DEFAULT_EXTRA_HEIGHT = 0`、`isInEditorContext`、`contenteditable`、`fingerClickToggle`、`touchTrigger`、`TOOL_TOUCH_DOUBLE_DELAY_MS`、`showClearButton`、`HwSettingTab`、`打开手写设置`（Pxx 联动高亮、手写重扫、笔尖粗细与顺滑笔锋、默认闭合、编辑区祖先统一拒绝、手写层隔离的结构保证），且不含 `expectLivePreview`，且不含 `CanvasFileNavigator`、`sn-canvas-open-btn`、`openFile`，`styles.css` 含 `sn-hw-clear-hidden` 且不含 `.sn-canvas-open-btn`；`study-ai-assistant` 需 `main.js`/`styles.css`、`version == "0.7.1"`、`minAppVersion` 为非空字符串，manifest 不含 `apiKey`/`api_key`/`secret`/`secretKey`/`token` 等密钥字段，且 `main.js` 含 `chat/completions`、`requestUrl`、`secretStorage`、`MarkdownRenderer`、`data:image`、`snapdom`、`excludeMode`、`data-saia-root`、`maxSide`，且不内嵌 `sk-...` API Key；`community-plugins.json` 启用三者。

任一类失败都会打印 `[FAIL] 类别: 细节`，最终输出 `RESULT: FAIL` 并以非零码退出。

## 4.8 手写触摸事件修正（0.6.1）

0.6.1 保留 0.6.0 的全部设置和默认值，仅修正手指事件入口：在 `pointerup` 直接处理 `pointerType=touch`，校验起笔按钮、同一 pointerId 和不超过 12px 的点击位移，再执行 single/double 决策。随后合成的 click 由按按钮和 600ms 时间窗的一次性守卫消费，避免 iPad 鼠标化 click 导致不切换或重复切换。滚动、跨按钮、取消、销毁、迟到 timer 和设置变更均需清理；手写测试为 1487 项断言，iPad 真机待验收。verify 的 SNE 版本为 0.6.1，AI 仍为 0.7.1。

## 4.9 默认笔尖粗细（0.7.0）

SNE 0.7.0 的原生设置页和 fallback 均新增“默认笔尖粗细”滑杆：2–24、步长 1、默认 8，设置键为 `defaultPenWidth`。已有批注文件的 `penWidth` 优先于默认值；新图/无记录图片使用默认值；当前打开组件不被修改。旧 JSON 格式不变，手写测试共 1585 项断言。verify 的 SNE 版本与文档版本为 0.7.0，AI 保持 0.7.1；`main.js` 需含 `defaultPenWidth`，说明文档需写清默认值、范围、入口和已有批注优先规则。

## 4.10 空白手写板默认粗细（0.7.1）

SNE 0.7.1 的优先级为：`strokes.length > 0` 时保留该图 `ann.penWidth`；无笔迹时使用 `defaultPenWidth`，不论以前是否打开或已有空批注/缓存。当前空板且无活动笔画/指针时立即更新滑杆；有笔迹或书写中不变。撤销到零笔、清空和擦掉最后一笔后恢复默认。同步设置本身不强制写旧文件。手写测试共 1604 项断言，verify 的 SNE 文档版本为 0.7.1。

## 10.1 登录与 Skill 别名（1.10.0）

- `bov` / `BOV` 是 `bilibili-obsidian-video-notes` 的正式 Skill 别名，写入 frontmatter description、触发词和 `metadata.aliases`；陌生环境安装后即可使用“用 bov 生成笔记”。插件内部 ID 不变。
- 引擎为 `bilibili-video` 0.2.0。高清访问按用户授权使用浏览器已有 Cookie，失败时用 `scripts/bilibili_access.py login {{BV}} --wait` 或 `qr --wait` 备用登录，再使用私有凭据文件重试。Cookie 不进 vault/仓库/日志；源不足 1080p 时如实记录实际高度。
