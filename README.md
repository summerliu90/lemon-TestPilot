# TestPilot 个人测试工作台

面向个人测试工程师的本地工作台，使用黄色作为主题色，数据保存在本机 SQLite。

## 一键部署与启动（macOS / Windows）

先安装 **Node.js 24 LTS 或更高版本**（包含 npm）：<https://nodejs.org/>。
将项目下载并完整解压到当前用户可写的文件夹，不要直接在压缩包中运行。

- macOS：双击 `start.command`（`启动 TestPilot.command` 为同一入口）。
- Windows：双击 `start.bat`。
- 终端通用入口：在项目目录执行 `npm run deploy`。

启动程序会检查环境和端口、使用 `npm ci` 安装锁定依赖、校验并构建到 `dist`、启动生产服务并打开浏览器。每次启动均校验安装与构建，需要能够访问 npm 软件源。保留终端窗口，关闭窗口或按 Ctrl+C 停止服务。

网站地址：<http://127.0.0.1:3344>，默认仅本机可访问。

故障处理：

- 未找到 Node：安装后重新打开终端或启动脚本。
- Mac 提示无执行权限：终端执行 `chmod +x start.command`，再运行 `./start.command`。
- 下载依赖失败：检查网络或 npm 软件源；详细错误见 `logs/deploy.log`。
- 3344 端口占用：关闭原服务，或设置 `PORT` 环境变量后启动。
- 已安装依赖并构建后，可用 `npm start` 直接启动，无需再次联网安装。

数据位于 `data/testpilot.sqlite`，更新代码时请保留 `data` 文件夹。

首次进入时，如果检测到旧版浏览器数据，页面会询问是否备份并迁移到 SQLite。迁移文件保存在 `data/backups`，迁移过程具有幂等保护。

<img width="1280" height="1189" alt="image" src="https://github.com/user-attachments/assets/7d87a6ff-5947-4b2f-ad6a-7b3bf7bc30c2" />
## 主要功能

- 首页指标、快捷单任务与组合任务
- 项目 → 模块 → 子模块三级配置
- 用例树、分页搜索、批量选择、XLSX/CSV/JSON 导出
- Bug、日志、SQL 独立任务表单、列表、详情与审核入库
- 可在线执行的回归清单
- 统一测试报告与 Markdown/PDF 下载
- 可编辑、版本化、带引用保护的知识库
- 父子任务结构的自定义全链路
- AI 测试助手：自动识别主任务与辅助任务，按固定顺序执行 7 类标准入口
- 执行记录：保存原始输入、路由、逐步轨迹、证据、缺项和人工复核结论
- 工作台编排：配置触发词、必填项、知识映射与工作流，发布时自动递增版本
- 案例验证：使用固定 walkthrough 回归路由顺序与安全规则
- OpenAI、通义千问、DeepSeek 和自定义兼容模型配置
<img width="1280" height="871" alt="image" src="https://github.com/user-attachments/assets/e07fc911-5134-46a5-8eeb-66a79d5385e8" />

AI 测试助手遵循以下边界：证据不足时明确提示，不编造知识标题或 Bug 编号，AI 不批准上线，P0/P1 与 Prompt 测试结果必须人工复核。

API Key 在 macOS 使用钥匙串，在 Windows 使用当前用户的 DPAPI 加密保存至 `data/keys`。Windows 加密文件不能直接换用户或换电脑解密，迁移后需重新配置 Key。SQLite 仅记录脱敏状态。
<img width="1280" height="897" alt="image" src="https://github.com/user-attachments/assets/01a0f110-1f3d-4a82-9c07-32dd98d1d676" />


## 开发校验

```bash
npm run check
npm run build
```

生产构建后可运行 `npm start`。服务端与前端统一使用 `3344` 端口。

更多产品说明和测试知识库访问，请扫码咨询我。
<img width="223" height="214" alt="5759411853fcdb18eb87f23c8b0eee98" src="https://github.com/user-attachments/assets/8e089248-8d83-4a7a-b1c5-c49fc6c4d9ae" />

<img width="2994" height="1560" alt="image" src="https://github.com/user-attachments/assets/b86b4a21-c49f-4cd1-9716-919beb871a3b" />
<img width="978" height="1274" alt="image" src="https://github.com/user-attachments/assets/2daafaa5-fc93-4997-a3a3-e1869b0c358f" />




## Harness 接入与用例入库

工作台与 Adapter 分别启动。仓库提供路由、适配器和检查脚本。四个插件包需单独取得。使用当前 main 时只合并插件包中的 plugins/ 目录，保留已有配置，不要用旧版增量包覆盖工作台源码。检查每个 plugins/lemon-*-harness/ 下都有 package.json、cordis.patch.yml、lib/index.js 和 skills 目录。

以下 macOS 示例假设已配置可用的 headless-third-party 环境、模型及凭据。注册和启动 Adapter 使用同一 DSH_HOME。若使用其他配置目录，请改为实际路径。模型凭据可通过环境变量或本机 .env.harness 提供，不要提交密钥。

```bash
export DSH_HOME="$PWD/.dsh-course"
export HARNESS_PROVIDER=third-party
bash scripts/register-course-plugins.sh
bash scripts/register-course-plugins.sh check
node adapter.mjs
```

首次安装需要 npm 网络访问。保持该终端运行，另开终端从项目目录执行 npm run deploy。已安装依赖的项目可运行 npm run build 后执行 npm start。4310 的 /health 仅列出支持的名称。通过 node scripts/verify-workbench.mjs 可实际调用四个模型任务并写入测试记录，可能产生费用。

打开「AI 测试助手」，先选择所属模块，单选「测试用例生成」，输入需求背景和验收标准。识别任务与缺项后执行。检查 Harness 插件、运行配置、会话编号和业务内容，再点「审核通过并入用例库」。在用例库搜索执行 ID 去掉 run_ 后的部分。已复核的历史记录如含有效 Harness 用例，可在详情点击「入用例库」。重复操作不会重复入库。

## 批量生成测试数据

「测试数据」页面需要支持 `schema_plan` 的新版 `lemon-test-data-engine` 插件（7.4 更新包），旧版仅支持固定模板。请按上节说明单独更新插件目录，保留本仓库的工作台源码。

1. 输入生成规则，或上传 Excel / CSV 样本，也可以同时提供两者。文件不超过 5 MB，首个工作表第一行应有 1–40 个不重复的表头。页面从前 50 行数据提取格式和不同值数量。规则、数量和字段摘要会发送到配置的模型并写入执行记录，请使用合成数据。
2. 点击「解析规则并预览」。Skill 给出字段方案，页面允许修改流水号、拼接、枚举、数值和日期规则。例子：账号从 qa00001 递增，邮箱用 `{账号}@example.com` 引用前列，状态按 `active|disabled` 轮换。
3. 核对前三条样例，点击「确认生成」。本地每批生成 1–10000 条，检查勾选了「唯一」的列。离开页面前导出 CSV 或 Excel。跨批次续号需要调整起始值。

在 Node.js 24、工作台和 Adapter 均已启动的环境，可运行 `node verify74.mjs` 检查三种输入方式。它会调用已配置的模型并创建三条执行记录，可能产生费用。
