# 第三方项目与许可证

本 Skill 的自身代码采用 **MIT License**，见根目录 `LICENSE`。组合发布采用 **MIT AND Apache-2.0**；`vendor/bilibili-video` 及上游 Sense Now 组件不因合并而改变其 Apache-2.0 许可证。以下第三方项目仍分别遵循其原始许可证。

## Sense Now（见闻）

- 项目：https://github.com/canyueY/sense-now
- 作者/仓库所有者：canyueY
- 用途：可选的视频索引与字幕、画面证据获取支持。
- 许可证：Apache-2.0
- 许可证原文：https://github.com/canyueY/sense-now/blob/main/LICENSE

本仓库直接集成 `bilibili-video` 的源码（`vendor/bilibili-video`），不需要 Git Submodule；其上游及衍生部分继续遵循 Apache-2.0，上游 LICENSE 与 NOTICE 随源码保留。若后续复制、修改或再分发其代码，需保留其 LICENSE、版权和 NOTICE 信息，并清楚标注修改内容。

## Video Notes

- 项目：https://github.com/rekby/obsidian-video-notes
- 用途：Obsidian vault 内本地视频播放、时间戳链接与截图插入。
- 许可证：AGPL-3.0-or-later
- 获取方式：运行时从作者仓库获取，不随本 Skill 分发其代码。

## Obsidian

- 项目：https://obsidian.md/
- 用途：桌面端和 iPad 端笔记宿主。

## 其他工具

- yt-dlp：https://github.com/yt-dlp/yt-dlp
- FFmpeg：https://ffmpeg.org/
- faster-whisper：https://github.com/SYSTRAN/faster-whisper

这些工具的名称、代码和商标均属于各自作者与项目。

## bilibili-video 集成依赖

- 项目：https://github.com/notfound404yet/bilibili-video
- 集成版本：0.2.0（对应上游修订 8bb9afe；包含浏览器 Cookie 优先、二维码备用登录与 1080p 访问）
- 用途：B 站视频、字幕、真实视频帧和评论的索引与理解。
- 许可证：Apache-2.0
- 集成方式：源码直接包含于 `vendor/bilibili-video`，不需要 Git Submodule。

## Study AI Assistant（study-ai-assistant）内置与参考组件

`assets/study-ai-assistant/` 的原创插件代码采用 **MIT License**，随插件保留其许可与归属信息。

### SnapDOM（打包进插件）
- 项目：https://github.com/zumerlab/snapdom
- 版本：3.11.1（`@zumer/snapdom` 固定版本，构建时打包进 `study-ai-assistant` 的 `main.js`）
- 许可证：MIT
- 用途：插件内页面渲染截图（全屏 / 框选，仅可见视口）；渲染结果不等同系统原生屏幕截图。
- 许可文件随插件保留（`assets/study-ai-assistant/THIRD_PARTY_NOTICES.md`）。

### Mobile UX（obsidian-mobile-plugin）
- 项目：https://github.com/TheJusticeMan/obsidian-mobile-plugin
- 许可证：MIT
- 用途：移动端悬浮按钮交互参考与适配（生命周期、触控模式）；已按本项目改写，原项目版权归原作者所有并保留归属。

### 仅调研参考、未并入代码
- CaptureAI：https://github.com/Do7and/obsidian-captureai —— 许可证 AGPL-3.0；区域截图与视觉对话仅作调研参考，不复制其代码。
- Copilot：https://github.com/logancyang/obsidian-copilot —— 仅参考其把 API Key 存入设备安全区（Keychain / SecretStorage）的安全设计，不复制其代码。
