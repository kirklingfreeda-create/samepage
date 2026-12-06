# SamePage

本地阅读书友。阅读时可以选中句子和书友说话，把原话留下；之后在个人阅读空间里，用另一段对话把这些话收成能改、能回退的日记。

静态知乎专栏页是书架和演示现场。真实外部内容以搜索摘要和原文链接进入。

## 体验与下载

- [线上主站](https://samepage-30hq.onrender.com/)
- [完整交互引导](https://samepage-30hq.onrender.com/?tour=1)
- [录屏引导](https://samepage-30hq.onrender.com/recording-guide.html)
- [从仓库下载浏览器扩展 ZIP](https://github.com/kirklingfreeda-create/samepage/raw/refs/heads/main/frontend/SamePage-extension.zip)。解压后加载含 `manifest.json` 的 `extension` 目录，并按下方说明启动本机服务。

## 启动

在项目目录执行：

```
python scripts/start.py
```

浏览器打开 `http://127.0.0.1:4180/`。

- `/` 是专栏广场。文章右侧书友面板有即聊即记、浏览、日记。
- `/library` 和 `/workspace` 都是个人阅读空间：即聊即记、浏览库、日记库。

密钥只放在本机 `.env`，页面不能修改服务器密钥。可以参考 `.env.example`：

- `DEEPSEEK_API_KEY`：没有它时，聊天和日记会说明未配置，不会假装生成。
- `ZHIHU_ACCESS_SECRET`：没有它时，知乎搜索失败并说明原因。
- `SAMEPAGE_TEST_MODEL=1`：只给自动测试用。打开后回复会标明测试模型，不算真实 DeepSeek。

数据库默认是 `data/runtime/samepage.sqlite3`。

阅读空间里，浏览库和日记库使用同一套蓝白配色。文章里的高亮会记下对应摘录；清除高亮时按摘录编号删除，不会按句子去猜。日记整理的右上角一直有「整理成日记」，草稿仍要确认后才保存。聊天顶部只显示已选素材数量。真实知乎链接在新标签打开；演示文章标明「演示内容」，没有链接时显示不可用。从文章进入整理后，可以返回原文并恢复书友弹窗。

## Chrome 扩展

在 `chrome://extensions/` 开启开发者模式，选择「加载未打包的扩展程序」，然后选中项目里的 `extension` 目录。

扩展连接本机 `4181` 端口。在项目目录的 PowerShell 中启动服务：

```powershell
$env:PORT = "4181"
python scripts/start.py
```

刷新知乎问题页或专栏文章页，点右下角的 S 打开书友。

## 测试

```
python -m unittest tests.unit.test_recording tests.unit.test_memory tests.unit.test_config tests.unit.test_zhihu tests.unit.test_journal_evidence tests.integration.test_flow -v
```

`python -m unittest discover -s tests` 发现不到这些模块。不要把测试模型结果写成真实模型通过。说明见 `docs/TEST_REPORT.md`。

## 云端部署

[在 Render 部署](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fkirklingfreeda-create%2Fsamepage)。选择 Free Web Service。免费实例重启或重新部署后可能丢失 SQLite 记录，仅用于演示。模型凭证可在 Render 私密配置中单独添加。健康检查为 /health，扩展 ZIP 路径为 /SamePage-extension.zip。扩展安装后仍连接本机 4181 服务。
