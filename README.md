# bilibili-obsidian-video-notes

把 B 站分 P 课程制作成可在 Obsidian / iPad 使用的完整学习笔记库：逐课笔记、原生 1080p 视频、真实画面截图、时间戳跳转、截图手写批注、知识点关系图谱和 Canvas 知识地图。

当前版本：Skill **1.0.1** ｜ Study Notes Enhanced **0.4.2** ｜ bilibili-video **0.1.1**

## 差异化

许多视频笔记工具停留在字幕转写和 Markdown 摘要。本项目进一步连接三层体验：以口播与真实视频帧构建多模态证据，以时间戳视频和 Apple Pencil 批注支持主动学习，再以知识点关系、Canvas 和章节思维导图组织长期复习。它尤其适合公式、图表和板书密集型课程。

## 功能

- 下载 B 站分 P 视频，优先原生 1080p，不用低清放大冒充高清。
- 结合语音转写和真实画面整理逐课笔记，所有截图带视频时间戳。
- 输出 Obsidian vault 和 ZIP，视频可离线播放。
- Video Notes 本地视频时间戳链接，并保留 B 站备用链接。
- Study Notes Enhanced：
  - 阅读模式截图手写；
  - 笔尖粗细 2–24、压感/速度笔锋和平滑曲线；
  - 默认收起空白区，需要时下拉扩白；
  - 笔迹和高度按图保存为 JSON；
  - 打开课程 Pxx 或 KP 时，原生关系图谱联动高亮相关知识点。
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
- 首次运行时联网下载视频与 Video Notes 插件。

Sense Now 是**可选的视频索引支持**，不是基础流程的强制依赖。没有 Sense Now 时，可使用 B 站接口、FFmpeg 和 faster-whisper。

## 安装

将本仓库克隆到你的 Skill 目录：

```bash
git clone https://github.com/notfound404yet/bilibili-obsidian-video-notes.git "$HOME/.agents/skills/bilibili-obsidian-video-notes"
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/scripts/install.mjs"
```

**不需要 Git Submodule**。本仓库已经同时包含视频理解引擎、学习笔记 Skill 和手写插件，普通 `git clone` 即可获得全部组件。

安装视频理解子代理并检查运行环境：

```bash
node "$HOME/.agents/skills/bilibili-obsidian-notes/vendor/bilibili-video/scripts/install-kimi.mjs"
node "$HOME/.agents/skills/bilibili-obsidian-notes/vendor/bilibili-video/kimi/video-index.mjs" doctor
```

Windows 常见位置：

```text
C:\Users\<你的用户名>\.agents\skills\bilibili-obsidian-notes
```

重新加载 Kimi Code，使 Skill 出现在可用列表中。

## 调用

直接对 Kimi Code 说：

> 用 bilibili-obsidian-video-notes 把 BVxxxxxxxxx 做成 Obsidian 学习笔记，输出到 /path/to/某课程_视频笔记，课程名写某课程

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
└── .obsidian/plugins/
```

同时生成一个 ZIP，用于导入 iPad。

## iPad 使用

1. 将 ZIP 传到 iPad 并解压。
2. 把整个文件夹放到 Obsidian 的 vault 位置。
3. 在 Obsidian 中选择“打开文件夹作为仓库”。
4. 信任仓库并启用 Video Notes 和 Study Notes Enhanced。
5. 编辑模式使用 Timestamp / Screenshot 插入内容；阅读模式进行截图手写。
6. 在左侧“知识地图”打开总图或分章 Canvas。

## 测试

```bash
node --check assets/study-notes-enhanced/main.js
node tests/study-notes-enhanced.test.js
python -m py_compile scripts/*.py
```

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
- 本仓库不包含任何课程视频、课件截图、Cookie、账号信息或用户生成的完整课程库。

## 许可证与上游归属

- 本插件原创 Skill、安装脚本和 Study Notes Enhanced 使用 **MIT**。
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
