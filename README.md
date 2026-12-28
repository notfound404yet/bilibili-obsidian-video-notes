# bilibili-obsidian-video-notes

把 B 站分 P 课程制作成可在 Obsidian / iPad 使用的完整学习笔记库：逐课笔记、原生 1080p 视频、真实画面截图、时间戳跳转、截图手写批注、知识点关系图谱和 Canvas 知识地图，以及可选的联网 AI 学习助手（悬浮球/侧栏聊天）。

当前版本：Skill **1.10.0** ｜ Study Notes Enhanced **0.7.1** ｜ Study AI Assistant **0.7.1** ｜ bilibili-video **0.2.0**

Skill 别名：**`bov`** / **`BOV`**（正式别名，等价于 `bilibili-obsidian-video-notes`；写在 `SKILL.md` frontmatter 的 `description` 开头、触发词与 `metadata.aliases` 中，安装后重新加载 Kimi Code 即可识别）。

## 差异化

许多视频笔记工具停留在字幕转写和 Markdown 摘要。本项目进一步连接三层体验：以口播与真实视频帧构建多模态证据，以时间戳视频和 Apple Pencil 批注支持主动学习，再以知识点关系、Canvas 和章节思维导图组织长期复习。它尤其适合公式、图表和板书密集型课程。

## 功能

- 下载 B 站分 P 视频，优先原生 1080p，不用低清放大冒充高清；浏览器已有 B 站 Cookie 优先，浏览器不可用时可改用二维码登录，Cookie 不写入仓库或课程 vault。
- 结合语音转写和真实画面整理逐课笔记，所有截图带视频时间戳。
- 输出 Obsidian vault 和 ZIP，视频可离线播放。
- Video Notes 本地视频时间戳链接，并保留 B 站备用链接。
- Study Notes Enhanced：
  - 阅读模式截图手写；
  - 笔尖粗细 2–24、压感/速度笔锋和平滑曲线；
  - 默认收起空白区，需要时下拉扩白；
  - 笔迹和高度按图保存为 JSON；
  - 打开课程 Pxx 或 KP 时，原生关系图谱联动高亮相关知识点；
  - 手指轻点画笔/擦除按钮反复切换工具：仅手指触摸（`pointerType=touch`），默认开启，默认单击立即切换；可在插件设置关闭以恢复「点哪个用哪个」，或改为双击（第一次等待约 0.3 秒，窗口内再点只切换一次，超时按原按钮选择、不切换当前工具）；Apple Pencil 与鼠标点击不受影响；
  - 清空按钮默认隐藏（「显示清空按钮」默认关闭），需要时在插件设置中开启；
  - 手写设置入口：Obsidian 设置 → 第三方插件 → Study Notes Enhanced（原生设置页），或命令面板「打开手写设置」；工具栏没有齿轮按钮，不依赖 AI；0.7.0 起可设置默认笔尖粗细（2–24，默认 8；已有批注保留上次粗细）。
  - Apple Pencil 在画笔/擦除按钮上任意方向滑动快速切换工具：仅 Apple Pencil，在画笔/擦除按钮上起笔后任意方向的有效横向滑动（阈值 24px 且横向至少为纵向的 1.4 倍）都在当前画笔/擦除之间反复切换，切换后 300ms 冷却；移出按钮仍跟踪、不产生笔迹，手指滑动不触发；手指轻点按钮按 0.6.0 规则反复切换；0.6.1 改为在触摸 `pointerup` 直接判定并吞掉随后合成的 click，修复 iPad 把 click 转成鼠标事件后不切换的问题。
- Study AI Assistant（可选联网，独立于离线插件）：
  - AI 悬浮球与侧栏聊天面板，悬浮球可拖动、吸附左右边缘并避让侧栏；
  - 快速设置：按服务商（OpenAI / Kimi / DeepSeek）→ 模型 → API Key 填写，切换服务商自动带入对应 Base URL 与默认模型；
  - 模型下拉标注「支持截图 / 仅文字」：DeepSeek Flash 支持截图，DeepSeek V4 Pro 仅文字，带截图发送会在发请求前被阻止并提示；
  - Base URL、模型 ID 与允许不安全 HTTP 收在独立「高级设置」弹框，仍支持自定义接口与自定义模型；旧版 0.1.0 设置自动迁移；
  - 全屏截图与框选截图（SnapDOM 页面渲染，仅当前可见视口），仅在点击发送后上传；
  - API Key 存入设备安全存储 `secretStorage` / 系统 Keychain，设置弹框掩码显示，全屏/框选截图按钮可分别隐藏，不写入 `data.json`、笔记或日志；
  - 回答使用 `MarkdownRenderer` 渲染，支持公式、表格与代码块；
  - 会话默认仅保存在内存中，新对话清空上下文；
  - 输入区位于消息列表上方（标题栏 → 输入区 → 附件预览 → 错误 → 消息列表），长对话时无需下滑找输入框；
  - 请求失败时错误框使用高对比配色、可选中并自动换行，同时在界面右下角弹出 8 秒 Obsidian Notice，内容为同一条脱敏后的失败原因（API Key 替换为 `[已隐藏]`，请求头与请求体不写日志）；
  - 服务商返回 HTTP 402 时提示「账户余额不足（HTTP 402），请到服务商控制台充值后重试」；
  - 左右面板可从面板内侧边缘朝外滑动收起：识别区为内侧边缘 34px，拖动全程跟手且只允许向外、无位移上限，交互元素、纵向滚动与文字选择不触发；松手时按最近约 120ms 的滑动速度中位数判断，朝外横向速度 ≥0.45 px/ms 的快速轻扫或滑够距离（≥64px 且以横向为主）即收起，从实际位置动画滑出视口后再关闭，已在屏幕外则直接收尾，草稿与附件保留。
- 课程视频入口、实际知识点、章节总结分开组织。
- 章节总结包含对应课件思维导图高清截图。
- 总 Canvas + 分章 Canvas，使用精简文本卡：知识 ID、Wiki 链接和核心结论。

## 使用边界

当前发布的是 **Kimi Code 版 Agent Skill**，不是所有 AI 都能直接运行。普通聊天 AI 可以把本仓库当作提示词参考，但要真正下载视频、执行脚本和生成 vault，需要编程 Agent 环境。

需要：

- Kimi Code CLI 及兼容的子代理环境；
- `bilibili-video` 子代理或自行适配的视频下载流程；
- 可用的模型与子代理配置（当前编排使用 `deepseek/deepseek-flash`）；
- Python 3、Node.js、FFmpeg/ffprobe、yt-dlp；
- faster-whisper 或兼容的语音转写环境；
- Obsidian 桌面端或 iPad 版；
- 首次运行时联网下载视频与 Video Notes 插件；
- 使用 Study AI Assistant 时自备支持图片输入的 OpenAI 兼容接口与 API Key（仅在点击发送时联网）。

Sense Now 是**可选的视频索引支持**，不是基础流程的强制依赖。没有 Sense Now 时，可使用 B 站接口、FFmpeg 和 faster-whisper。

## 安装

### 下载完整 ZIP（推荐）

从 [GitHub Releases](https://github.com/notfound404yet/bilibili-obsidian-video-notes/releases/latest) 下载 `bilibili-obsidian-video-notes.zip`。一个 ZIP 已包含视频理解引擎、学习笔记 Skill、Study Notes Enhanced 手写插件和 Study AI Assistant 悬浮球，无需分别下载插件。解压后按下面步骤安装。

### 使用 Git 克隆

将本仓库克隆到你的 Skill 目录：

```bash
git clone https://github.com/notfound404yet/bilibili-obsidian-video-notes.git "$HOME/.agents/skills/bilibili-obsidian-video-notes"
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/scripts/install.mjs"
```

**不需要 Git Submodule**。本仓库已经同时包含视频理解引擎、学习笔记 Skill、手写插件和 AI 助手插件，普通 `git clone` 即可获得全部组件。

安装视频理解子代理并检查运行环境：

```bash
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/vendor/bilibili-video/scripts/install-kimi.mjs"
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/vendor/bilibili-video/kimi/video-index.mjs" doctor
```

Windows 常见位置：

```text
C:\Users\<你的用户名>\.agents\skills\bilibili-obsidian-video-notes
```

重新加载 Kimi Code，使 Skill 出现在可用列表中。

## 调用

直接对 Kimi Code 说：

> 用 bov 生成笔记：把 BVxxxxxxxxx 做成 Obsidian 学习笔记，输出到 /path/to/某课程_视频笔记，课程名写某课程

也可以写 Skill 全名，效果相同：

> 用 bilibili-obsidian-video-notes 把 BVxxxxxxxxx 做成 Obsidian 学习笔记，输出到 /path/to/某课程_视频笔记，课程名写某课程

`bov` / `BOV` 是正式别名，无需安装本机 AGENTS.md：Skill 加载器从 `SKILL.md` frontmatter 的 `description`（开头与触发词）和 `metadata.aliases` 识别「用 bov 生成笔记」「拿 bov 做笔记」等说法。`node scripts/install.mjs` 安装后会自检已安装的 `SKILL.md` 是否包含 `bov` 别名，缺失时报错；`npm run check` 也会检查仓库内的 `SKILL.md`。

参数：

- BV 号或视频 URL：必填；
- 输出 vault 目录：必填；
- 课程名：可选，缺省使用视频标题。

## 输出

```text
课程_视频笔记/
├── 00 课程总览.md
├── 课程笔记/
├── 课程视频/
├── 知识点/
├── 章节总结/
├── 知识地图/
├── videos/
├── notes_assets/
├── 手写批注/
└── .obsidian/
    ├── community-plugins.json
    └── plugins/
        ├── video-notes/
        ├── study-notes-enhanced/
        └── study-ai-assistant/
```

同时生成一个 ZIP，用于导入 iPad。

## iPad 使用

1. 将 ZIP 传到 iPad 并解压。
2. 把整个文件夹放到 Obsidian 的 vault 位置。
3. 在 Obsidian 中选择“打开文件夹作为仓库”。
4. 信任仓库并启用 Video Notes、Study Notes Enhanced 和 Study AI Assistant。
5. 编辑模式使用 Timestamp / Screenshot 插入内容；阅读模式进行截图手写；Apple Pencil 在画笔/擦除按钮上任意方向滑动可快速切换画笔与擦除（仅 Apple Pencil，有效横滑在当前画笔/擦除间反复切换；手指轻点按钮可反复切换，默认开启、单击立即切换，可关闭或改为双击（约 0.3 秒等待窗口，窗口内再点只切换一次，超时按原按钮选择、不切换当前工具））；清空按钮默认隐藏，可在「设置 → 第三方插件 → Study Notes Enhanced」或命令「打开手写设置」中开启。
6. 在左侧“知识地图”打开总图或分章 Canvas。
7. 点击 AI 悬浮球，再点面板的设置按钮打开设置弹框，按「服务商（OpenAI / Kimi / DeepSeek）→ 模型 → API Key」顺序快速设置（Key 仅存设备安全存储）；Base URL、模型 ID 与允许不安全 HTTP 在「高级设置」弹框中单独调整；两个截图按钮可分别隐藏，截图仅在点击发送后上传；点击「导入图片」可从系统相册或文件选择 PNG / JPEG / WebP（单张不超过 32MB，可先用系统截屏在相册裁剪）作为待发送附件，同样只在点击发送后上传。输入框固定在消息列表上方，按 Enter（桌面端、iPad 屏幕键盘与外接键盘一致）发送当前草稿，输入法组合输入期间不发送，Shift+Enter 或 Alt+Enter 换行；左右面板可从面板内侧边缘朝外滑动收起（全程跟手无上限，快速朝外轻扫或滑够距离松手后从当前位置约 200ms 动画滑出视口再关闭），也可点最小化按钮收起；发送失败时错误框以高对比样式显示完整脱敏原因，并弹出 8 秒 Notice。

> Study Notes Enhanced 完全离线，不联网。手写设置保存在插件自己的 `data.json`（仅 `fingerClickToggle`、`touchTrigger`、`showClearButton` 三键），不写笔记；设置入口为 Obsidian 设置 → 第三方插件 → Study Notes Enhanced（原生设置页），或命令面板「打开手写设置」；手写工具栏没有齿轮按钮，也不依赖 Study AI Assistant。Study AI Assistant 是独立的联网可选插件（需 Obsidian ≥ 1.11.4）：只有点击发送时，才通过 Obsidian `requestUrl` 把输入文字与截图发送到你选择的 OpenAI 兼容服务商 `chat/completions` 接口。插件内置 OpenAI、Kimi、DeepSeek 三家厂商预设，不会自动请求模型列表，除发送消息外不产生额外 API 请求；选择自定义接口时等价于自配 Base URL 与模型 ID。
>
> API Key 保存在设备安全存储（`app.secretStorage` / 系统 Keychain），不写入 `data.json`、笔记或日志；设置弹框以掩码显示（如 `sk-••••••••a1b2`），掩码本身不会当作真实 Key。会话默认只存在内存中，不写入笔记。
>
> 全屏截图是当前 Obsidian 可见视口的页面渲染，不等同系统原生屏幕截图；框选截图可取消或确定；支持视频当前帧与手写 Canvas。0.5.0 起截图改为 SnapDOM 单一渲染路径（固定 `@zumer/snapdom` 3.11.1）：0.6.0 起捕获目标优先取 Obsidian 应用根容器 `.app-container`，其次 `.workspace`，都不存在时回退 `document.body`；裁剪区域为显式页面坐标矩形 `clip: { x, y, width, height }`：取目标的 `getBoundingClientRect()` 加上 `scrollX/scrollY` 换算为页面坐标，再与当前可视视口（页面坐标）求实际可见交集，目标无有效矩形、尺寸为零或交集为空时回退视口矩形（0.5.1 起由 `'viewport'` 改为显式页面坐标裁剪矩形），`fast: true`，排除助手自身界面（`[data-saia-root]`、`excludeMode: 'remove'`），默认「快速」链路按视口计算并限制像素倍率（`maxSide: 2560`、`maxPixels: 4500000`）；0.7.0 新增「截图清晰度」（`captureQuality`）：默认 `fast` 保持上述上限，`original` 改用设备真实像素倍率 `window.devicePixelRatio`（无效时回退 1）、不套用上限也不人为放大（最大像素仍受设备屏幕与截图引擎限制，可能更占内存）；「原分辨率」截图示例为 2732×2048，聊天界面展示时可能再次压缩；按 DeepSeek 官方 vision 文档（https://api-docs.deepseek.com/guides/vision/），图片在服务端会自动调整到约 1300×1300、每张约 1024 tokens，因此原分辨率不保证提高 DeepSeek 的识别效果，插件仍按设置生成原图；不主动切换 Obsidian 的阅读/编辑模式；不再有 `html2canvas` / `foreignObject` 双重渲染与兼容回退，渲染失败只返回脱敏后的错误信息（不自动进行第二次渲染）；只克隆一次，页面存在可见文本、图片、画布或 SVG 时检查生成画布是否近乎单色或全透明，首次可疑会等待两个 `requestAnimationFrame` 后在同一份 SnapDOM 结果上再 `toCanvas()` 一次（不重新渲染、不重新克隆），第二次正常则采用，连续两次空白报错「截图失败：截图引擎返回空白图像，请重试」且不会把白图作为附件上传；空白页面与无法读取像素时不误判；PNG 只对最终采用的那张画布编码一次，全屏附件与框选背景复用该结果（框选仅裁剪区重新编码）；0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 code 如 `reconcile-risk`）的任何界面提示：面板顶部无警告条、框选工具栏不显示警告或页面渲染差异说明、截图后也不弹警告 Notice；截图失败、导入失败、裁剪失败、请求失败等真实错误仍会提示。跨域图片、受保护视频或无法读取的图层可能无法捕获。仅文字模型（如 DeepSeek V4 Pro）附带截图时会在发请求前被阻止并提示，去掉截图即可用纯文字发送；自定义模型不校验截图兼容性。0.7.0 起消除框选前的闪屏：捕获时不再给助手根节点加隐藏类、也不再等待绘制帧（助手界面全程显示，但仍按 `[data-saia-root]` 排除出截图内容，重入保护由捕获状态标记承担）；捕获成功后先对截图图片 `decode()` 预载（兼容 `onload`，超时 5 秒、尺寸无效视为失败），确认可用后才创建框选遮罩并复用同一张 `<img>` 作背景，移除遮罩容器纯黑底色（选区外暗化由选区框阴影呈现）；预载失败只显示中文错误提示、不显示遮罩；空白检测与一次重试仍在显示前完成。真实 iPad 上的渲染保真、空白重试效果、`.app-container` 捕获目标与可见交集裁剪（含滚动/缩放）、导入图片（相册/文件选择与大图缩小）、`captureQuality` 的 `fast`/`original` 切换（`original` 下的内存占用与耗时）、框选前无黑屏闪烁与预载失败时不显示遮罩、滚动行为、主线程耗时与真实 API 调用尚待实测。
>
> AI 0.6.0/0.7.0/0.7.1 交互与截图增强（0.6.0 起）：面板内侧边缘侧滑全程跟手，朝外拖动无位移上限且只允许向外移动，横向意图才拦截手势，垂直滚动不受影响；松手时按最近约 120ms 的滑动样本（区间速度中位数，过滤单点抖动）判断速度，朝外横向速度达到约 0.45 px/ms 且横向明显大于纵向的快速轻扫即可收起，慢速滑够距离仍可收起，反向或竖直滑动不收起；收起时从实际位移动画到完全离屏（约 200ms 缓动，已完全离屏则直接收尾不往回跳），动画结束再关闭面板，有超时兜底，草稿、附件与会话继续保留。截图引擎改为 SnapDOM 单一路径（见上），不再双重渲染或回退；0.6.0 起捕获目标为 `.app-container` → `.workspace` → `body`，clip 由目标 `getBoundingClientRect()` 加 `scrollX/scrollY` 换算为页面坐标并与当前视口求实际可见交集（详见上段）；0.5.1 起改用显式页面坐标 clip 矩形与 `fast: true`，并保留空白图检测与同一结果一次重试、两次空白报错且不作为附件、只编码最终画布；0.7.1 起不再显示 SnapDOM 渲染警告（见上），真实错误提示保留。0.6.0 新增「导入图片」按钮：点击从系统相册或文件选择 PNG / JPEG / WebP（单张不超过 32MB），经 `FileReader` 读取与 `Image` 解码，超出上限时等比缩小（0.7.0 起「原分辨率」下保留原图不缩小），作为待发送附件；不自动上传、不写 vault，可先用 iPad 系统截屏并在相册裁剪；失败时显示中文提示并保留草稿。0.7.0 新增「截图清晰度」设置（`captureQuality`，默认 `fast` / 可选 `original`）：「快速」保持现有尺寸与像素上限、响应快；「原分辨率」使用设备真实像素倍率、更清晰、可能更占内存（不套用上限也不人为放大，导入图片同样保留原图不缩小；保留更多细节可能有助于细微文字可读，实际 AI 识别效果还取决于模型与画面，不作保证；`original` 截图示例为 2732×2048，聊天展示可能压缩，DeepSeek 官方 vision 服务端会自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，插件仍按设置生成原图）。0.7.0 还消除框选前的闪屏：捕获时不再隐藏助手界面、不再等待绘制帧；框选背景先 `decode()` 成功再创建遮罩并复用同一张已解码图片，预载失败只显示错误、不显示遮罩，无黑色首帧（空白检测与一次重试仍在显示前完成）。0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 code 如 `reconcile-risk`）的任何提示（面板警告条、框选工具栏说明、截图后 Notice 均已移除）；捕获失败、两次空白仍报「截图失败：截图引擎返回空白图像，请重试」、导入失败「导入失败：…」、裁剪失败「裁剪截图失败，请重试」、请求失败与配置/发送拦截等真实错误提示保留。以下 0.4.0 已有能力保持不变：按 Enter 直接发送当前草稿（桌面端、iPad 屏幕键盘与外接键盘一致，输入法组合输入期间按 Enter 只确认候选不发送，Shift+Enter 或 Alt+Enter 换行，Ctrl/Cmd+Enter 同样发送）；高对比错误框（可选中并自动换行）、发送失败 8 秒脱敏 Notice（API Key 替换为 `[已隐藏]`，请求头与请求体不写入日志）、HTTP 402 余额不足提示与输入区位于消息列表上方。**发送失败的根本原因尚未确认，本次只让错误信息可见，不代表已经修复 API 调用。**
>
> Study Notes Enhanced 0.6.0 手写工具切换与设置：仅 Apple Pencil（`pointerType=pen`）从画笔或擦除按钮起笔后任意方向滑动都能切换工具——有效横向滑动（横向阈值 24px 且横向位移至少为纵向的 1.4 倍，方向不限）都在当前画笔/擦除之间反复切换，切换后 300ms 冷却；滑动中移出按钮仍继续跟踪，滑动过程不产生笔迹，纵向或短距滑动不切换，Apple Pencil 与鼠标点击不受影响；0.6.0 起手指（`pointerType=touch`）轻点画笔/擦除按钮也可反复切换，默认开启、默认单击立即切换（`touchTrigger: single`），可在插件设置关闭（恢复「点哪个用哪个」）或改为双击（`touchTrigger: double`：第一次等待约 0.3 秒，窗口内再点只切换一次，超时按原按钮选择、不切换当前工具）；手指滑动仍不触发；清空按钮默认隐藏（`showClearButton` 默认 `false`，`display:none` + `.sn-hw-clear-hidden`），可在插件设置开启；设置入口为 Obsidian 设置 → 第三方插件 → Study Notes Enhanced（原生 `HwSettingTab`）或命令面板「打开手写设置」，工具栏没有齿轮按钮，也不依赖 Study AI Assistant。仍不支持 Apple Pencil 笔杆双击。

>
> 已有 vault 需手动把 `assets/study-ai-assistant/` 下的 `manifest.json`、`main.js`、`styles.css` 复制到 `<vault>/.obsidian/plugins/study-ai-assistant/`，并把 `"study-ai-assistant"` 加入 `.obsidian/community-plugins.json`。

## 测试

```bash
node --check assets/study-notes-enhanced/main.js
node --check assets/study-ai-assistant/main.js
node --test
python -m py_compile scripts/*.py
```

修改 AI 插件源码后，开发者用 `npm install --ignore-scripts`（避免触发 Skill 安装脚本）安装固定版本 `esbuild 0.25.5` 与 `@zumer/snapdom 3.11.1`，再运行 `npm run build:ai` 重建 `main.js`；使用 Skill 生成 vault 不需要本地构建。

完整 vault 的校验示例：

```bash
python scripts/verify_learning_vault.py \
  --vault /path/to/vault \
  --index /path/to/lesson_index.json \
  --graph /path/to/knowledge_graph.json
```

## 已知限制

- 会员、登录或反爬限制可能影响视频和清晰度获取；使用登录状态前必须取得用户授权。
- ASR 转写可能有同音错字，笔记事实与知识关系需要抽查。
- 视频本身不足 1080p 时，只记录真实规格，不强行放大。
- 原生关系图谱使用 Obsidian 内部 renderer，未来 Obsidian 更新可能需要适配。
- iPad 上的 Apple Pencil、Live Preview、视频播放和 Canvas 行为需要真机验证。编辑区不挂载手写组件，以避免重复工具栏和滚动跳动。
- Study Notes Enhanced 0.6.0 需要在真实 iPad 上验证：手指轻点画笔/擦除按钮反复切换的手感、单击立即切换与双击约 0.3 秒等待窗口、窗口内第二次点击只切换一次且超时按原按钮选择不误切、关闭后恢复「点哪个用哪个」；Obsidian 设置 → 第三方插件 → Study Notes Enhanced 原生设置页与命令「打开手写设置」入口；清空按钮默认隐藏与开启；旧配置升级到 0.6.0 时缺少设置字段取默认值；Apple Pencil 画笔/擦除按钮任意方向滑动切换工具的手感、300ms 冷却与手指滑动不误触发；目前只在单元测试层面验证。
- Study AI Assistant 0.7.1 的 `.app-container` 捕获目标、滚动/缩放下可见交集裁剪、导入图片（iPad 相册/文件选择、WebP 与大图等比缩小、失败保留草稿）、「截图清晰度」在 `fast`/`original` 间切换（`original` 使用设备真实像素倍率、导入保留原图，可能更占内存）以及框选前无黑屏闪烁、预载失败时不显示遮罩、DeepSeek vision 自动调整下「原分辨率」的实际识别效果需要在真实 iPad 上验证；目前只在单元测试层面验证。
- Study AI Assistant 的 iPad 阅读模式交互（悬浮球、边缘吸附、侧栏避让、框选截图、视频当前帧与手写 Canvas 捕获、内侧边缘全程跟手滑动与快速轻扫收起的手感、松手后约 200ms 滑出动画、回车发送与输入法组合输入、SnapDOM 截图在真实 iPad 上的渲染保真、空白重试效果、滚动行为与主线程耗时）和真实 OpenAI 兼容 API 调用尚待实测，且需自备支持图片输入的模型与额度；侧滑速度判定、离屏收尾、截图选项（含空白检测与一次重试，0.7.1 起不再显示渲染警告）、回车发送目前只在单元测试层面验证。
- Study AI Assistant 0.7.1 的发送失败根因尚未确认；当前只让错误信息可见（高对比错误框、Notice 脱敏诊断、402 余额提示），0.4.0、0.5.0、0.5.1、0.6.0、0.7.0 与 0.7.1 均未改动请求逻辑，不代表 API 调用已经修复。
- Apple Pencil 笔杆双击（pencil double-tap）未实现：官方需要在原生层接入 `UIPencilInteraction`，Excalidraw 实测网页中没有对应事件，Obsidian 当前也提供不了桥接；文档不得写成已支持，也不修改 `study-notes-enhanced` 手写插件。
- AI 截图是页面渲染（0.5.0 起为 SnapDOM 单一路径；0.6.0 起捕获目标为 `.app-container` → `.workspace` → `body`，clip 为目标与当前视口的实际可见交集并保留空白检测与一次重试；0.7.0 起「截图清晰度」默认 `fast` 保持 2560/4500000 上限，可选 `original` 使用设备真实像素倍率、导入保留原图且可能更占内存，框选前不再隐藏助手界面并等背景解码成功才显示遮罩；全屏仅当前可见视口），不等同系统原生截图；跨域图片、受保护视频或无法读取的图层可能无法捕获。0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 code）的任何提示，真实错误提示保留。
- 本仓库不包含任何课程视频、课件截图、Cookie、账号信息或用户生成的完整课程库。

## 许可证与上游归属

- 本 Skill 的原创代码、安装脚本、Study Notes Enhanced 与 Study AI Assistant 的原创部分使用 **MIT**；Study AI Assistant 打包的 SnapDOM 3.11.1（MIT）与交互参考 Mobile UX（MIT）归属见 [NOTICE.md](NOTICE.md)。
- `vendor/bilibili-video` 及上游 Sense Now 视频理解组件使用 **Apache-2.0**。
- 组合发布采用 **MIT AND Apache-2.0**，见闻及其衍生部分不会被改成 MIT。
- 上游许可证、版权和修改记录均保留在 `vendor/bilibili-video/LICENSE`、`vendor/bilibili-video/NOTICE` 和根目录 `NOTICE.md` 中。

第三方项目与许可证见 [NOTICE.md](NOTICE.md)。

## 运行预检与降级（1.4.3）

```bash
python scripts/bilibili_access.py check BVxxxxxxxxx
python scripts/bilibili_access.py formats BVxxxxxxxxx
```

- 公开视频元数据和评论使用 B 站公开接口，评论主接口失败时回退到 `ps=20` 页面，并报告实际取得数量。
- `bilibili-video` 子代理不可用时，公开内容可改用 yt-dlp、FFmpeg 和 faster-whisper，不因单点失败终止整课。
- 登录只用于受限内容：二维码用 `python scripts/bilibili_access.py qr --wait`；浏览器 Cookie 用 `formats --browser edge`（或 chrome/firefox）。浏览器数据库锁定或 ABE 不支持时改用二维码。
- 每个分 P 独立保存状态，支持续跑。

## 隐私与凭据

发布包不包含 B 站 Cookie、SESSDATA、bili_jct、DeepSeek API Key 或任何账号信息。二维码登录成功后，Cookie 默认只写入 `~/.kimi-code/credentials/bilibili-cookies.txt`，不会写入 Skill、课程 vault 或 GitHub。浏览器 Cookie 由 yt-dlp 直接使用，不进入发布包。

Study AI Assistant 的 API Key 不随发布包分发，也不写入 vault、`.obsidian/plugins/study-ai-assistant/data.json`、笔记或日志，只保存在设备安全存储（`app.secretStorage` / 系统 Keychain）；请求头与请求体不写入日志。发送失败时面板错误框与 Obsidian Notice 显示的诊断文字同样先脱敏，API Key 替换为 `[已隐藏]`。

`config.toml` 中的模型配置只保存别名，不上传用户的实际 API 配置。公开视频优先匿名访问，登录不是必需步骤。

## 子代理推理配置修复（1.4.4）

配置失败时先修复子代理，不直接绕开。当前本地配置没有声明 `thinking`，因此不能强设 `effort = "high"`；官方 DeepSeek-V4.1-Flash-1214 本身支持思考，问题在于本地元数据未声明。遇到 `reasons by default but declares no off effort` 时，应在该模型的配置条目添加：

```toml
off_effort = "none"
```

然后用只读公开视频请求验证标题、分 P 和评论接口是否恢复。只有模型明确支持 `thinking` 和 `high` 时，才在子代理 pool 中设置 `effort = "high"`。配置文件和 API Key 不进入发布包。

## 子代理默认策略（1.4.5）

- 已为 `deepseek/deepseek-flash` 声明 `thinking`，子代理默认 `effort = "high"`。
- 出错时优先重新配置模型和推理档位并复测。
- 修复后仍无法思考时，才启用 `off_effort = "none"` 的备用方案，启用前明确提醒用户并征得同意。
- 公开接口仅作诊断和应急，不代替子代理的真实视频帧、弹幕和评论分析。
