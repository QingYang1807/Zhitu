"use strict"
const eventPoint = (e) => [e.clientX, e.clientY - canvas.getBoundingClientRect().top]
const snap = (x) => (state.snap ? Math.round(x / 10) * 10 : Diagram.round(x))
const point = (e) => world(eventPoint(e)).map(snap)
function box(a, b) {
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    w: Math.max(1, Math.abs(a[0] - b[0])),
    h: Math.max(1, Math.abs(a[1] - b[1])),
  }
}
function hit(p) {
  const pad = 6 / state.z
  return [...state.graph.nodes]
    .reverse()
    .find(
      (n) =>
        n.type !== "pen" &&
        p[0] >= n.x - pad &&
        p[0] <= n.x + n.w + pad &&
        p[1] >= n.y - pad &&
        p[1] <= n.y + n.h + pad,
    )
}
function edit(n, before = Diagram.copy(state.graph)) {
  if (!n || ["pen", "image"].includes(n.type)) return
  if (n.type === "chart") return gallery(n)
  state.editing = { id: n.id, before }
  const p = screen(n.type ? Draw.mid(n) : Draw.labelAt(Draw.route(n, state.graph)))
  const width = limit((n.w || 180) * state.z, 170, Math.min(520, canvas.clientWidth - 20))
  const size = limit((n.font || 18) * state.z, 13, 48)
  editor.hidden = false
  editor.value = n.type ? n.text || "" : n.label || ""
  editor.maxLength = 10000
  editor.style.width = width + "px"
  editor.style.left = limit(p[0] - width / 2, 5, canvas.clientWidth - width - 5) + "px"
  editor.style.fontSize = size + "px"
  editor.style.fontWeight = n.bold ? "600" : "400"
  editor.style.textAlign = n.align || "center"
  editor.oninput = () => {
    editor.style.height = "auto"
    const height = Math.min(editor.scrollHeight + 5, canvas.clientHeight - 80)
    editor.style.height = height + "px"
    editor.style.top = limit(p[1] - height / 2, 5, canvas.clientHeight - height - 5) + "px"
  }
  editor.oninput()
  inspector()
  editor.focus()
  editor.select()
}
function endEdit(cancel = false) {
  const active = state.editing
  if (!active) return
  const n = Diagram.find(state.graph, active.id)
  state.editing = null
  editor.hidden = true
  const text = editor.value
  if (cancel || (!text.trim() && n.type === "text" && !Diagram.find(active.before, n.id))) {
    state.graph = active.before
    state.selection.clear()
    return render()
  }
  if (n.type) n.text = text
  else n.label = text.replace(/\n/g, " ")
  if (n.type === "text") {
    const lines = text.split("\n")
    n.w = limit(Math.max(...lines.map((line) => Draw.measure(line, n.font || 18, n.bold))) + 10, 45, 1200)
    n.h = Math.max(32, Math.min(100000, (n.font || 18) * 1.42 * lines.length + 8))
  }
  commit(active.before)
}
editor.onblur = () => endEdit()
editor.onkeydown = (e) => {
  if (e.isComposing) return
  if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
    e.preventDefault()
    e.stopPropagation()
    endEdit(e.key === "Escape")
  }
}
function addText(p) {
  const before = Diagram.copy(state.graph)
  const n = {
    id: Diagram.id("t"),
    x: p[0],
    y: p[1] - 20,
    w: 170,
    h: 40,
    type: "text",
    text: "",
    font: 22,
    align: "left",
  }
  state.graph.nodes.push(n)
  tool("select")
  select([n.id])
  render()
  edit(n, before)
}
function move(before, dx, dy) {
  for (const n of chosen()) {
    const original = Diagram.find(before, n.id)
    if (n.type) {
      n.x = Diagram.round(original.x + dx)
      n.y = Diagram.round(original.y + dy)
      continue
    }
    for (const key of ["from", "to"]) {
      if (Array.isArray(original[key])) n[key] = [original[key][0] + dx, original[key][1] + dy]
    }
  }
}
function erase(e) {
  const id = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-id]")?.dataset.id
  if (!id) return
  remove(new Set([id]))
  render()
}
function begin(e) {
  if (!state.ready || state.drag || e.button === 2) return
  if (state.editing) endEdit()
  canvas.focus({ preventScroll: true })
  const start = point(e),
    data = e.target.dataset,
    clicked = e.target.closest("[data-id]")?.dataset.id
  const mode = state.tool
  const drag = {
    kind: "",
    start,
    origin: eventPoint(e),
    before: Diagram.copy(state.graph),
    pointer: e.pointerId,
    selection: new Set(state.selection),
  }
  if (mode === "hand" || state.space || e.button === 1) {
    drag.kind = "pan"
    drag.offset = [state.tx, state.ty]
    canvas.classList.add("panning")
  } else if (data.handle) {
    drag.kind = "resize"
    drag.handle = data.handle
    drag.id = chosen()[0].id
  } else if (mode === "eraser") {
    drag.kind = "erase"
    erase(e)
  } else if (mode === "text") return addText(start)
  else if (mode === "arrow" || mode === "line" || data.port || data.end) {
    drag.kind = "edge"
    const first = data.port ? chosen()[0] : hit(start)
    const edge = data.end
      ? chosen()[0]
      : {
          id: Diagram.id("e"),
          from: first?.id || start,
          to: start,
          route: "straight",
          arrow: mode !== "line",
          stroke: "#30374d",
          width: 2,
        }
    if (data.port) edge.start = data.port
    if (!data.end) state.graph.edges.push(edge)
    drag.id = edge.id
    drag.end = data.end || "to"
    drag.relink = !!data.end
    state.selection.clear()
  } else if (mode === "pen") {
    drag.kind = "pen"
    drag.points = [start]
    const n = {
      id: Diagram.id("p"),
      type: "pen",
      x: start[0],
      y: start[1],
      w: 1,
      h: 1,
      stroke: "#30374d",
      width: 3,
      points: [
        [0, 0],
        [0.2, 0.2],
      ],
    }
    state.graph.nodes.push(n)
    drag.id = n.id
    drag.min = [...start]
    drag.max = [...start]
  } else if (mode !== "select") {
    drag.kind = "shape"
    const n = {
      id: Diagram.id("n"),
      type: mode,
      x: start[0],
      y: start[1],
      w: 1,
      h: 1,
      text: "",
      stroke: "#30374d",
      fill: "#ffffff",
      width: 2,
    }
    if (mode === "note") Object.assign(n, { fill: "#fff0a7", stroke: "none", font: 17 })
    state.graph.nodes.push(n)
    drag.id = n.id
  } else if (clicked) {
    if (e.shiftKey) {
      const keys = new Set(state.selection)
      if (keys.has(clicked)) {
        const group = Diagram.find(state.graph, clicked).group
        keys.delete(clicked)
        if (group)
          chosen()
            .filter((n) => n.group === group)
            .forEach((n) => keys.delete(n.id))
      } else keys.add(clicked)
      select(keys)
    } else if (!state.selection.has(clicked)) select([clicked])
    else if (!state.inspect) select(state.selection)
    drag.kind = "move"
    drag.only = clicked
    drag.shift = e.shiftKey
  } else {
    drag.kind = "box"
    if (!e.shiftKey) drag.selection.clear()
    select(drag.selection)
  }
  state.drag = drag
  canvas.setPointerCapture(e.pointerId)
}
function updateDrag(e) {
  const drag = state.drag
  if (!drag || e.pointerId !== drag.pointer) return
  const p = point(e),
    pos = eventPoint(e),
    start = drag.start
  if (!drag.moved && Draw.distance(pos, drag.origin) < 3) return
  drag.moved = true
  const n = drag.id ? Diagram.find(state.graph, drag.id) : null
  switch (drag.kind) {
    case "pan":
      state.tx = drag.offset[0] + pos[0] - drag.origin[0]
      state.ty = drag.offset[1] + pos[1] - drag.origin[1]
      return transform()
    case "box": {
      const b = box(start, p)
      drag.box = b
      const ids = new Set(drag.selection)
      for (const item of Diagram.items(state.graph)) {
        const r = item.type ? item : Draw.bounds(state.graph, 0, new Set([item.id]))
        if (r.x + r.w >= b.x && r.x <= b.x + b.w && r.y + r.h >= b.y && r.y <= b.y + b.h) ids.add(item.id)
      }
      state.selection = ids
      return overlay()
    }
    case "erase":
      return erase(e)
    case "move":
      move(
        drag.before,
        ...Arrange.snap(
          drag,
          state.selection,
          [p[0] - start[0], p[1] - start[1]],
          state.guides && !e.altKey ? 5 / state.z : 0,
        ),
      )
      break
    case "resize": {
      const old = Diagram.find(drag.before, n.id)
      const anchor = [old.x + (drag.handle.includes("w") ? old.w : 0), old.y + (drag.handle.includes("n") ? old.h : 0)]
      if (e.shiftKey || n.type === "image" || n.type === "chart")
        p[1] = anchor[1] + ((p[1] >= anchor[1] ? 1 : -1) * Math.abs(p[0] - anchor[0]) * old.h) / old.w
      Object.assign(n, box(anchor, p))
      if (n.type === "pen") n.points = old.points.map((q) => [(q[0] * n.w) / old.w, (q[1] * n.h) / old.h])
      break
    }
    case "shape":
      if (e.shiftKey) p[1] = start[1] + Math.abs(p[0] - start[0]) * (p[1] < start[1] ? -1 : 1)
      Object.assign(n, box(start, p))
      break
    case "pen": {
      if (Draw.distance(p, drag.points.at(-1)) < 1.3 / state.z) return
      drag.points.push(p)
      for (let i = 0; i < 2; i++) {
        drag.min[i] = Math.min(p[i], drag.min[i])
        drag.max[i] = Math.max(p[i], drag.max[i])
      }
      Object.assign(n, box(drag.min, drag.max))
      n.points = drag.points.map((q) => [Diagram.round(q[0] - n.x), Diagram.round(q[1] - n.y)])
      break
    }
    case "edge": {
      const target = hit(p)
      const other = n[drag.end === "to" ? "from" : "to"]
      drag.target = target?.id === other ? null : target
      n[drag.end] = drag.target?.id || p
      delete n[drag.end === "to" ? "end" : "start"]
      break
    }
  }
  $("#drawing").innerHTML = Draw.content(state.graph, true)
  overlay()
}
function finish(e, cancel = false) {
  const drag = state.drag
  if (!drag || e.pointerId !== drag.pointer) return
  state.drag = null
  canvas.classList.remove("panning")
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
  if (cancel) {
    state.graph = drag.before
    state.selection = drag.selection
    return render()
  }
  if (drag.kind === "pan") return
  if (drag.kind === "box") return select(state.selection)
  if (drag.kind === "move" && !drag.moved) {
    if (!drag.shift && state.selection.size > 1) select([drag.only])
    return
  }
  const n = Diagram.find(state.graph, drag.id)
  if (drag.kind === "shape" && (!drag.moved || n.w < 6 || n.h < 6)) {
    n.w = n.type === "note" ? 180 : 150
    n.h = n.type === "note" ? 140 : n.type === "diamond" ? 115 : 86
    n.x -= n.w / 2
    n.y -= n.h / 2
  }
  if (drag.kind === "edge" && !drag.moved && !drag.relink) {
    state.graph = drag.before
    render()
    return toast("请拖动绘制连接线")
  }
  if (["shape", "edge"].includes(drag.kind)) {
    tool("select")
    state.selection = new Set([n.id])
    state.inspect = true
  }
  commit(drag.before)
  if (drag.kind === "shape" && n.type === "note") edit(Diagram.find(state.graph, n.id))
}
canvas.onpointerdown = begin
canvas.onpointermove = updateDrag
canvas.onpointerup = (e) => finish(e)
canvas.onpointercancel = (e) => finish(e, true)
canvas.ondblclick = (e) => {
  if (state.tool !== "select" || state.space) return
  // Pointer capture can retarget the double click to the canvas itself.
  const id = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-id]")?.dataset.id
  if (id) return edit(Diagram.find(state.graph, id))
  addText(point(e))
}
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  const id = e.target.closest("[data-id]")?.dataset.id
  if (id && !state.selection.has(id)) select([id])
  const some = state.selection.size > 0
  popup(
    (some
      ? menuItem("edit", "PencilLine", chosen()[0]?.type === "chart" ? "编辑数据" : "编辑文字", "↩") +
        menuItem("duplicate", "Copy", "创建副本", "⌘D") +
        menuItem("delete", "Trash2", "删除", "⌫") +
        "<hr>"
      : menuItem("selectAll", "MousePointerSquareDashed", "全选", "⌘A")) +
      menuItem("paste", "ClipboardPaste", "粘贴", "⌘V") +
      menuItem("png", "Image", "复制图片", "⇧⌘C") +
      menuItem("ai", "Sparkles", "复制 AI 数据", "⇧⌘A") +
      menuItem("import", "FileJson", "导入 AI 数据", "⇧⌘V"),
    { left: e.clientX, top: e.clientY },
  )
}
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault()
    if (state.drag || state.editing) return
    if (e.ctrlKey || e.metaKey) return zoom(state.z * Math.exp(-e.deltaY * 0.008), eventPoint(e))
    state.tx -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
    state.ty -= e.shiftKey ? 0 : e.deltaY
    transform()
  },
  { passive: false },
)
let gestureStart
canvas.addEventListener("gesturestart", (e) => {
  e.preventDefault()
  gestureStart = state.z
})
canvas.addEventListener("gesturechange", (e) => {
  e.preventDefault()
  if (gestureStart) zoom(gestureStart * e.scale, eventPoint(e))
})
function space(want) {
  state.space = want
  canvas.classList.toggle("hand", want)
  hint()
}
window.onkeyup = (e) => {
  if (e.code === "Space") space(false)
}
window.onblur = () => space(false)
function command(cmd) {
  if (!state.ready || state.drag || modal.open || state.editing) return
  run(() => action(cmd))
}
window.onkeydown = (e) => {
  if (e.isComposing || modal.open || !state.ready || e.target.matches("textarea,input,select")) return
  const key = e.key.toLowerCase(),
    mod = e.ctrlKey || e.metaKey
  if (key === "escape") {
    if (state.drag) finish({ pointerId: state.drag.pointer }, true)
    menu.hidden = true
    tool("select")
    select([])
    return
  }
  if (state.drag) return
  if (e.code === "Space" && !mod) {
    if (e.target.matches("button") && e.target.matches(":focus-visible")) return
    e.preventDefault()
    return space(true)
  }
  if (!mod && ["arrowup", "arrowdown", "arrowright", "arrowleft"].includes(key)) {
    const offset = Draw.dirs[key.slice(5)]
    if (!state.selection.size) return
    e.preventDefault()
    const step = e.shiftKey ? 10 : 1,
      before = Diagram.copy(state.graph)
    move(before, offset[0] * step, offset[1] * step)
    return commit(before)
  }
  if (!mod && key === "enter" && e.target.matches("button")) return
  const cmd = mod
    ? (e.shiftKey
        ? { s: "save:json", z: "redo", c: "png", a: "ai", v: "import", g: "ungroup", "+": "in" }
        : {
            z: "undo",
            y: "redo",
            j: "studio",
            ",": "provider",
            a: "selectAll",
            d: "duplicate",
            g: "group",
            c: "copy",
            x: "cut",
            v: native ? "paste" : null,
            n: "new",
            s: "save",
            o: "open",
            0: "fit",
            "=": "in",
            "-": "out",
          })[key]
    : { delete: "delete", backspace: "delete", enter: "edit", "?": "help", "!": "fit" }[key]
  if (cmd) {
    e.preventDefault()
    return command(cmd)
  }
  if (mod || e.altKey) return
  const t = tools.find((t) => t && t[3].toLowerCase() === key)
  if (!t) return
  e.preventDefault()
  if (t[0] === "image") return command("image")
  tool(t[0])
}
start()
