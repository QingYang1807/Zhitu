const Drawio = (() => {
  const sides = { top: [0.5, 0], bottom: [0.5, 1], left: [0, 0.5], right: [1, 0.5] }
  const shapes = {
    rect: "rounded=0",
    round: "rounded=1;arcSize=20",
    text: "text",
    ellipse: "ellipse",
    diamond: "rhombus",
    triangle: "triangle",
    hexagon: "shape=hexagon",
    database: "shape=cylinder3",
    note: "shape=note",
    image: "shape=image;aspect=fixed",
    chart: "shape=image",
  }
  function encode(g) {
    const xml = document.implementation.createDocument(null, "mxfile"),
      file = xml.documentElement
    file.setAttribute("host", "Zhitu")
    function add(parent, tag, attrs = {}) {
      const child = xml.createElement(tag)
      for (const [k, v] of Object.entries(attrs)) if (v != null) child.setAttribute(k, v)
      parent.appendChild(child)
      return child
    }
    const page = add(file, "diagram", { name: g.title, id: "zhitu" })
    const root = add(add(page, "mxGraphModel", { grid: 1, page: 0 }), "root")
    add(root, "mxCell", { id: "0" })
    add(root, "mxCell", { id: "1", parent: "0" })
    const id = (key) => "z-" + key
    function cell(n, style, attrs) {
      const props = {
        html: 0,
        whiteSpace: "wrap",
        strokeColor: n.stroke || "#30374d",
        strokeWidth: n.width ?? 2,
        fontColor: n.color || "#27324c",
        fontSize: n.font || (n.type ? 18 : 15),
        fontStyle: n.bold ? 1 : 0,
        dashed: n.dash ? 1 : 0,
        zhituGroup: n.group,
        zhituSketch: n.sketch ? 1 : 0,
        zhituTape: n.tape ? 1 : 0,
        zhituIcon: n.icon,
        ...style,
      }
      return add(root, "mxCell", {
        id: id(n.id),
        parent: "1",
        style:
          [
            n.type && shapes[n.type],
            ...Object.entries(props)
              .filter(([, v]) => v != null)
              .map(([k, v]) => k + "=" + v),
          ]
            .filter(Boolean)
            .join(";") + ";",
        ...attrs,
      })
    }
    for (const n of g.nodes) {
      if (n.type === "pen") continue
      const style = {
        fillColor: n.fill || (n.type === "text" ? "none" : n.type === "note" ? "#fff0a7" : "#ffffff"),
        align: n.align || "center",
        verticalAlign: "middle",
      }
      if (n.type === "text") style.strokeColor = "none"
      if (n.type === "chart") style.zhituChart = encodeURIComponent(JSON.stringify(n.chart))
      if (n.type === "chart" || n.type === "image")
        style.image = (n.src || Charts.image(n.chart)).replace(";base64,", ",")
      const v = cell(n, style, { vertex: 1, value: n.text || "" })
      add(v, "mxGeometry", { x: n.x, y: n.y, width: n.w, height: n.h, as: "geometry" })
    }
    for (const e of [...g.edges, ...g.nodes.filter((n) => n.type === "pen")]) {
      const points = e.points?.map((p) => [e.x + p[0], e.y + p[1]])
      const from = points?.[0] || e.from,
        to = points?.at(-1) || e.to
      const style = {
        endArrow: points || e.arrow === false ? "none" : "block",
        endFill: 1,
        edgeStyle: e.route === "elbow" ? "orthogonalEdgeStyle" : "none",
        zhituPen: points ? 1 : 0,
      }
      for (const [key, side] of [
        ["exit", e.start],
        ["entry", e.end],
      ])
        if (sides[side]) {
          style[key + "X"] = sides[side][0]
          style[key + "Y"] = sides[side][1]
        }
      const edge = cell(e, style, {
        edge: 1,
        value: e.label || "",
        source: typeof from === "string" ? id(from) : null,
        target: typeof to === "string" ? id(to) : null,
      })
      const geometry = add(edge, "mxGeometry", { relative: 1, as: "geometry" })
      if (Array.isArray(from)) add(geometry, "mxPoint", { x: from[0], y: from[1], as: "sourcePoint" })
      if (Array.isArray(to)) add(geometry, "mxPoint", { x: to[0], y: to[1], as: "targetPoint" })
      if (points) {
        const array = add(geometry, "Array", { as: "points" })
        points.slice(1, -1).forEach((p) => add(array, "mxPoint", { x: p[0], y: p[1] }))
      }
    }
    return new XMLSerializer().serializeToString(xml)
  }
  function parse(text) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("不支持含外部实体的 XML")
    const xml = new DOMParser().parseFromString(text, "application/xml")
    if (xml.querySelector("parsererror")) throw Error("文件不是有效的 XML")
    return xml.documentElement
  }
  function pages(text) {
    const doc = parse(text)
    const list = doc.tagName === "mxfile" ? [...doc.children].filter((p) => p.tagName === "diagram") : [doc]
    if (!list.length || !["mxGraphModel", "diagram"].includes(list[0].tagName)) throw Error("未找到 draw.io 图页")
    return list.map((page, i) => ({
      title: page.getAttribute("name") || "图页 " + (i + 1),
      read() {
        if (page.tagName === "mxGraphModel") return page
        if (page.firstElementChild) return page.firstElementChild
        const body = page.textContent.trim()
        if (body.startsWith("<")) return parse(body)
        try {
          const raw = Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
          return parse(decodeURIComponent(pako.inflateRaw(raw, { to: "string" })))
        } catch {
          throw Error("无法解压此 draw.io 图页")
        }
      },
    }))
  }
  function plain(value) {
    const area = document.createElement("textarea")
    area.innerHTML = value
      .replace(/<br\s*\/?>|<\/(?:div|p|li|tr)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/</g, "&lt;")
    return area.value.replace(/\xa0/g, " ").trim()
  }
  function decode(page) {
    const graph = Diagram.empty(page.title.trim().slice(0, 100) || "导入的画布")
    const model = page.read()
    if (model.tagName !== "mxGraphModel" || !model.querySelector("root")) throw Error("没有找到 mxGraphModel 内容")
    const attr = (el, k) => el?.getAttribute(k) || ""
    const num = (el, k) => Number(attr(el, k)) || 0
    const warnings = new Set()
    const cells = new Map()
    for (const el of model.querySelectorAll("root mxCell")) {
      const parent = el.parentElement
      const wrapper = parent.tagName === "root" ? null : parent
      const key = attr(wrapper, "id") || attr(el, "id")
      const style = Object.create(null)
      for (const token of attr(el, "style").split(";")) {
        if (!token) continue
        const eq = token.indexOf("=")
        if (eq < 0) style[token] = "1"
        else style[token.slice(0, eq)] = token.slice(eq + 1)
      }
      const label = attr(wrapper, "label") || attr(el, "value")
      const text = style.html === "1" ? plain(label) : label
      const geo = el.querySelector("mxGeometry")
      cells.set(key, {
        id: "c" + cells.size,
        parent: attr(el, "parent"),
        el,
        geo,
        style,
        text,
        vertex: attr(el, "vertex") === "1",
        edge: attr(el, "edge") === "1",
      })
    }
    function location(c, path = new Set()) {
      if (c.pos) return c.pos
      if (path.has(c)) throw Error("分组中存在循环引用")
      path.add(c)
      const p = cells.get(c.parent)
      const origin = p ? location(p, path) : { x: 0, y: 0, w: 0, h: 0 }
      const rel = attr(c.geo, "relative") === "1" && p?.vertex
      const offset = c.geo?.querySelector('mxPoint[as="offset"]')
      c.pos = {
        x: origin.x + num(c.geo, "x") * (rel ? origin.w : 1) + (rel ? num(offset, "x") : 0),
        y: origin.y + num(c.geo, "y") * (rel ? origin.h : 1) + (rel ? num(offset, "y") : 0),
        w: num(c.geo, "width"),
        h: num(c.geo, "height"),
      }
      if (origin.group || (p?.vertex && p.style.group)) c.pos.group = origin.group || p.id
      return c.pos
    }
    const color = (v, fallback) => (/^(#[\da-fA-F]{6}|none)$/.test(v) ? v : fallback)
    function base(c) {
      const s = c.style
      const item = {
        id: c.id,
        stroke: color(s.strokeColor, "#30374d"),
        color: color(s.fontColor, "#27324c"),
        font: Math.max(6, Math.min(200, Number(s.fontSize) || 14)),
        width: Math.min(30, Math.max(0, Number(s.strokeWidth ?? 1.5) || 0)),
        bold: !!(Number(s.fontStyle) & 1),
        dash: s.dashed === "1",
        sketch: s.zhituSketch === "1",
      }
      const group = s.zhituGroup || location(c).group
      if (group) item.group = group
      return item
    }
    const children = new Map()
    for (const c of cells.values()) {
      const s = c.style
      if (!c.vertex || s.group === "1") continue
      const p = cells.get(c.parent)
      if (p?.edge) {
        p.text = [p.text, c.text].filter(Boolean).join("\n")
        continue
      }
      const pos = location(c)
      const shape =
        s.shape ||
        ["text", "ellipse", "rhombus", "triangle", "hexagon", "cylinder", "note", "image", "swimlane", "cloud"].find(
          (k) => s[k] === "1",
        )
      const type = {
        text: "text",
        ellipse: "ellipse",
        doubleEllipse: "ellipse",
        rhombus: "diamond",
        triangle: "triangle",
        hexagon: "hexagon",
        cylinder: "database",
        cylinder3: "database",
        note: "note",
        image: "image",
      }[shape]
      const n = {
        ...base(c),
        ...pos,
        type: type || (s.rounded === "1" ? "round" : "rect"),
        w: Math.max(1, pos.w || 100),
        h: Math.max(1, pos.h || 44),
        text: c.text,
        fill: color(s.fillColor, "#ffffff"),
        align: ["left", "right"].includes(s.align) ? s.align : "center",
      }
      if (s.zhituIcon && Diagram.symbols.includes(s.zhituIcon)) n.icon = s.zhituIcon
      if (s.zhituTape === "1") n.tape = true
      if (s.zhituGroup) n.group = s.zhituGroup
      if (s.html === "1" && c.text && attr(c.el, "value").includes("<")) warnings.add("富文本已转换为纯文字")
      if ((shape && !type) || s.rotation || s.gradientColor) warnings.add("特殊形状、旋转或渐变已简化")
      if (s.zhituChart) {
        n.type = "chart"
        n.chart = Charts.normalize(JSON.parse(decodeURIComponent(s.zhituChart)))
      } else if (n.type === "image") {
        if (/^data:image\/(?:png|jpeg),/i.test(s.image)) n.src = s.image.replace(",", ";base64,")
        else {
          n.type = "rect"
          n.text = n.text || "图片"
          warnings.add("外部或不支持的图片已用占位框替代")
        }
      }
      if (p?.style.group && !children.has(p)) children.set(p, n)
      graph.nodes.push(n)
    }
    const vertices = new Set(graph.nodes.map((n) => n.id))
    for (const c of cells.values()) {
      if (!c.edge) continue
      const s = c.style
      const origin = cells.has(c.parent) ? location(cells.get(c.parent)) : { x: 0, y: 0 }
      const pt = (el) => [num(el, "x") + origin.x, num(el, "y") + origin.y]
      function end(k) {
        const ref = cells.get(attr(c.el, k))
        if (ref && vertices.has(ref.id)) return ref.id
        if (children.has(ref)) return children.get(ref).id
        const el = c.geo?.querySelector('mxPoint[as="' + k + 'Point"]')
        return el && pt(el)
      }
      const from = end("source"),
        to = end("target")
      if (!from || !to) {
        warnings.add("部分连线缺少端点，已跳过")
        continue
      }
      const middle = Array.from(c.geo?.querySelectorAll("Array mxPoint") || [], pt)
      if (s.zhituPen === "1" && Array.isArray(from) && Array.isArray(to)) {
        const points = [from, ...middle, to],
          xs = points.map((p) => p[0]),
          ys = points.map((p) => p[1]),
          x = Math.min(...xs),
          y = Math.min(...ys)
        graph.nodes.push({
          ...base(c),
          type: "pen",
          x,
          y,
          w: Math.max(1, Math.max(...xs) - x),
          h: Math.max(1, Math.max(...ys) - y),
          points: points.map((p) => [p[0] - x, p[1] - y]),
        })
        continue
      }
      if (middle.length || s.curved === "1") warnings.add("自定义路径将自动重排")
      const side = (k) =>
        Object.keys(sides).find(
          (name) => sides[name][0] === Number(s[k + "X"]) && sides[name][1] === Number(s[k + "Y"]),
        ) || "auto"
      const reverse = s.endArrow === "none" && s.startArrow && s.startArrow !== "none"
      graph.edges.push({
        ...base(c),
        from: reverse ? to : from,
        to: reverse ? from : to,
        start: side(reverse ? "entry" : "exit"),
        end: side(reverse ? "exit" : "entry"),
        label: c.text,
        arrow: !!reverse || s.endArrow !== "none",
        route: /orthogonal|elbow|entityRelation|segment/i.test(s.edgeStyle) ? "elbow" : "straight",
      })
    }
    return { graph: Diagram.validate(graph), warnings: [...warnings] }
  }
  return { pages, decode, encode }
})()
