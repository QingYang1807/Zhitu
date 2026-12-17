"use strict"
const $ = (query) => document.querySelector(query)
const windows = !!window.zhituDesktop
const native = window.zhituDesktop || window.webkit?.messageHandlers?.local
const shortcut = (label) =>
  windows
    ? label
        .replace(/⇧\s*⌘\s*/g, "Ctrl+Shift+")
        .replace(/⌘\s*/g, "Ctrl+")
        .replace(/⇧\s*/g, "Shift+")
        .replaceAll("⌥", "Alt")
        .replaceAll("↩", "Enter")
    : label
const trashName = windows ? "回收站" : "废纸篓"
const publisher = {
  website: "https://qingyang.ai/",
  releases: "https://github.com/QingYang1807/Zhitu/releases/latest",
  repository: "https://github.com/QingYang1807/Zhitu",
}
const bridge = (action, data = {}) => native.postMessage({ action, ...data })
const esc = Draw.esc
const icon = (name, size = 18) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[name] +
  "</svg>"
const button = (act, name, title, kind = "icon", label = "", attr = "") =>
  '<button data-act="' +
  act +
  '" title="' +
  esc(shortcut(title)) +
  '" aria-label="' +
  esc(shortcut(title)) +
  '" class="' +
  kind +
  '" ' +
  attr +
  ">" +
  (name ? icon(name) : "") +
  label +
  "</button>"
const sep = '<span class="sep"></span>'
const menuItem = (act, name, label, key = "", active = false) =>
  button(
    act,
    name,
    label,
    "menuitem" + (active ? " active" : ""),
    '<span class="ellip">' + esc(label) + "</span><kbd>" + esc(shortcut(key)) + "</kbd>",
  )
const tools = [
  ["select", "MousePointer2", "选择", "V"],
  ["hand", "Hand", "移动画布", "H"],
  null,
  ["rect", "Square", "矩形", "R"],
  ["diamond", "Diamond", "菱形", "D"],
  ["ellipse", "Circle", "椭圆", "O"],
  ["arrow", "ArrowUpRight", "箭头与连接线", "A"],
  ["line", "Minus", "直线", "L"],
  ["pen", "Pencil", "自由画笔", "P"],
  ["text", "Type", "文字", "T"],
  ["note", "StickyNote", "便签", "N"],
  ["image", "Image", "插入图片", "I"],
  null,
  ["eraser", "Eraser", "橡皮擦", "E"],
  ["more", "Shapes", "更多图形", ""],
]
const shapes = {
  rect: ["Square", "矩形"],
  round: ["RectangleHorizontal", "圆角矩形"],
  diamond: ["Diamond", "菱形"],
  ellipse: ["Circle", "椭圆"],
  triangle: ["Triangle", "三角形"],
  hexagon: ["Hexagon", "六边形"],
  database: ["Database", "数据库"],
  note: ["StickyNote", "便签"],
  pen: ["Pencil", "笔迹"],
  text: ["Type", "文字"],
  image: ["Image", "图片"],
  chart: ["LayoutTemplate", "数据图表"],
  arrow: ["ArrowUpRight", "连接线"],
}
const canvas = $("#canvas"),
  view = $("#viewport"),
  editor = $("#editor"),
  modal = $("#modal"),
  menu = $("#menu")
const state = {
  graph: Diagram.empty(),
  key: "",
  selection: new Set(),
  undo: [],
  redo: [],
  tool: "select",
  z: 1,
  tx: 0,
  ty: 0,
  grid: true,
  guides: true,
  snap: false,
  ready: false,
  style: {},
  drag: null,
  editing: null,
  inspect: true,
  space: false,
}
const chosen = () => Diagram.items(state.graph).filter((n) => state.selection.has(n.id))
const current = () => Diagram.subset(state.graph, state.selection)
const screen = (p) => [p[0] * state.z + state.tx, p[1] * state.z + state.ty]
const world = (p) => [(p[0] - state.tx) / state.z, (p[1] - state.ty) / state.z]
const limit = (x, min, max) => Math.min(max, Math.max(min, x))
let toastTimer
function toast(text, warning = false) {
  clearTimeout(toastTimer)
  const el = $("#toast")
  el.textContent = text
  el.className = warning ? "warning" : ""
  el.hidden = false
  toastTimer = setTimeout(() => (el.hidden = true), warning ? 5500 : 2300)
}
function fail(error) {
  toast(error?.message || String(error), true)
}
function run(action) {
  Promise.resolve().then(action).catch(fail)
}
function controls() {
  $("#create").innerHTML = icon("Plus", 17)
  $("#tools").innerHTML = tools
    .map((t) =>
      t
        ? '<button data-tool="' +
          t[0] +
          '" title="' +
          t[2] +
          (t[3] ? "  " + t[3] : "") +
          '" aria-label="' +
          t[2] +
          '">' +
          icon(t[1], 21) +
          "<small>" +
          t[3] +
          "</small></button>"
        : sep,
    )
    .join("")
  $("#history").innerHTML = button("undo", "Undo2", "撤销  ⌘Z") + button("redo", "Redo2", "重做  ⇧⌘Z")
  $("#actions").innerHTML =
    button("gallery", "LayoutTemplate", "图表模板", "outline", "<span>图表</span>") +
    button("png", "Image", "复制图片  ⇧⌘C", "outline", "<span>复制图片</span>") +
    button("ai", "Copy", "复制 AI 数据  ⇧⌘A", "outline", "<span>复制 AI 数据</span>") +
    button("studio", "Sparkles", "AI 绘图", "primary", "AI 绘图") +
    button("import", "ClipboardPaste", "导入 draw.io 或 AI 数据  ⇧⌘V", "", "<span>导入</span>") +
    button("export", "Download", "导出文件", "outline", "<span>导出</span>" + icon("ChevronDown", 14))
  $("#left").innerHTML =
    button("layers", "Layers", "图层") +
    button("grid", "Grid3x3", "显示或隐藏网格") +
    button("guides", "AlignCenterVertical", "智能对齐参考线 · 按住 ⌥ 暂停吸附") +
    button("snap", "MousePointerSquareDashed", "吸附到 10 像素网格") +
    sep +
    button("help", "CircleHelp", "快捷键与帮助  ?")
  $("#right").innerHTML =
    button("out", "Minus", "缩小  ⌘−") +
    button("zoom", "", "缩放比例", "", "100%") +
    button("in", "Plus", "放大  ⌘+") +
    sep +
    button("fit", "Maximize", "适应画布  ⇧1")
}
function hint() {
  const selected = state.selection.size
  $("#hint").textContent = state.space
    ? "拖动平移画布"
    : state.tool === "select"
      ? selected
        ? "已选 " + selected + " 项   ·   复制将包含选区及关联端点"
        : "双击添加文字　·　按住空格拖动画布"
      : ["line", "arrow"].includes(state.tool)
        ? "从图形拖到另一图形即可连接　·　Esc 取消"
        : state.tool === "hand"
          ? shortcut("拖动平移　·　⌘滚动缩放")
          : state.tool === "eraser"
            ? "点击或划过要擦除的元素"
            : "在画布上拖动绘制　·　Esc 取消"
}
function tool(name) {
  state.tool = name
  if (name !== "select") state.selection.clear()
  canvas.dataset.tool = name
  for (const b of document.querySelectorAll("#tools button")) {
    const active = b.dataset.tool === name || (b.dataset.tool === "more" && !tools.some((t) => t?.[0] === name))
    b.classList.toggle("active", active)
    b.setAttribute("aria-pressed", active)
    if (b.dataset.tool === "more") b.innerHTML = icon(active ? shapes[name][0] : "Shapes", 21)
  }
  renderUI()
}
function transform() {
  const s = state
  view.setAttribute("transform", "translate(" + s.tx + " " + s.ty + ") scale(" + s.z + ")")
  canvas.classList.toggle("plain", !s.grid)
  const step = 20 * s.z * 2 ** -Math.floor(Math.log2(s.z) + 0.5)
  canvas.style.backgroundSize = step + "px " + step + "px"
  canvas.style.backgroundPosition = s.tx - step / 2 + "px " + (s.ty - step / 2) + "px"
  $("[data-act=zoom]").textContent = Math.round(s.z * 100) + "%"
}
function zoom(z, p = [canvas.clientWidth / 2, canvas.clientHeight / 2]) {
  const before = world(p)
  state.z = limit(z, 0.02, 8)
  state.tx = p[0] - before[0] * state.z
  state.ty = p[1] - before[1] * state.z
  transform()
  overlay()
}
function fit() {
  const b = Draw.bounds(state.graph)
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  const top = height > 616 ? 85 : 66,
    bottom = height > 616 ? 75 : 58
  state.z = b ? limit(Math.min((width - 110) / b.w, (height - top - bottom - 48) / b.h, 1.18), 0.02, 8) : 1
  if (state.z > 0.98 && state.z < 1.045) state.z = 1
  state.tx = width / 2 - (b ? b.x + b.w / 2 : 0) * state.z
  state.ty = (height + top - bottom) / 2 - (b ? b.y + b.h / 2 : 0) * state.z
  transform()
  overlay()
}
function renderUI() {
  $("#title").innerHTML = "<span>" + esc(state.graph.title) + "</span>" + icon("ChevronDown", 15)
  for (const key of ["undo", "redo"]) $("[data-act=" + key + "]").disabled = !state[key].length
  for (const key of ["grid", "snap", "guides"]) $("[data-act=" + key + "]").setAttribute("aria-pressed", state[key])
  const empty = !state.graph.nodes.length && !state.graph.edges.length
  for (const key of ["png", "ai"]) $("[data-act=" + key + "]").disabled = empty
  $("#empty").hidden = !empty || state.tool !== "select" || !!state.editing
  hint()
  overlay()
  inspector()
  layers()
}
function render() {
  $("#drawing").innerHTML = Draw.content(state.graph, true)
  renderUI()
}
function overlay() {
  const z = state.z,
    graph = state.graph
  const pieces = (state.drag?.guides || []).map(
    (g) =>
      '<line x1="' +
      g[0] +
      '" y1="' +
      g[1] +
      '" x2="' +
      g[2] +
      '" y2="' +
      g[3] +
      '" stroke="#dd4798" stroke-width="' +
      1.4 / z +
      '" stroke-dasharray="5 3" pointer-events="none"/>',
  )
  const stroke = 'stroke="#7755ee" stroke-width="' + 1.5 / z + '"'
  const dot = (p, attr, r = 4) =>
    '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r / z + '" fill="white" ' + stroke + " " + attr + "/>"
  for (const item of chosen()) {
    if (!item.type) {
      const ps = Draw.route(item, graph)
      pieces.push(
        '<polyline points="' +
          ps.map((p) => p.join(",")).join(" ") +
          '" fill="none" ' +
          stroke +
          ' stroke-dasharray="4 3"/>',
      )
      if (state.selection.size === 1) pieces.push(dot(ps[0], 'data-end="from"', 5), dot(ps.at(-1), 'data-end="to"', 5))
      continue
    }
    const d = 4 / z,
      x = item.x - d,
      y = item.y - d,
      w = item.w + 2 * d,
      h = item.h + 2 * d
    pieces.push(
      '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="' +
        h +
        '" fill="none" rx="' +
        2 / z +
        '" ' +
        stroke +
        "/>",
    )
    if (state.selection.size !== 1 || state.tool !== "select") continue
    for (const [corner, px, py, cursor] of [
      ["nw", x, y, "nwse"],
      ["ne", x + w, y, "nesw"],
      ["sw", x, y + h, "nesw"],
      ["se", x + w, y + h, "nwse"],
    ]) {
      pieces.push(
        '<rect x="' +
          (px - d) +
          '" y="' +
          (py - d) +
          '" width="' +
          2 * d +
          '" height="' +
          2 * d +
          '" fill="white" rx="' +
          2 / z +
          '" ' +
          stroke +
          ' data-handle="' +
          corner +
          '" style="cursor:' +
          cursor +
          '-resize"/>',
      )
    }
    for (const [side, delta] of Object.entries(Draw.dirs)) {
      const p = Draw.port(item, side).map((v, i) => v + (delta[i] * 14) / z)
      pieces.push(dot(p, 'data-port="' + side + '"', 4))
    }
  }
  if (state.drag?.kind === "box") {
    const box = state.drag.box
    if (box)
      pieces.push(
        '<rect x="' +
          box.x +
          '" y="' +
          box.y +
          '" width="' +
          box.w +
          '" height="' +
          box.h +
          '" fill="#7258ed12" ' +
          stroke +
          "/>",
      )
  }
  if (state.drag?.target) {
    const n = state.drag.target
    pieces.push(
      '<rect x="' +
        (n.x - 3) +
        '" y="' +
        (n.y - 3) +
        '" width="' +
        (n.w + 6) +
        '" height="' +
        (n.h + 6) +
        '" fill="#7258ed17" ' +
        stroke +
        "/>",
    )
  }
  $("#overlay").innerHTML = pieces.join("")
}
const browserStore = {
  list() {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith("zt-doc-"))
      .map((k) => {
        const data = JSON.parse(localStorage[k])
        return { key: k.slice(7), title: data.graph.title, time: data.time }
      })
      .sort((a, b) => b.time - a.time)
  },
  read(key) {
    return JSON.parse(localStorage["zt-doc-" + key]).graph
  },
  write(key, graph) {
    localStorage.setItem("zt-doc-" + key, JSON.stringify({ graph, time: Date.now() }))
  },
}
const listDocs = async () => (native ? await bridge("list") : browserStore.list())
let latestSave = 0
async function save() {
  const token = ++latestSave
  $("#saved").textContent = "保存中…"
  const key = state.key,
    graph = state.graph
  const write = native
    ? bridge("write", { key, text: JSON.stringify(graph) })
    : Promise.resolve().then(() => browserStore.write(key, graph))
  return write.then(
    () => {
      if (token === latestSave) {
        state.saveFailed = false
        $("#saved").innerHTML = icon("CheckCheck", 16) + "本地已保存"
      }
      return true
    },
    (e) => {
      if (token === latestSave) {
        state.saveFailed = true
        $("#saved").textContent = "保存失败"
      }
      fail("保存失败，请导出 JSON 备份。" + e)
      return false
    },
  )
}
function activate(graph, key = Diagram.id("doc")) {
  if (state.saveFailed && state.key) throw new Error(shortcut("当前画布尚未保存，请先导出 JSON 备份，再按 ⌘S 重试"))
  state.graph = Diagram.validate(graph)
  state.key = key
  state.undo = []
  state.redo = []
  state.selection.clear()
  state.inspect = true
  state.drag = null
  tool("select")
  fit()
  render()
  return save()
}
async function openDoc(key) {
  const graph = native ? JSON.parse(await bridge("read", { key })) : browserStore.read(key)
  await activate(graph, key)
}
function commit(before) {
  let graph
  try {
    graph = Diagram.validate(state.graph)
  } catch (error) {
    state.graph = before
    state.selection.clear()
    render()
    return fail(error)
  }
  if (JSON.stringify(before) !== JSON.stringify(graph)) {
    state.undo.push(before)
    if (state.undo.length > 80) state.undo.shift()
    state.redo = []
    state.graph = graph
    save()
  }
  state.selection = new Set([...state.selection].filter((k) => Diagram.find(state.graph, k)))
  render()
}
function change(fn) {
  const before = Diagram.copy(state.graph)
  fn()
  commit(before)
}
function historyStep(reverse) {
  const a = reverse ? state.redo : state.undo,
    b = reverse ? state.undo : state.redo
  if (!a.length) return
  b.push(state.graph)
  state.graph = a.pop()
  state.selection.clear()
  render()
  save()
}
function select(keys, inspect = true) {
  const ids = new Set(keys)
  const groups = new Set(
    Diagram.items(state.graph)
      .filter((n) => ids.has(n.id) && n.group)
      .map((n) => n.group),
  )
  Diagram.items(state.graph).forEach((n) => {
    if (groups.has(n.group)) ids.add(n.id)
  })
  state.selection = ids
  state.inspect = inspect
  renderUI()
}
function remove(keys = state.selection) {
  const g = state.graph
  g.edges = g.edges.filter((e) => !keys.has(e.id) && !keys.has(e.from) && !keys.has(e.to))
  g.nodes = g.nodes.filter((n) => !keys.has(n.id))
  state.selection.clear()
}
function insert(graph) {
  const map = new Map()
  const remap = (id) => {
    if (!map.has(id)) map.set(id, Diagram.id("i"))
    return map.get(id)
  }
  const g = Diagram.copy(graph)
  for (const n of Diagram.items(g)) {
    n.id = remap(n.id)
    if (n.group) n.group = remap(n.group)
    if (n.type) {
      n.x += 25
      n.y += 25
      continue
    }
    for (const key of ["from", "to"]) n[key] = Array.isArray(n[key]) ? n[key].map((t) => t + 25) : remap(n[key])
  }
  change(() => {
    state.graph.nodes.push(...g.nodes)
    state.graph.edges.push(...g.edges)
    state.selection = new Set(Diagram.items(g).map((n) => n.id))
    state.inspect = true
  })
}
function layers() {
  const panel = $("#layers")
  if (panel.hidden) return
  panel.innerHTML =
    '<div class="row heading">图层' +
    button("layers", "X", "收起图层") +
    "</div>" +
    [...state.graph.nodes]
      .reverse()
      .concat([...state.graph.edges].reverse())
      .map((n) =>
        menuItem(
          "layer:" + n.id,
          shapes[n.type || "arrow"][0],
          n.text || n.label || shapes[n.type || "arrow"][1],
          "",
          state.selection.has(n.id),
        ),
      )
      .join("")
}
function inspector() {
  const panel = $("#inspector"),
    items = chosen(),
    n = items[0]
  panel.hidden = !n || !state.inspect || !!state.editing
  if (panel.hidden) return
  const stroke = ["#30374d", "#497ae2", "#7951d7", "#139673", "#e57c48", "#cc495b"]
  const fills = [
    "none",
    "#ffffff",
    "#e5f0ff",
    "#efe8ff",
    "#ddf8ed",
    "#fff3ce",
    "#ffebdf",
    "#ffe4ea",
    "#f4e6dd",
    "#ebedf3",
    "#d2e6fc",
    "#e4d6ff",
    "#fff0a7",
  ]
  const palette = (key, colors, base) =>
    '<div class="palette">' +
    colors
      .map(
        (c) =>
          '<button title="' +
          (c === "none" ? "透明" : c) +
          '" data-act="prop:' +
          key +
          ":" +
          c +
          '" style="background-color:' +
          c +
          '" class="' +
          (c === "none" ? "none " : "") +
          ((n[key] || base) === c ? "chosen" : "") +
          '"></button>',
      )
      .join("") +
    '<label class="swatch" title="自定颜色"><input aria-label="自定颜色" type="color" data-prop="' +
    key +
    '" value="' +
    (n[key] && n[key] !== "none" ? n[key] : "#5555ff") +
    '"></label></div>'
  const segment = (key, options, base) =>
    '<div class="row segment">' +
    options
      .map(([v, t]) => button("prop:" + key + ":" + v, "", t, (n[key] ?? base) === v ? "active" : "", t))
      .join("") +
    "</div>"
  const node = n.type && !["pen", "image", "chart"].includes(n.type),
    edge = !n.type,
    hasShape = items.some((i) => i.type && !["image", "text", "pen", "chart"].includes(i.type))
  const title = items.length === 1 ? shapes[n.type || "arrow"][1] : "已选 " + items.length + " 项"
  let html = '<div class="row heading">' + title + button("collapse", "X", "收起属性") + "</div>"
  const units = Arrange.groups(items)
  if (units.length > 1) {
    html +=
      '<h4>对齐</h4><div class="row">' +
      [
        "AlignStartVertical",
        "AlignCenterVertical",
        "AlignEndVertical",
        "AlignStartHorizontal",
        "AlignCenterHorizontal",
        "AlignEndHorizontal",
      ]
        .map((ico, i) => button("align:" + i, ico, ["左对齐", "水平居中", "右对齐", "顶对齐", "垂直居中", "底对齐"][i]))
        .join("") +
      "</div>"
    if (units.length >= 3)
      html +=
        '<div class="row distribute">' +
        button("align:6", "", "水平等距", "outline", "水平等距") +
        button("align:7", "", "垂直等距", "outline", "垂直等距") +
        "</div>"
  }
  if (items.length === 1 && n.type === "chart")
    html += button("edit", "SquarePen", "编辑图表数据", "primary dataEdit", "编辑图表数据")
  if (items.some((i) => !["image", "chart", "text"].includes(i.type))) {
    html += "<h4>描边</h4>" + palette("stroke", stroke, "#30374d")
    html +=
      "<h4>线宽</h4>" +
      segment(
        "width",
        [
          [1, "细"],
          [2, "中"],
          [4, "粗"],
          [7, "加粗"],
        ],
        2,
      )
    html +=
      '<h4>线条</h4><div class="row">' +
      segment(
        "sketch",
        [
          [false, "规整"],
          [true, "手绘"],
        ],
        false,
      ) +
      button("prop:dash:" + !n.dash, "SquareDashed", "虚线", "icon " + (n.dash ? "active" : "")) +
      "</div>"
  }
  if (hasShape) html += "<h4>填充</h4>" + palette("fill", fills, "#ffffff")
  if (edge) {
    html +=
      '<h4>连接方式</h4><div class="row">' +
      segment(
        "route",
        [
          ["straight", "直线"],
          ["elbow", "折线"],
        ],
        "straight",
      ) +
      button("prop:arrow:" + (n.arrow === false), "MoveRight", "箭头", "icon " + (n.arrow !== false ? "active" : "")) +
      "</div>"
    if (items.length === 1) html += menuItem("reverse", "RefreshCw", "反转方向")
  }
  if (node || edge) {
    html +=
      '<h4>文字</h4><div class="row"><select aria-label="字号" data-prop="font">' +
      [...new Set([10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 64, n.font || (edge ? 15 : 18)])]
        .sort((a, b) => a - b)
        .map((v) => "<option " + (v === (n.font || (edge ? 15 : 18)) ? "selected" : "") + ">" + v + "</option>")
        .join("") +
      "</select>" +
      button("prop:bold:" + !n.bold, "Bold", "加粗", "icon " + (n.bold ? "active" : "")) +
      ["left", "center", "right"]
        .map((v, i) =>
          button(
            "prop:align:" + v,
            ["AlignLeft", "AlignCenter", "AlignRight"][i],
            ["左对齐", "居中", "右对齐"][i],
            "icon " + ((n.align || "center") === v ? "active" : ""),
          ),
        )
        .join("") +
      '</div><div style="margin-top:8px">' +
      palette("color", stroke, "#20263b") +
      "</div>"
    if (items.length === 1)
      html +=
        '<div class="row" style="margin-top:9px">' +
        button("edit", "SquarePen", "编辑文字", "", "文字") +
        (node ? button("symbols", n.icon || "Shapes", "添加或更换图标", "", "图标") : "") +
        "</div>"
  }
  panel.innerHTML =
    html +
    '<hr><div class="row">' +
    button("front", "ArrowUpToLine", "置顶") +
    button("back", "ArrowDownToLine", "置底") +
    button("duplicate", "Copy", "创建副本  ⌘D") +
    (items.length > 1
      ? button(n.group ? "ungroup" : "group", n.group ? "Ungroup" : "Group", n.group ? "取消组合" : "组合")
      : "") +
    '<div class="grow"></div>' +
    button("delete", "Trash2", "删除", "icon danger") +
    "</div>"
  panel.style.left = ""
  panel.style.right = ""
  const b = Draw.bounds(state.graph, 0, state.selection)
  if (b && screen([b.x + b.w / 2, 0])[0] > canvas.clientWidth - 268 && $("#layers").hidden) {
    panel.style.left = "18px"
    panel.style.right = "auto"
  }
}
function property(name, value) {
  change(() => {
    for (const n of chosen()) {
      if (["fill", "icon", "align"].includes(name) && !n.type) continue
      if (["arrow", "route"].includes(name) && n.type) continue
      n[name] = value
      if (name === "route" && value === "straight") {
        delete n.start
        delete n.end
      }
    }
  })
}

async function clipboard(value, kind = "text") {
  if (native) return bridge("copy", { kind, value })
  if (kind !== "png") return navigator.clipboard.writeText(value)
  const binary = atob(value.split(",")[1])
  const blob = new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], { type: "image/png" })
  return navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])
}
async function copyTo(kind) {
  const graph = current()
  if (!Diagram.items(graph).length) return
  const scope = state.selection.size ? "选区" : "整图"
  if (kind === "png") {
    await clipboard(await Draw.png(graph), "png")
    return toast("已复制" + scope + "图片，可直接粘贴")
  }
  if (kind === "ai") {
    await clipboard(JSON.stringify(Diagram.exchange(state.graph, state.selection), null, 2))
    return toast("已复制" + scope + " AI 数据 · " + graph.nodes.length + " 个节点，" + graph.edges.length + " 条连线")
  }
  if (kind === "mermaid") {
    await clipboard(Diagram.mermaid(graph))
    return toast("已复制 Mermaid 流程图")
  }
  await clipboard(JSON.stringify({ ...graph, clipboard: "zhitu/elements" }))
  if (kind === "cut") change(() => remove())
  toast(kind === "cut" ? "已剪切" : "已复制图形")
}
async function download(kind) {
  const graph = kind === "ai.json" ? Diagram.exchange(state.graph, state.selection) : current()
  const filename = graph.title.replace(/[\/\\:]/g, "_") + (state.selection.size ? "-选区" : "") + "." + kind
  const value =
    kind === "drawio"
      ? Drawio.encode(graph)
      : kind === "png"
        ? await Draw.png(graph)
        : kind === "svg"
          ? Draw.svg(graph, false)
          : kind === "mmd"
            ? Diagram.mermaid(graph)
            : JSON.stringify(graph, null, 2)
  if (native) {
    if (!(await bridge("export", { filename, kind, value }))) return
  } else {
    const a = document.createElement("a")
    a.download = filename
    a.href =
      kind === "png"
        ? value
        : URL.createObjectURL(new Blob([value], { type: kind === "svg" ? "image/svg+xml" : "text/plain" }))
    a.click()
    if (kind !== "png") setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  toast("已导出 " + filename)
}
function popup(html, anchor) {
  menu.innerHTML = html
  menu.hidden = false
  const box = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor
  const top = canvas.getBoundingClientRect().top
  const rect = menu.getBoundingClientRect()
  const x = box.left + rect.width > canvas.clientWidth - 10 ? (box.right || box.left) - rect.width : box.left
  const y = (box.bottom || box.top) - top + 6
  menu.style.left = limit(x, 8, canvas.clientWidth - rect.width - 8) + "px"
  menu.style.top =
    limit(
      y + rect.height > canvas.clientHeight - 8 ? box.top - top - rect.height - 6 : y,
      8,
      canvas.clientHeight - rect.height - 8,
    ) + "px"
}
function dialog(title, html, wide = false) {
  menu.hidden = true
  modal.className = wide ? "wide" : ""
  modal.innerHTML = '<div class="row top"><h2>' + title + "</h2>" + button("close", "X", "关闭") + "</div>" + html
  if (!modal.open) modal.showModal()
}
function showImport(input = "") {
  if (input.trimStart().startsWith("<")) return importDrawio(input)
  dialog(
    "导入图数据",
    '<p>打开 .drawio、XML、枝图文件，或粘贴 AI 返回的 JSON。</p><div class="cols"><textarea id="json" aria-label="图数据 JSON" placeholder="在这里粘贴 JSON 或 Markdown 代码块…" spellcheck="false"></textarea><div id="preview">图形预览</div></div><div id="report" role="status"></div><footer>' +
      button("open", "FolderOpen", "打开文件", "outline", "打开 draw.io / JSON") +
      '<div class="grow"></div><select id="mode" aria-label="导入方式"><option value="new">新建画布</option><option value="merge">按 ID 合并</option><option value="replace">替换当前画布</option></select><button class="primary" id="apply" disabled>确认导入</button></footer>',
    true,
  )
  const source = $("#json"),
    mode = $("#mode"),
    report = $("#report"),
    apply = $("#apply")
  const previewArea = $("#preview")
  previewArea.setAttribute("role", "button")
  previewArea.tabIndex = 0
  previewArea.title = "点击放大或收起预览"
  previewArea.setAttribute("aria-label", previewArea.title)
  previewArea.onclick = () => {
    if (!result) return
    const expanded = previewArea.parentElement.classList.toggle("expanded")
    previewArea.setAttribute("aria-expanded", String(expanded))
  }
  previewArea.onkeydown = (e) => {
    if (e.key === "Enter" || e.code === "Space") {
      e.preventDefault()
      previewArea.click()
    }
  }
  let result
  function preview(reset = false) {
    apply.disabled = true
    result = null
    $("#preview").textContent = "图形预览"
    report.className = ""
    report.textContent = ""
    if (!source.value.trim()) return
    try {
      const raw = Diagram.parse(source.value)
      const isPatch = raw.format === Diagram.patch
      if (reset) mode.value = isPatch || raw.scope === "selection" ? "merge" : "new"
      mode.disabled = isPatch
      const graph = Diagram.prepare(raw, state.graph, mode.value)
      previewArea.innerHTML = Draw.svg(graph, false)
      const d = Diagram.diff(state.graph, graph)
      report.textContent =
        mode.value === "new"
          ? "新画布 · " + graph.nodes.length + " 个节点，" + graph.edges.length + " 条连线"
          : "新增 " +
            d.added.length +
            "　修改 " +
            d.changed.length +
            "　删除 " +
            d.removed.length +
            (d.removed.length ? "（含关联连线）" : "") +
            (graph.title !== state.graph.title ? "　画布更名为「" + graph.title + "」" : "")
      if (mode.value !== "new" && d.removed.length) report.className = "error"
      if (mode.value !== "new") {
        const label = (g, id) => {
          const n = Diagram.find(g, id)
          return (n.text || n.label || n.id).replace(/\s+/g, " ").slice(0, 28)
        }
        const lines = [
          ...d.removed.map((id) => "删除 · " + label(state.graph, id)),
          ...d.changed.map((id) => {
            const before = label(state.graph, id),
              after = label(graph, id)
            return "修改 · " + before + (before !== after ? " → " + after : "") + "  (" + id + ")"
          }),
          ...d.added.map((id) => "新增 · " + label(graph, id)),
        ]
        if (lines.length) {
          const detail = document.createElement("div")
          detail.className = "differences"
          detail.textContent = lines.join("\n")
          report.append(detail)
        }
      }
      apply.textContent = mode.value === "new" ? "创建画布" : mode.value === "replace" ? "确认替换" : "应用修改"
      result = graph
      apply.disabled = false
    } catch (e) {
      report.className = "error"
      report.textContent =
        e instanceof SyntaxError
          ? "JSON 格式有误，请检查括号、逗号或引号。" + String(e.message).slice(0, 100)
          : e.message
    }
  }
  source.oninput = () => preview(true)
  mode.onchange = () => preview()
  apply.onclick = () => {
    if (!result) return
    modal.close()
    if (mode.value === "new") return run(() => activate(result))
    state.selection.clear()
    change(() => (state.graph = result))
    fit()
    toast(shortcut("修改已应用 · ⌘Z 可撤销"))
  }
  source.value = input
  source.focus()
  preview(true)
}
function about() {
  dialog(
    "关于枝图与更新",
    '<div class="product"><img src="logo.svg" width="52" height="52" alt=""><div><b>枝图 Zhitu</b><p>版本 <span id="appVersion">1.2.0</span> · ' +
      (windows ? "Windows x64" : "macOS Apple Silicon") +
      "</p></div></div>" +
      '<p class="credit">由 <strong>林清扬 · Lin Qingyang</strong> 开发与发布</p>' +
      '<div class="contacts">' +
      button(
        "external:website",
        "Globe",
        "访问作者网站",
        "contact",
        "<span>作者网站</span><strong>qingyang.ai</strong>" + icon("ArrowUpRight", 16),
      ) +
      button(
        "external:repository",
        "GitBranch",
        "访问源码仓库",
        "contact",
        "<span>项目主页</span><strong>QingYang1807 / Zhitu</strong>" + icon("ArrowUpRight", 16),
      ) +
      "</div><p>从 GitHub Releases 获取官方安装包、版本说明与 SHA-256 校验文件。</p>" +
      button("external:releases", "Download", "打开 GitHub 最新发布页", "primary updates", "查看最新版与下载") +
      '<p class="copyright">© 2026 林清扬 · PolyForm Noncommercial 1.0.0<br>商业使用请先联系作者获取授权。</p>',
  )
}
function help() {
  dialog(
    "使用枝图",
    shortcut(
      '<p>在「图表」中使用模板，双击统计图可改数据。在「AI 绘图」中配置兼容模型，讨论或直接生成图表。用 ⌘O 导入 draw.io 文件。</p><p>多选后可对齐、等距分布。按住 ⌥ 拖动暂停智能对齐。拖动图形四周的圆点可连接其他图形，拖动方块可调整大小。双击形状或线条即可输入文字。</p><hr><p><b>与 AI 协作</b>　复制 AI 数据，粘贴到对话中再说明需求。将回复的 JSON 粘回画布，检查预览后应用。未选中时复制整图，选中时包含选区内的连线及所选连线两端的节点。图片只传引用，完整 JSON 文件含原图。</p><div class="keys">',
    ) +
      [
        ["复制图片", "⇧ ⌘ C"],
        ["复制 AI 数据", "⇧ ⌘ A"],
        ["导入 AI 数据", "⇧ ⌘ V"],
        ["新建画布 / 打开文件", "⌘ N / ⌘ O"],
        ["撤销 / 重做", "⌘ Z / ⇧ ⌘ Z"],
        ["创建副本 / 组合", "⌘ D / ⌘ G"],
        ["移动画布", "空格 + 拖动"],
        ["缩放 / 适应画布", "⌘ 滚动 / ⇧ 1"],
        ["取消操作", "Esc"],
      ]
        .map((p) => "<span>" + p[0] + "</span><kbd>" + shortcut(p[1]) + "</kbd>")
        .join("") +
      "</div><footer>" +
      button("about", "Globe", "关于枝图与更新", "outline", "林清扬 · 关于枝图与更新") +
      "</footer>",
  )
}
function rename() {
  dialog(
    "重命名画布",
    '<input id="newTitle" maxlength="100" aria-label="画布名称"><footer>' +
      button("close", "", "取消", "", "取消") +
      '<button id="rename" class="primary">保存</button></footer>',
  )
  const field = $("#newTitle")
  field.value = state.graph.title
  field.select()
  $("#rename").onclick = () => {
    if (!field.value.trim()) return
    change(() => (state.graph.title = field.value.trim()))
    modal.close()
  }
  field.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) $("#rename").click()
  }
}
function trashBoard() {
  dialog(
    "移到" + trashName + "？",
    "<p>「" +
      esc(state.graph.title) +
      "」会移到" +
      trashName +
      "，之后可从那里恢复。也可以先导出 JSON 留存。</p><footer>" +
      button("close", "", "取消", "", "取消") +
      '<button class="danger outline" id="confirmTrash">移到' +
      trashName +
      "</button></footer>",
  )
  $("#confirmTrash").onclick = () =>
    run(async () => {
      modal.close()
      await bridge("trash", { key: state.key })
      state.key = ""
      await resume()
      toast("画布已移到" + trashName)
    })
}
async function addImage(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  const scale = Math.min(1, 520 / img.width, 420 / img.height),
    w = Math.max(1, img.width * scale),
    h = Math.max(1, img.height * scale)
  const p = world([canvas.clientWidth / 2, canvas.clientHeight / 2])
  const n = { id: Diagram.id("img"), type: "image", x: p[0] - w / 2, y: p[1] - h / 2, w, h, src }
  change(() => state.graph.nodes.push(n))
  tool("select")
  select([n.id])
}
function inputFile(file) {
  if (!file) return
  if (modal.open) modal.close()
  if (["image/jpeg", "image/png"].includes(file.type)) {
    const reader = new FileReader()
    reader.onload = () => run(() => addImage(reader.result))
    return reader.readAsDataURL(file)
  }
  run(async () => showImport(await file.text()))
}
async function openFile(imageOnly) {
  if (native) {
    const file = await bridge("open", { imageOnly })
    if (!file) return
    if (modal.open) modal.close()
    if (file.image) return addImage(file.value)
    return showImport(file.value)
  }
  const field = $("#openfile")
  field.accept = (imageOnly ? "" : ".json,.zhitu,.drawio,.xml,") + "image/png,image/jpeg"
  field.value = ""
  field.click()
}
async function pasteText(text) {
  if (!text.trim()) return
  if (/^\s*<(?:\?xml|mxfile|mxGraphModel|diagram)\b/i.test(text)) return importDrawio(text)
  if (/^\s*[{[]/.test(text) || text.includes("\x60\x60\x60")) {
    if (text.includes('"zhitu/elements"')) {
      const graph = Diagram.parse(text)
      if (graph.clipboard === "zhitu/elements") return insert(Diagram.validate(graph))
    }
    return showImport(text)
  }
  const p = world([canvas.clientWidth / 2, canvas.clientHeight / 2])
  const n = {
    id: Diagram.id("t"),
    type: "text",
    x: p[0] - 140,
    y: p[1] - 40,
    w: 280,
    h: 80,
    text: text.slice(0, 10000),
    font: 18,
  }
  change(() => state.graph.nodes.push(n))
  select([n.id])
}
async function action(cmd, anchor = $("#title")) {
  if (!state.ready) return
  if (cmd === "close") return modal.close()
  const split = cmd.indexOf(":"),
    value = cmd.slice(split + 1)
  if (cmd.startsWith("external:") && Object.hasOwn(publisher, value)) {
    if (native) return bridge("external", { key: value })
    window.open(publisher[value], "_blank", "noopener,noreferrer")
    return
  }
  if (cmd.startsWith("doc:")) return openDoc(value)
  if (cmd.startsWith("layer:")) {
    tool("select")
    return select([value])
  }
  if (cmd.startsWith("tool:")) return tool(value)
  if (cmd.startsWith("save:")) return download(value)
  if (cmd.startsWith("zoom:")) return zoom(Number(value))
  if (cmd.startsWith("prop:")) {
    const [name, v] = value.split(":")
    return property(name, v === "true" ? true : v === "false" ? false : name === "width" ? Number(v) : v)
  }
  if (cmd.startsWith("align:")) {
    const units = Arrange.groups(chosen())
    const min = Number(value) >= 6 ? 3 : 2
    if (units.length < min) return toast("请至少选择 " + min + " 个独立图形或组合")
    return change(() => Arrange.apply(units, Number(value)))
  }
  const one = chosen()[0]
  switch (cmd) {
    case "about":
      return about()
    case "gallery":
      return gallery()
    case "studio":
      return studio()
    case "provider":
      return settings()
    case "library":
      return popup(
        menuItem("new", "FilePlus2", "新建画布", "⌘N") +
          menuItem("open", "FolderOpen", "打开文件", "⌘O") +
          menuItem("rename", "PencilLine", "重命名") +
          menuItem("example", "LayoutTemplate", "新建示例") +
          (native
            ? menuItem("reveal", "Folder", windows ? "在文件资源管理器中显示" : "在访达中显示") +
              menuItem("trash", "Trash2", "将当前画布移到" + trashName + "…")
            : "") +
          menuItem("about", "Globe", "关于枝图与更新", "林清扬") +
          '<hr><div class="caption">本地画布</div>' +
          (await listDocs())
            .map((d) =>
              menuItem("doc:" + d.key, "FileText", d.title, d.key === state.key ? "✓" : "", d.key === state.key),
            )
            .join(""),
        anchor,
      )
    case "trash":
      return trashBoard()
    case "reveal":
      return bridge("reveal", { key: state.key })
    case "new":
      return activate(Diagram.empty())
    case "example":
      return activate(example())
    case "open":
      return openFile(false)
    case "image":
      return openFile(true)
    case "rename":
      return rename()
    case "save":
      await save()
      return
    case "export":
      return popup(
        '<div class="caption">' +
          (state.selection.size ? "导出选区与关联端点" : "导出整图") +
          "</div>" +
          menuItem("save:ai.json", "Sparkles", "AI 数据与编辑指令", "JSON") +
          menuItem("save:drawio", "Workflow", "draw.io 可编辑文件", "DRAWIO") +
          menuItem("save:json", "FileJson", "可编辑图数据（含图片）", "JSON") +
          menuItem("save:png", "FileImage", "高清图片", "PNG") +
          menuItem("save:svg", "FileCode", "矢量图", "SVG") +
          '<hr><div class="caption">仅流程与关系，省略笔迹和布局</div>' +
          menuItem("mermaid", "Copy", "复制 Mermaid") +
          menuItem("save:mmd", "GitBranch", "导出 Mermaid", "MMD"),
        anchor,
      )
    case "import":
      return showImport()
    case "help":
      return help()
    case "guides":
    case "grid":
    case "snap":
      state[cmd] = !state[cmd]
      transform()
      renderUI()
      return
    case "layers":
      $("#layers").hidden = !$("#layers").hidden
      renderUI()
      return
    case "more":
      return popup(
        ["round", "triangle", "hexagon", "database"].map((t) => menuItem("tool:" + t, ...shapes[t])).join(""),
        anchor,
      )
    case "symbols":
      return popup(
        '<div class="symbols">' +
          ["", ...Diagram.symbols].map((s) => button("prop:icon:" + s, s || "X", s || "移除图标")).join("") +
          "</div>",
        anchor,
      )
    case "selectAll":
      tool("select")
      return select(Diagram.items(state.graph).map((n) => n.id))
    case "collapse":
      state.inspect = false
      return inspector()
    case "edit":
      return edit(one)
    case "undo":
    case "redo":
      return historyStep(cmd === "redo")
    case "delete":
      if (one) change(() => remove())
      return
    case "duplicate":
      if (one) insert(current())
      return
    case "ai":
    case "png":
    case "mermaid":
    case "copy":
    case "cut":
      if (cmd === "cut" && !one) return
      return copyTo(cmd)
    case "paste": {
      if (!native) return pasteText(await navigator.clipboard.readText())
      const data = await bridge("paste")
      return data.image ? addImage(data.value) : pasteText(data.value)
    }
    case "reverse":
      return change(() => {
        const from = one.from,
          start = one.start || "auto"
        one.from = one.to
        one.to = from
        one.start = one.end || "auto"
        one.end = start
      })
    case "group":
    case "ungroup": {
      const key = Diagram.id("g")
      return change(() =>
        chosen().forEach((n) => {
          if (cmd === "group") n.group = key
          else delete n.group
        }),
      )
    }
    case "front":
    case "back":
      return change(() => {
        for (const k of ["nodes", "edges"]) {
          const a = state.graph[k],
            selected = a.filter((n) => state.selection.has(n.id)),
            others = a.filter((n) => !state.selection.has(n.id))
          state.graph[k] = cmd === "front" ? [...others, ...selected] : [...selected, ...others]
        }
      })
    case "fit":
      return fit()
    case "in":
    case "out":
      return zoom(state.z * (cmd === "in" ? 1.2 : 1 / 1.2))
    case "zoom":
      return popup(
        [0.5, 0.75, 1, 1.5, 2].map((v) => menuItem("zoom:" + v, "", v * 100 + "%")).join("") +
          menuItem("fit", "Maximize", "适应画布", "⇧1"),
        anchor,
      )
  }
}
document.addEventListener("pointerdown", (e) => {
  if (!menu.contains(e.target)) menu.hidden = true
})
document.addEventListener("click", (e) => {
  const b = e.target.closest("button")
  if (!b || b.disabled) return
  const t = b.dataset.tool
  menu.hidden = true
  if (t && !["image", "more"].includes(t)) return tool(t)
  if (t || b.dataset.act) run(() => action(t || b.dataset.act, b))
})
$("#inspector").onchange = (e) => {
  if (e.target.dataset.prop)
    property(e.target.dataset.prop, e.target.type === "color" ? e.target.value : Number(e.target.value))
}
$("#openfile").onchange = (e) => inputFile(e.target.files[0])
window.addEventListener("dragover", (e) => e.preventDefault())
window.addEventListener("drop", (e) => {
  e.preventDefault()
  inputFile(e.dataTransfer.files[0])
})
window.addEventListener("paste", (e) => {
  if (e.target.matches("input,textarea") || modal.open) return
  e.preventDefault()
  const image = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"))
  if (image) return inputFile(image)
  run(() => pasteText(e.clipboardData.getData("text/plain")))
})
window.addEventListener("resize", () => {
  if (state.ready && !state.drag && !state.editing) fit()
})
async function resume(first = false) {
  const docs = await listDocs()
  if (!docs.length) return activate(first ? example() : Diagram.empty())
  return openDoc(docs[0].key).catch(async (error) => {
    await activate(Diagram.empty())
    fail("上次的画布无法读取，原文件已保留。" + error)
  })
}
function start() {
  controls()
  run(async () => {
    await resume(true)
    state.ready = true
  })
}
