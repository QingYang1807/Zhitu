// Regenerate from a local lucide-react 0.468.0 installation.
const fs = require("node:fs")
const path = require("node:path")
const { renderToStaticMarkup } = require("react-dom/server")
const { createElement } = require("react")
const lucide = require("lucide-react")
const names =
  `MousePointer2 Hand Square RectangleHorizontal Diamond Circle Triangle Hexagon Database ArrowUpRight Minus Pencil Type StickyNote Eraser Image Shapes
Sparkles Undo2 Redo2 ChevronDown Download Upload Copy Check CheckCheck Plus Maximize Maximize2 ZoomIn ZoomOut PanelLeft PanelRight
Layers Grid2x2 Grid3x3 CircleHelp Ellipsis X FolderOpen FilePlus2 Save FileJson FileImage FileCode CodeXml ClipboardPaste ClipboardCopy
Trash2 ArrowUpToLine ArrowDownToLine Files Bold AlignLeft AlignCenter AlignRight SlidersHorizontal Settings2 Scissors Lock LockOpen
Group Ungroup AlignStartVertical AlignCenterVertical AlignEndVertical AlignStartHorizontal AlignCenterHorizontal AlignEndHorizontal AlignHorizontalSpaceAround AlignVerticalSpaceAround
ArrowRight ArrowLeft ArrowUp ArrowDown CornerDownRight MoveRight MoveHorizontal PencilLine PenTool Spline Waypoints GitBranch MousePointerSquareDashed
MessageCircleMore MessagesSquare MessageSquareMore Bot BookOpen Headphones Headset CircleCheck CheckCircle2 Send Lightbulb Mail User Users BrainCircuit Monitor Smartphone Cloud Server Boxes FileText Folder Globe Search Zap Heart Star Flag Smile Target LayoutTemplate SquareDashed Eye EyeOff TriangleAlert RefreshCw List ListTree CircleDot Menu HardDrive FileDown FileUp PaintBucket Pipette ClipboardList Keyboard Command RotateCcw Mouse Box SquarePen TextCursor Move Octagon Play Workflow Split PanelTop`.split(
    /\s+/,
  )
const icons = {}
for (const name of names) {
  if (!lucide[name]) {
    console.log("missing", name)
    continue
  }
  icons[name] = renderToStaticMarkup(createElement(lucide[name])).replace(/^<svg[^>]+>|<\/svg>$/g, "")
}
fs.writeFileSync(
  "web/vendor/icons.js",
  "// Lucide • see lucide.LICENSE\nconst icons = " + JSON.stringify(icons, null, 2) + "\n",
)
fs.copyFileSync(
  path.join(path.dirname(require.resolve("lucide-react/package.json")), "LICENSE"),
  "web/vendor/lucide.LICENSE",
)
