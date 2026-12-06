# SamePage 开发进度

## 2026-12-06 · 阅读随记按文章归档

基于 GitHub `main` 的 `8a3d1b2`。浏览库、日记库随记和日记整理素材使用同一份阅读记录。原对话使用已保存的会话与消息。

### 数据与兼容性

- `reading_history` 提供文章 ID、实际标题、原文地址、作者及阅读时间。`notes.content_id` 关联文章，原文收录在 `original_text`，普通随记仍保存于 `note_text`。
- `messages` 保留文章 ID、会话 ID 和消息 ID。`quote_message_links` 在收到用户的引用消息时写入引用随记 ID、原始会话 ID 和用户消息 ID。同一引用可以保留多个定位。已有高亮可按稳定记录 ID，或文章内精确偏移和原文复用。
- `/api/library` 的随记提供 `quoteLinks`、`sourceMessageIds`、`createdAt` 和 `creationOrder`。`/api/conversations` 保持原有响应结构，按实际文章与会话分别返回已保存的消息。时间相同的随记和消息按写入顺序展示。
- 仅高亮、真正引用后聊天、手动保存个人想法或书友回复都可以成为文章素材。普通阅读聊天保留在原对话里。无文章来源的旧随记继续保留，已有日记仍能查看历史来源。
- 数据库启动时增量创建关联表。已有随记、原始消息、日记和模拟数据标识原样保留。历史引用只有在可以确定消息 ID 时才会显示定位入口。

### 验证

- 后端单元与集成测试共 42 项通过，包含原文高亮复用、多位置定位、会话边界和用户数据隔离。
- 在真实 Chromium 和独立 SQLite 测试库中验证了文章分组、仅高亮、无引用聊天、会话切换、两次引用定位、筛选及滚动状态恢复、素材多选与部分选中、日期筛选、已删除消息提示及空状态。消息经实际应用接口持久化，书友回复使用测试模型。
- 已通过实际界面验证不选素材发起聊天、生成及保存日记、渲染纪念书签和回溯旧日记的无文章来源随记。生成请求仅包含明确选择的素材或本次整理发言。
- 在浏览器阅读页通过真实正文选区发送消息，验证原文与已保存的消息 ID 关联。取消引用后继续聊天，原引用关联数保持不变。
- 网页与扩展后端分别通过 `4190` 和 `4181` 提供本次改动。Chrome 已重新加载 `0.1.4`。在知乎中从扩展打开「书友空间」会进入 `4181`，继承该服务已有的阅读数据。

### 界面截图

| 界面 | 修改前 | 修改后 |
| --- | --- | --- |
| 浏览库和文章层级 | [修改前](verification/reading-archive/before-01-reading-library.png) | [修改后](verification/reading-archive/after-01-reading-library.png) |
| 日记库随记 | [修改前](verification/reading-archive/before-02-journal-notes.png) | [修改后](verification/reading-archive/after-02-journal-notes.png) |
| 日记整理素材 | [修改前](verification/reading-archive/before-03-journal-materials.png) | [修改后](verification/reading-archive/after-03-journal-materials.png) |
| 原对话和引用定位 | | [完整会话](verification/reading-archive/after-04-original-conversation.png) · [定位到原消息](verification/reading-archive/after-05-targeted-conversation.png) |

### 历史关联边界

已归属文章的历史聊天仍可从文章打开。没有可靠原文锚点的历史摘录不会显示定位入口。同一个扩展标签页刷新时延续当前会话，独立会话按真实会话 ID 展示。浏览库中的日期筛选使用实际已保留的最近阅读时间及随记日期。

### 文件清单

- 新增 `frontend/services/reading-archive.js`、`frontend/styles/reading-archive.css`、本进度文档和 `docs/verification/reading-archive/` 中的验收截图。
- 数据与接口修改 `backend/database/schema.sql`、`backend/services/store.py`、`backend/agent/companion.py`、`backend/main.py`。
- 阅读空间修改 `frontend/index.html`、`frontend/services/bridge.js`、`frontend/services/samepage-space-guide.js`、`frontend/src/zhihu-reading.js`。
- 阅读端修改 `frontend/services/samepage-panel.js`、`frontend/services/companion-page.js`、`extension/content.js`、`extension/manifest.json`。
- 回归测试修改 `tests/integration/test_flow.py`。

## 扩展：文章级「书友整理」

- 知乎阅读聊天完成后，以文章 ID 将任务写入 SQLite。新交流将等待时间重置为 40 秒。本地服务在后台串行处理，退出页面不会丢失排队状态。
- 任务复用现有 DeepSeek 配置，按文章和用户读取阅读消息、引用及随记，校验 JSON 输出。新版本入队后，旧版本结果无法覆盖。失败保留已有结果，15 分钟后重试。
- 扩展的「浏览」和「日记」从同一接口读取当前结果。目前没有历史版本，也没有把该结果接入桌面网页的日记选材。
- 隔离测试通过：问候语跳过、有效消息生成并持久化、重复扫描不会重调模型、失败保留上一条结果。三组真实 DeepSeek 调用均返回服务不可用，未产生可验收结果。完整单元测试受临时目录权限影响，浏览器界面尚未验收。

### 网页文章卡片接入

浏览库与日记库读取同一条文章级 AI 随记，显示在文章信息与原文引用之间。未手动保存随记的文章也可在日记库展示生成结果。等待期间页面自动刷新。日期筛选隐藏筛选日之后生成的结果，目前只保留最新版本。

验证：真实 DeepSeek 使用一组隔离测试对话成功生成并保存；前端检查覆盖无手写随记的文章卡片、内容转义和历史日期隐藏。独立日记选材、历史对话按需补整理、三篇真实阅读记录及浏览器截图仍待完成。
