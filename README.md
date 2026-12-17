# 枝图 Zhitu

由 [林清扬 · Lin Qingyang](https://qingyang.ai/)（[QingYang1807](https://github.com/QingYang1807)）开发与发布。

[下载 Windows 和 macOS 最新版](https://github.com/QingYang1807/Zhitu/releases/latest) · [非商业许可](LICENSE) · [申请商业授权](https://github.com/QingYang1807/Zhitu/issues/new)

枝图是一款在 Windows 和 macOS 上本地运行的绘图软件。44 种模板可以离线编辑，支持 draw.io 文件互通。配置自己的模型后，还能边聊边画。把一张图交给 AI 时，可以复制图片让它看布局，也可以交给它可编辑的 JSON，让它增删节点、改文案或调整连线。导回修改时，先查看差异，再决定是否应用。

![枝图的智能客服分流示例](docs/editor.png)

## 安装与更新

从 [官方发布页](https://github.com/QingYang1807/Zhitu/releases/latest) 选择适合你的文件。三个版本都能离线画图，无需另装 Node.js 或配置模型。

| 平台 | 文件名结尾 | 安装和启动 |
| --- | --- | --- |
| Windows 10 / 11 x64 安装版 | `-Windows-x64-Setup.exe` | 运行安装程序，按提示选择目录。从开始菜单打开「枝图 Zhitu」。 |
| Windows 10 / 11 x64 免安装版 | `-Windows-x64.zip` | 全部解压到新文件夹，双击其中的 `Zhitu.exe`。保留同目录的 `resources`、`locales` 和其他文件。 |
| macOS 14+，Apple Silicon | `-macOS-arm64.dmg` | 打开镜像，把「枝图」拖入「应用程序」或个人目录下的 Applications。 |

点击左上角 **枝图 → 关于枝图与更新 → 查看最新版与下载** 即可打开最新发布页，也可以从这里访问[作者网站](https://qingyang.ai/)。更新前先退出旧版本。安装版运行新版安装程序，免安装版解压到新的文件夹，Mac 版替换原应用。`-source.zip` 是供开发者使用的源码包。

Windows 包未使用代码签名证书，Windows 可能显示「未知发布者」。Mac 包使用本地临时签名，未经 Apple Developer ID 签名和公证。建议核对下载来源和同名 `.sha256` 校验文件。Windows 可在 PowerShell 运行 `Get-FileHash -Algorithm SHA256 文件路径`，Mac 可用 `shasum -a 256 文件路径`。

## 画图和管理画布

以下快捷键中的 ⌘、⇧ 和 ⌥ 在 Windows 上分别对应 Ctrl、Shift 和 Alt。例如 Ctrl+Shift+C 复制图片，Ctrl+Shift+A 复制 AI 数据。

- 点击左上角的 **＋** 新建空白画布。点击画布名切换、重命名、打开示例或在文件资源管理器或访达中定位文件。
- 双击空白处添加文字，双击图形或连线进行编辑。回车确认，Shift + 回车在节点里换行。
- 拖动选中图形的圆点连接另一图形，拖动四角方块调整大小。移动节点后连线会跟随。右侧属性面板可调整填充、描边、字号和图标，或切换规整与手绘样式。
- 按住空格拖动画布，按住 ⇧ 多选，按 ⌘G 组合，按 ⇧⌘G 取消组合。拖入 PNG 或 JPEG 可以在图中使用图片。
- 多选后在属性面板顶部或「排列」菜单中对齐左右边、上下边或中心。选中三个以上图形可水平、垂直等距分布。组合按整体计算。按住 ⌥ 拖动暂时跳过智能参考线。
- Windows 安装版和免安装版共用当前用户的 `%APPDATA%\Zhitu\Boards`，画布独立于程序目录。Mac 版画布保存在 `~/Library/Application Support/Zhitu/Boards/`。撤销历史仅保留在当前画布的本次编辑中，重要版本请另行导出完整 JSON。

## 用模板作图

点顶部「图表」，预览后选择「新建画布」或「插入当前画布」。结构图中的节点和连线可以独立编辑。引导图按编号组织操作步骤。统计图支持从 Excel 或 Numbers 粘贴含列名的数据，双击已有图表可以再次修改。箱线图填写每组原始样本，软件计算四分位数和离群点。

| 类别 | 模板 |
| --- | --- |
| 流程和关系 | 流程图、思维导图、组织结构图、引导图、树状图、决策树、逻辑图、概念图 |
| 技术设计 | 架构图、网络拓扑图、实体关系图、状态图、时序图、泳道图 |
| 规划和分析 | 四象限图、SWOT 分析、看板、时间轴、鱼骨图、用户旅程图、头脑风暴、工作分解图 |
| 数据比较 | 柱状图、条形图、堆叠柱状图、折线图、面积图、柱线组合图、雷达图、热力图、瀑布图 |
| 分布和占比 | 饼图、环形图、玫瑰图、箱线图、散点图、气泡图、直方图、矩形树图 |
| 专项图表 | 漏斗图、仪表盘、K 线图、甘特图、桑基图 |

![箱线图与原始样本](docs/charts.png)

## 直接连接自己的模型

1. 打开「AI 绘图」→「设置模型」或按 ⌘,。填 Base URL 和 API Key，点击「获取模型列表」，选择一个对话模型并保存。服务不提供列表时可直接填模型 ID。
2. 兼容 OpenAI 风格的 GET `/models` 与 POST `/chat/completions`。只填主机会补 `/v1`，显式路径会保留。例如本机 Ollama 可填 `http://127.0.0.1:11434/v1`，无鉴权时留空密钥。使用远程服务请用 HTTPS。
3. 「直接画图」可输入「画饼图，文学 50、科学 30、历史 20」。「问答画图」可从「我需要一张报销流程图」开始，回答模型的追问。「头脑风暴」先讨论备选思路，再选择方向点「根据讨论画图」。
4. 「一次性」显示完整结果。「逐步画」将同一份方案按节点、消息或数据逐步展示，支持播放、暂停、前后步和采用当前步骤。可以继续对话改图，再放进新画布或插入当前画布。
5. API Key 在 Windows 上按当前系统用户加密保存，在 Mac 上由钥匙串保存，不写进图、导出文件或对话。模型选择保存在本机。仅在主动获取列表或发送消息时访问所填地址。发送时包含当前会话的对话记录。只有勾选「附上当前画布／选区数据」才附带相应画布内容，统计图数值和文字会随之发送，位图只提供引用。对话暂存在内存，点「新对话」清空。模型可能误解需求，请先检查预览。

![本机对话和生成结果](docs/ai-chat.png)

## draw.io 互通

用 ⌘O 打开或拖入 `.drawio`、`.xml`，在预览中选择一个图页。支持未压缩和压缩的图页、单独的 mxGraphModel。导出时选择「导出 → draw.io 可编辑文件」。节点、文字和连接线写入 XML。统计图在 draw.io 中以矢量图片呈现，保留原始数据的扩展属性，回到枝图后可重新编辑。特殊图形、富文本、旋转、外部图片和自定义路径可能被简化。不保留完整图层和多页文档结构，建议保留源文件。

## 复制 AI 数据改图

1. **复制 AI 数据**（⇧⌘A）。按 Esc 取消选择可复制整图。选中多个节点时会附带它们之间的连线，选中连线时会附带两端节点。
2. 在 AI 对话里粘贴图数据，再说明需求。例如「把知识库应答改为检索知识库并回答，把转人工客服改为人工专员跟进。请保留布局和样式，按 instructions 返回增量 JSON。」
3. **导入**（⇧⌘V）并粘贴回复。也可以在画布直接按 ⌘V。支持纯 JSON 和 Markdown 代码块。点击预览可放大，确认增删和改动列表后点 **应用修改**，按 ⌘Z 可撤销。
4. 如果等待回复时改过图，旧版增量会被拒绝。重新复制最新图数据给 AI 即可。

直接试用时打开「新建示例」，然后用 ⌘O 选择 [AI 回复样例](examples/AI回复.patch.json)。这份回复是以 [示例图数据](examples/客服分流.ai.json) 为输入，由本机 Qwen 3.5 4B 生成的。它只适用于未修改的示例图。

![放大的改图预览和逐项改名清单](docs/ai-preview.png)

| 操作 | 输出 | 适用场景 |
| --- | --- | --- |
| 复制图片 ⇧⌘C | 白底 PNG，Mac 剪贴板另含 TIFF | 发给同事，粘贴进文档或多模态对话 |
| 复制 AI 数据或导出 AI 数据 | 带稳定 ID、版本和编辑指令的 JSON | 与 AI 交换结构和改动。位图只保留引用 |
| 导出可编辑图数据 | 含嵌入图片的 JSON | 备份、换机和继续编辑 |
| 导出 PNG / SVG | 白底位图或透明背景矢量图 | 演示和排版 |
| 复制或导出 Mermaid | 基本流程和节点之间的关系 | Markdown 文档。忽略笔迹、自由线和画布布局 |

上述操作按选区生效，备份整图前请先取消选择。复制给 AI 的内容仍包含所选文字和几何数据。手动复制和导入不调用模型。暂不支持实时多人同步或直接读写 .excalidraw 工程。

## 使用许可

枝图的原创软件采用 [PolyForm Noncommercial 1.0.0](LICENSE)，源码公开，允许在许可范围内学习、使用、修改及非商业分发。分发时请附上许可条款或其网址，并保留 [NOTICE](NOTICE) 中的 Required Notice 声明。

如需将枝图用于商业经营、集成到收费产品或作为付费服务提供，请先[联系 QingYang1807 申请商业授权](https://github.com/QingYang1807/Zhitu/issues/new)。请勿在公开的 Issue 中填写密钥、客户信息或合同等敏感内容。

许可列明的教育机构、慈善组织、公共研究机构等享有相应使用许可，具体范围以英文原文为准。第三方组件遵循[各自的许可](web/vendor)。

## 开发

### Windows x64

使用 Electron 加载与 Mac 版相同的本地编辑器。在 Windows x64 上安装 Node.js 24 后，在 PowerShell 中执行以下命令。

```powershell
cd windows
npm ci
npm run dist
./verify.ps1
```

产物和校验文件保存在 `dist/windows/`。验证脚本会解压 ZIP、安装并卸载 EXE 版，分别启动程序测试本地存储、剪贴板与密钥加密。请在没有安装枝图的测试账号中运行，脚本会操作该账号的安装记录和剪贴板。

### macOS


Swift AppKit 管理窗口、文件面板、剪贴板和本地存储，WKWebView 加载应用包内的编辑器。构建需要 Apple Silicon Mac 和 Xcode Command Line Tools。使用本地画布无需 Node、网络服务或模型。

```sh
./scripts/build.sh
./scripts/dmg.sh
```

产物在 `dist/`。打包脚本会校验 DMG、只读挂载并比较应用内容，随后卸载并生成 SHA-256 校验文件。

## 自动发布

提交到 `dev` 会触发 [Windows 打包与启动测试](.github/workflows/release.yml)。发布时同步更新 `mac/Info.plist` 的版本及构建号、`web/app.js` 中的版本和 `windows/package.json` 与锁文件的版本，提交后推送对应的 `v主版本.次版本.修订号` 标签。工作流在 Windows 和 macOS 上分别构建并测试应用，将 EXE、免安装 ZIP、DMG、标签对应的源码 ZIP 和四份 SHA-256 文件上传至 GitHub Releases。`docs/v版本号.md` 用作发布说明。普通分支提交不会发布版本。

已有标签尚未生成 Release 时，在 [Release Zhitu](https://github.com/QingYang1807/Zhitu/actions/workflows/release.yml) 选择 **Run workflow**，保留 `dev` 并填入标签名。工作流会检出该标签的源码进行构建，不会移动标签或覆盖已发布的版本。

只有在托管 Mac 不可用时才需要备用流程。在本机从目标标签构建，运行下方的原生自测并执行 `./scripts/dmg.sh`。在该标签的 GitHub Release 草稿中只附上已验证的 DMG，再手动运行工作流，额外填写本地产生的 64 位 SHA-256 值。Actions 仍会在 Windows 构建并测试两个发行包，并在 Linux 上验证版本、运行数据测试并核对草稿附件的哈希值，然后从目标标签生成源码包、上传校验文件并发布草稿。常规推送标签仍会在 Mac 上自动构建和测试。

## 测试

Mac 原生自测使用独立的临时画布目录和具名剪贴板。数据测试需要 Node.js，浏览器测试需要 Playwright 和 Chromium，先运行原生自测生成测试图片。

```sh
dist/枝图.app/Contents/MacOS/Zhitu --self-test
cd tests
node --test model.cjs windows.cjs
node editor.cjs
node studio.cjs
```

在仓库目录运行 `dist/枝图.app/Contents/MacOS/Zhitu --self-test --local-model` 可附加本地模型验证，需本机 Ollama 已提供 `qwen3.5:4b`。该测试使用示例数据，密钥暂存在测试进程中。

详见 [图数据协议](docs/format.md)、[设计与核验记录](docs/DESIGN.md) 和 [1.2.0 发布说明](docs/v1.2.0.md)。应用内置 [Rough.js](web/vendor/rough.LICENSE)、[Lucide 图标](web/vendor/lucide.LICENSE)、[ECharts](web/vendor/echarts.LICENSE)、[Dagre](web/vendor/dagre.LICENSE) 和 [pako](web/vendor/pako.LICENSE)，对应许可文本随应用分发。
