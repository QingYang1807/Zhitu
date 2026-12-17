const Draw = (() => {
  const ns = "http://www.w3.org/2000/svg"
  const sketch = rough.svg(document.createElementNS(ns, "svg"))
  const ctx = document.createElement("canvas").getContext("2d")
  const family = "-apple-system,BlinkMacSystemFont,PingFang SC,Hiragino Sans GB,Microsoft YaHei UI,Arial,sans-serif"
  const esc = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
    )
  const mid = (n) => [n.x + n.w / 2, n.y + n.h / 2]
  const axis = (side) => (["top", "bottom"].includes(side) ? 1 : 0)
  const dirs = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  function port(n, side) {
    const c = mid(n),
      v = dirs[side]
    return [c[0] + (n.w / 2) * v[0] * (n.type === "triangle" ? 0.5 : 1), c[1] + (n.h / 2) * v[1]]
  }
  function boundary(n, target, side, elbow) {
    if (Array.isArray(n)) return n
    if (dirs[side]) return port(n, side)
    const [x, y] = mid(n),
      dx = target[0] - x,
      dy = target[1] - y
    const u = Math.abs(dx) / (n.w / 2),
      v = Math.abs(dy) / (n.h / 2)
    if (elbow || (!u && !v)) return port(n, u >= v ? (dx >= 0 ? "right" : "left") : dy > 0 ? "bottom" : "top")
    const scale = n.type === "ellipse" ? Math.hypot(u, v) : n.type === "diamond" ? u + v : Math.max(u, v)
    return [x + dx / scale, y + dy / scale]
  }
  function route(e, graph) {
    const a = typeof e.from === "string" ? Diagram.find(graph, e.from) : e.from
    const b = typeof e.to === "string" ? Diagram.find(graph, e.to) : e.to
    const start = Array.isArray(a) ? a : mid(a),
      end = Array.isArray(b) ? b : mid(b)
    const elbow = e.route === "elbow"
    const p = boundary(a, end, e.start, elbow),
      q = boundary(b, start, e.end, elbow)
    if (a === b && !Array.isArray(a)) {
      const x = a.x + a.w + 35,
        y = a.y - 35
      return [port(a, "right"), [x, start[1]], [x, y], [start[0], y], port(a, "top")]
    }
    if (!elbow || p[0] === q[0] || p[1] === q[1]) return [p, q]
    const vertical = Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? 1 : 0
    const first = dirs[e.start] ? axis(e.start) : Array.isArray(a) ? vertical : Number(p[0] === start[0])
    const last = dirs[e.end] ? axis(e.end) : Array.isArray(b) ? vertical : Number(q[0] === end[0])
    if (first !== last) return [p, first ? [p[0], q[1]] : [q[0], p[1]], q]
    const x = (p[0] + q[0]) / 2,
      y = (p[1] + q[1]) / 2
    return first ? [p, [p[0], y], [q[0], y], q] : [p, [x, p[1]], [x, q[1]], q]
  }
  function labelAt(points) {
    let longest = -1,
      center
    points.slice(1).forEach((b, i) => {
      const a = points[i],
        d = distance(a, b)
      if (d <= longest) return
      longest = d
      center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    })
    return center
  }
  function bounds(g, pad = 0, filter) {
    const xs = [],
      ys = []
    function include(x, y) {
      xs.push(x)
      ys.push(y)
    }
    g.nodes.forEach((n) => {
      if (filter && !filter.has(n.id)) return
      include(n.x, n.y - (n.tape ? 10 : 0))
      include(n.x + n.w, n.y + n.h)
    })
    g.edges.forEach((e) => {
      if (filter && !filter.has(e.id)) return
      const ps = route(e, g)
      ps.forEach((p) => include(...p))
      if (e.label) {
        const [x, y] = labelAt(ps),
          w = measure(e.label, e.font || 15, e.bold) / 2 + 8
        include(x - w, y - 15)
        include(x + w, y + 15)
      }
    })
    if (!xs.length) return null
    const x = Math.min(...xs) - pad,
      y = Math.min(...ys) - pad
    return { x, y, w: Math.max(1, Math.max(...xs) - x + pad), h: Math.max(1, Math.max(...ys) - y + pad) }
  }
  function measure(text, font, bold) {
    ctx.font = (bold ? "600 " : "400 ") + font + "px " + family
    return ctx.measureText(text).width
  }
  function wrap(text, max, font, bold) {
    return text.split("\n").flatMap((line) => {
      if (measure(line, font, bold) <= max) return [line]
      const rows = []
      let row = ""
      for (const c of line) {
        if (row && measure(row + c, font, bold) > max) {
          rows.push(row)
          row = ""
        }
        row += c
      }
      return rows.concat(row)
    })
  }
  function label(n) {
    if (!n.text && !n.icon) return ""
    const pad = n.type === "text" ? 0 : 9
    const width = Math.max(
      10,
      (n.type === "diamond" ? 0.63 : n.type === "triangle" ? 0.55 : n.type === "ellipse" ? 0.82 : 1) * n.w - 2 * pad,
    )
    const space = Math.max(8, n.h * (n.type === "diamond" ? 0.6 : n.type === "triangle" ? 0.45 : 1) - pad * 2)
    const size = n.icon ? Math.min(33, n.w / 3, space * 0.45) : 0
    const gap = size && n.text ? Math.min(10, n.h / 12) : 0
    const align = n.align || "center",
      x = align === "left" ? pad : align === "right" ? n.w - pad : n.w / 2
    let font = n.font || 18
    let rows = n.text ? wrap(n.text, width, font, n.bold) : []
    while (font > 7 && rows.length * font * 1.36 + size + gap > space) {
      font = Math.max(7, font - 1)
      rows = wrap(n.text, width, font, n.bold)
    }
    const height = font * 1.36
    const y =
      (n.h - rows.length * height - size - gap) / 2 +
      (n.type === "triangle" ? n.h * 0.17 : 0) +
      (n.type === "database" ? n.h * 0.06 : 0)
    const color = n.color || "#20263b"
    const icon = n.icon
      ? '<g transform="translate(' +
        (n.w - size) / 2 +
        " " +
        y +
        ") scale(" +
        size / 24 +
        ')" stroke="' +
        (n.stroke && n.stroke !== "none" ? n.stroke : color) +
        '" stroke-width="1.9" fill="none">' +
        icons[n.icon] +
        "</g>"
      : ""
    return (
      icon +
      '<text font-size="' +
      font +
      '" text-anchor="' +
      { left: "start", center: "middle", right: "end" }[align] +
      '" fill="' +
      color +
      '" font-weight="' +
      (n.bold ? "600" : "400") +
      '">' +
      rows
        .map(
          (line, i) =>
            '<tspan x="' +
            x +
            '" y="' +
            (y + size + gap + height * (i + 0.5) + font * 0.34) +
            '">' +
            esc(line) +
            "</tspan>",
        )
        .join("") +
      "</text>"
    )
  }
  function shape(n) {
    const w = n.w,
      h = n.h,
      r = Math.min(15, w / 3, h / 3)
    switch (n.type) {
      case "round":
        return (
          "M" +
          r +
          " 0H" +
          (w - r) +
          "Q" +
          w +
          " 0 " +
          w +
          " " +
          r +
          "V" +
          (h - r) +
          "Q" +
          w +
          " " +
          h +
          " " +
          (w - r) +
          " " +
          h +
          "H" +
          r +
          "Q0 " +
          h +
          " 0 " +
          (h - r) +
          "V" +
          r +
          "Q0 0 " +
          r +
          " 0Z"
        )
      case "ellipse":
        return (
          "M0 " +
          h / 2 +
          "A" +
          w / 2 +
          " " +
          h / 2 +
          " 0 1 1 " +
          w +
          " " +
          h / 2 +
          "A" +
          w / 2 +
          " " +
          h / 2 +
          " 0 1 1 0 " +
          h / 2 +
          "Z"
        )
      case "diamond":
        return "M0 " + h / 2 + "L" + w / 2 + " 0 " + w + " " + h / 2 + " " + w / 2 + " " + h + "Z"
      case "triangle":
        return "M0 " + h + "L" + w / 2 + " 0 " + w + " " + h + "Z"
      case "hexagon":
        return (
          "M0 " +
          h / 2 +
          "L" +
          w / 4 +
          " 0 " +
          w * 0.75 +
          " 0 " +
          w +
          " " +
          h / 2 +
          " " +
          w * 0.75 +
          " " +
          h +
          " " +
          w / 4 +
          " " +
          h +
          "Z"
        )
      case "database":
        return (
          "M0 " +
          r +
          "C0 " +
          -r / 3 +
          " " +
          w +
          " " +
          -r / 3 +
          " " +
          w +
          " " +
          r +
          "V" +
          (h - r) +
          "C" +
          w +
          " " +
          (h + r / 3) +
          " 0 " +
          (h + r / 3) +
          " 0 " +
          (h - r) +
          "Z M0 " +
          r +
          "C0 " +
          r * 2.3 +
          " " +
          w +
          " " +
          r * 2.3 +
          " " +
          w +
          " " +
          r
        )
      case "pen":
        return smooth(n.points, 4)
      default:
        return "M0 0 H" + w + "V" + h + "H0Z"
    }
  }
  function smooth(ps, r) {
    let d = "M" + ps[0].join(" ")
    for (let i = 1; i < ps.length - 1; i++) {
      const c = ps[i],
        a = ps[i - 1],
        b = ps[i + 1]
      const towards = (p) => p.map((v, k) => c[k] + (v - c[k]) * Math.min(0.5, r / (distance(c, p) || 1)))
      d += "L" + towards(a).join(" ") + "Q" + c.join(" ") + " " + towards(b).join(" ")
    }
    return d + "L" + ps.at(-1).join(" ")
  }
  function path(d, item, fill) {
    const stroke = item.stroke || "#384058",
      width = item.width ?? 2
    if (item.sketch && stroke !== "none" && width > 0) {
      const seed = Array.from(item.id).reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483647, 19)
      return sketch.path(d, {
        seed,
        fill: fill === "none" ? undefined : fill,
        fillStyle: "solid",
        stroke,
        strokeWidth: width * 0.85,
        roughness: 0.72,
        bowing: 0.65,
        preserveVertices: true,
        strokeLineDash: item.dash ? [7, 6] : undefined,
      }).outerHTML
    }
    return (
      '<path d="' +
      d +
      '" fill="' +
      fill +
      '" stroke="' +
      stroke +
      '" stroke-width="' +
      width +
      '" ' +
      (item.dash ? 'stroke-dasharray="7 6"' : "") +
      "/>"
    )
  }
  function node(n, interactive) {
    const shapePath = shape(n)
    const hit = interactive
      ? '<path d="' +
        shapePath +
        '" fill="' +
        (n.type === "pen" ? "none" : "transparent") +
        '" stroke="transparent" stroke-width="' +
        (n.type === "pen" ? 12 : 3) +
        '"/>'
      : ""
    const fill = n.fill || (n.type === "note" ? "#fff0a7" : "#ffffff")
    const frame =
      n.type === "chart"
        ? '<image width="' +
          n.w +
          '" height="' +
          n.h +
          '" href="' +
          Charts.image(n.chart) +
          '" preserveAspectRatio="none"/>'
        : n.type === "image"
          ? '<image width="' + n.w + '" height="' + n.h + '" href="' + n.src + '" preserveAspectRatio="none"/>'
          : n.type === "text"
            ? ""
            : path(shapePath, n, n.type === "pen" ? "none" : fill)
    const tape = n.tape
      ? '<rect x="' +
        n.w * 0.3 +
        '" y="-8" width="' +
        n.w * 0.4 +
        '" height="17" fill="#ead99e" fill-opacity=".8" transform="rotate(-4 ' +
        n.w / 2 +
        ' 0)"/>'
      : ""
    const shadow =
      n.type === "note"
        ? '<rect x="1" y="3" width="' + n.w + '" height="' + n.h + '" rx="2" fill="#463c21" opacity=".09"/>'
        : ""
    return (
      "<g " +
      (interactive ? 'data-id="' + esc(n.id) + '" ' : "") +
      'transform="translate(' +
      n.x +
      " " +
      n.y +
      ')">' +
      shadow +
      frame +
      tape +
      (n.type === "chart" ? "" : label(n)) +
      hit +
      "</g>"
    )
  }
  function edge(e, g, interactive) {
    const ps = route(e, g)
    const d = smooth(ps, 15)
    const tip = ps.at(-1),
      p = ps.at(-2)
    const a = Math.atan2(tip[1] - p[1], tip[0] - p[0]),
      r = 10 + (e.width || 2)
    const wing = (t) => [tip[0] - Math.cos(a + t) * r, tip[1] - Math.sin(a + t) * r].join(" ")
    const head = e.arrow === false ? "" : " M" + wing(-0.46) + "L" + tip.join(" ") + " " + wing(0.46)
    const hit = interactive ? '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="16"/>' : ""
    const font = e.font || 15,
      w = measure(e.label || "", font, e.bold) + 16
    const text = e.label
      ? '<g transform="translate(' +
        labelAt(ps).join(" ") +
        ')"><rect x="' +
        -w / 2 +
        '" y="' +
        -font * 0.78 +
        '" width="' +
        w +
        '" height="' +
        font * 1.56 +
        '" rx="6" fill="#ffffff"/><text fill="' +
        (e.color || "#333c56") +
        '" font-size="' +
        font +
        '" font-weight="' +
        (e.bold ? 600 : 400) +
        '" text-anchor="middle" y="' +
        font * 0.34 +
        '">' +
        esc(e.label) +
        "</text></g>"
      : ""
    return (
      "<g " +
      (interactive ? 'data-id="' + esc(e.id) + '"' : "") +
      ">" +
      path(d, e, "none") +
      path(head.trim() || "M0 0L0 0", { ...e, sketch: false, dash: false, width: head ? (e.width ?? 2) : 0 }, "none") +
      hit +
      text +
      "</g>"
    )
  }
  function content(g, interactive = false) {
    return (
      '<g font-family="' +
      family +
      '" stroke-linecap="round" stroke-linejoin="round">' +
      g.edges.map((e) => edge(e, g, interactive)).join("") +
      g.nodes.map((n) => node(n, interactive)).join("") +
      "</g>"
    )
  }
  function svg(g, white = true) {
    const b = bounds(g, 28) || { x: 0, y: 0, w: 300, h: 180 }
    return (
      '<svg xmlns="' +
      ns +
      '" width="' +
      Math.ceil(b.w) +
      '" height="' +
      Math.ceil(b.h) +
      '" viewBox="' +
      [b.x, b.y, b.w, b.h].join(" ") +
      '">' +
      (white ? '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="white"/>' : "") +
      content(g) +
      "</svg>"
    )
  }
  async function png(g) {
    const img = new Image()
    const url = URL.createObjectURL(new Blob([svg(g)], { type: "image/svg+xml;charset=utf-8" }))
    img.src = url
    await img.decode().finally(() => URL.revokeObjectURL(url))
    const canvas = document.createElement("canvas")
    const scale = Math.min(2, 8192 / img.width, 8192 / img.height, Math.sqrt(16000000 / img.width / img.height))
    canvas.width = Math.max(1, Math.floor(img.width * scale))
    canvas.height = Math.max(1, Math.floor(img.height * scale))
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height)
    const result = canvas.toDataURL("image/png")
    if (!result.startsWith("data:image/png")) throw new Error("图片生成失败，请缩小选区")
    return result
  }
  return { esc, mid, port, distance, dirs, route, labelAt, bounds, content, edge, node, svg, png, measure }
})()
