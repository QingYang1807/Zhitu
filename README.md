# 枝图 Zhitu

枝图是一款离线运行的 Mac 流程图与手绘白板。把一张图交给 AI 时，可以复制图片让它看布局，也可以交给它可编辑的 JSON，让它增删节点、改文案或调整连线。导回修改时，先查看差异，再决定是否应用。

![枝图的智能客服分流示例](docs/editor.png)

## 安装

在 Apple Silicon Mac 上使用，系统要求为 macOS 14 或更高版本。打开 `Zhitu-1.0.0-macOS-arm64.dmg`，把「枝图」拖入「应用程序」。如需仅安装给当前用户，也可以拖入个人目录下的 Applications。

此构建使用本地临时签名，未经 Apple Developer ID 签名和公证。macOS 可能拦截从网络下载的应用。请先核对来源与 SHA-256，也可以从源码构建。

## 画图和管理画布

- 点击左上角的 **＋** 新建空白画布。点击画布名切换、重命名、打开示例或在访达中定位文件。
- 双击空白处添加文字，双击图形或连线进行编辑。回车确认，Shift + 回车在节点里换行。
- 拖动选中图形的圆点连接另一图形，拖动四角方块调整大小。移动节点后连线会跟随。右侧属性面板可调整填充、描边、字号和图标，或切换规整与手绘样式。
- 按住空格拖动画布，按住 ⇧ 多选，按 ⌘G 组合，按 ⇧⌘G 取消组合。拖入 PNG 或 JPEG 可以在图中使用图片。
- 结束编辑后画布自动写入 `~/Library/Application Support/Zhitu/Boards/`。撤销历史仅保留在当前画布的本次编辑中，重要版本请另行导出完整 JSON。

## 用 AI 改图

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

上述操作按选区生效，备份整图前请先取消选择。复制给 AI 的内容仍包含所选文字和几何数据。应用不自动发送数据、调用模型或提供实时多人同步。暂不直接读写 .drawio 和 .excalidraw 工程。

## 开发

Swift AppKit 管理窗口、文件面板、剪贴板和本地存储，WKWebView 加载应用包内的编辑器。构建需要 Apple Silicon Mac 和 Xcode Command Line Tools。运行时无需 Node、网络服务或模型。

```sh
./scripts/build.sh
./scripts/dmg.sh
```

产物在 `dist/`。打包脚本会校验 DMG、只读挂载并比较应用内容，随后卸载并生成 SHA-256 校验文件。

原生自测使用独立的临时画布目录和具名剪贴板。数据测试需要 Node.js，浏览器测试需要 Playwright 和 Chromium，先运行原生自测生成测试图片。

```sh
dist/枝图.app/Contents/MacOS/Zhitu --self-test
cd tests
node --test model.cjs
node editor.cjs
```

详见 [图数据协议](docs/format.md)、[设计与核验记录](docs/DESIGN.md) 和 [首版发布说明](docs/v1.0.0.md)。应用内置 [Rough.js](web/vendor/rough.LICENSE) 和 [Lucide 图标](web/vendor/lucide.LICENSE)，对应许可文本随应用分发。
