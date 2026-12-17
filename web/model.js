const Diagram = (() => {
  const types = [
    "rect",
    "round",
    "diamond",
    "ellipse",
    "triangle",
    "hexagon",
    "database",
    "text",
    "note",
    "pen",
    "image",
    "chart",
  ]
  const symbols = [
    "MessageCircleMore",
    "Bot",
    "BookOpen",
    "Headset",
    "CircleCheck",
    "Users",
    "User",
    "Send",
    "Mail",
    "Check",
    "Lightbulb",
    "BrainCircuit",
    "Monitor",
    "Smartphone",
    "Cloud",
    "Server",
    "Database",
    "Boxes",
    "FileText",
    "Folder",
    "Globe",
    "Search",
    "Zap",
    "Heart",
    "Star",
    "Target",
    "Smile",
    "Flag",
    "Play",
    "Sparkles",
    "GitBranch",
    "Workflow",
  ]
  const format = "zhitu/1"
  const patch = "zhitu/patch-1"
  const id = (prefix) => prefix + Math.random().toString(36).slice(2, 10)
  const empty = (title = "未命名画布") => ({ format, title, nodes: [], edges: [] })
  const items = (graph) => [...graph.nodes, ...graph.edges]
  const find = (g, key) => g.nodes.find((x) => x.id === key) || g.edges.find((x) => x.id === key)
  const copy = (data) => structuredClone(data)
  const round = (v) => Math.round(v * 10) / 10
  function revision(graph) {
    const input = JSON.stringify(graph)
    let hash = 2166136261
    for (let i = 0; i < input.length; i++) hash = Math.imul(hash ^ input.charCodeAt(i), 16777619)
    return (hash >>> 0).toString(16).padStart(8, "0")
  }
  function subset(g, selection) {
    if (!selection.size) return g
    const edges = g.edges.filter((e) => selection.has(e.id) || (selection.has(e.from) && selection.has(e.to)))
    const ends = new Set(edges.flatMap((e) => [e.from, e.to]))
    return { ...g, nodes: g.nodes.filter((n) => selection.has(n.id) || ends.has(n.id)), edges }
  }
  function exchange(g, selection) {
    const graph = copy(subset(g, selection))
    graph.nodes.forEach((n) => {
      if (n.src) {
        delete n.src
        n.asset = n.id
      }
    })
    return {
      ...graph,
      scope: selection.size ? "selection" : "all",
      revision: revision(g),
      instructions:
        '这是枝图的可编辑画布。按我的下一条需求修改。请仅返回 JSON 增量，格式 {"format":"zhitu/patch-1","base":"' +
        revision(g) +
        '","nodes":[],"edges":[],"remove":[]}。nodes 和 edges 按 id 新增或局部更新，只写变化字段。删除用 remove 里的 id，删节点会删关联边。范围 selection 时仅展示了局部。节点 {id,type,x,y,w,h,text} 为左上角和尺寸，单位 px，向右下为正，type 可选 rect/round/ellipse/diamond/triangle/hexagon/database/note/text。可选 fill、stroke、color 使用 #RRGGBB，font 为字号，sketch 为布尔。边 {id,from,to,label,route,arrow}，端点为节点 id 或 [x,y]，route 为 straight/elbow，arrow 为布尔。不要改动未提及的内容。图片 asset 仅为本地引用。统计图 type=chart，编辑数据时传回完整 chart 对象，保留 kind、title、labels、series 数组及各系列的 name 和 values。',
    }
  }
  function requireValue(ok, message) {
    if (!ok) throw new Error(message)
  }
  const record = (x) => x !== null && typeof x === "object" && !Array.isArray(x)
  const validID = (x) => typeof x === "string" && /^[\p{L}\p{N}_.:-]{1,100}$/u.test(x)
  const number = (v, min = -1000000, max = 1000000) => Number.isFinite(v) && v >= min && v <= max
  const point = (v) => Array.isArray(v) && v.length === 2 && v.every((x) => number(x))
  function validate(raw, source) {
    requireValue(record(raw) && Array.isArray(raw.nodes) && Array.isArray(raw.edges), "需要 nodes 和 edges 两个数组")
    requireValue(!raw.format || raw.format === format, "无法识别图数据版本")
    const g = empty(raw.title ?? "导入的画布")
    requireValue(typeof g.title === "string" && g.title.trim() && g.title.length <= 100, "画布名称应为 1 至 100 个字符")
    const seen = new Set()
    const common = ["id", "stroke", "color", "width", "font", "bold", "dash", "sketch", "group"]
    function item(obj, fields) {
      requireValue(record(obj) && validID(obj.id), "每个元素需要唯一的字符串 id，可用字母、数字、中文、短横线或下划线")
      requireValue(!seen.has(obj.id), "重复的 id " + obj.id)
      seen.add(obj.id)
      const value = {}
      for (const key of [...common, ...fields]) if (Object.hasOwn(obj, key)) value[key] = obj[key]
      for (const key of Object.keys(obj)) requireValue(Object.hasOwn(value, key), obj.id + " 中不支持字段 " + key)
      for (const key of ["stroke", "fill", "color"])
        if (key in value)
          requireValue(
            typeof value[key] === "string" && /^(#[\da-fA-F]{6}|none)$/.test(value[key]),
            obj.id + " 的 " + key + " 请用 #RRGGBB 或 none",
          )
      for (const key of ["bold", "dash", "sketch", "arrow", "tape"])
        if (key in value) requireValue(typeof value[key] === "boolean", obj.id + " 的 " + key + " 应为布尔值")
      for (const key of ["text", "label"])
        if (key in value)
          requireValue(typeof value[key] === "string" && value[key].length <= 10000, obj.id + " 的文字无效或过长")
      if ("width" in value) requireValue(number(value.width, 0, 30), obj.id + " 的描边宽度无效")
      if ("font" in value) requireValue(number(value.font, 6, 200), obj.id + " 的字号应在 6 至 200 之间")
      if ("group" in value) requireValue(validID(value.group), obj.id + " 的组合 id 无效")
      return value
    }
    g.nodes = raw.nodes.map((obj) => {
      const n = item(obj, [
        "type",
        "x",
        "y",
        "w",
        "h",
        "text",
        "fill",
        "icon",
        "align",
        "points",
        "src",
        "asset",
        "chart",
        "tape",
      ])
      requireValue(types.includes(n.type), n.id + " 的图形类型不支持")
      requireValue(
        number(n.x) && number(n.y) && number(n.w, 1, 100000) && number(n.h, 1, 100000),
        n.id + " 需要有效的 x、y 及正数 w、h",
      )
      if ("align" in n) requireValue(["left", "center", "right"].includes(n.align), n.id + " 的对齐方式无效")
      if ("icon" in n) requireValue(n.icon === "" || symbols.includes(n.icon), n.id + " 的图标不支持")
      if (n.type === "pen")
        requireValue(
          Array.isArray(n.points) && n.points.length > 1 && n.points.every(point),
          n.id + " 需要至少两个有效的笔迹坐标",
        )
      if (n.type === "chart") n.chart = Charts.normalize(n.chart)
      else requireValue(!("chart" in n), "只有数据图表能使用 chart")
      if (n.type === "image") {
        if (n.asset && !n.src) n.src = source?.nodes.find((p) => p.id === n.asset)?.src
        requireValue(
          typeof n.src === "string" && /^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(n.src),
          n.id + " 缺少图片，请在原画布导入，或使用完整的 JSON 文件",
        )
      } else requireValue(!n.src, n.id + " 只有图片能使用 src")
      delete n.asset
      return n
    })
    const nodes = new Set(seen)
    g.edges = raw.edges.map((obj) => {
      const e = item(obj, ["from", "to", "label", "route", "arrow", "start", "end"])
      for (const key of ["from", "to"])
        requireValue(nodes.has(e[key]) || point(e[key]), e.id + " 的 " + key + " 未指向现有节点或坐标")
      if ("route" in e) requireValue(["straight", "elbow"].includes(e.route), e.id + " 的 route 需为 straight 或 elbow")
      for (const key of ["start", "end"])
        if (key in e)
          requireValue(["top", "bottom", "left", "right", "auto"].includes(e[key]), e.id + " 的连接方向无效")
      return e
    })
    return g
  }
  function parse(input) {
    const code = input.match(/\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i)
    const raw = JSON.parse((code?.[1] || input).trim())
    requireValue(record(raw), "请粘贴 JSON 对象")
    return raw
  }
  function prepare(raw, current, mode) {
    const partial = raw.format === patch
    requireValue(partial || !Object.hasOwn(raw, "remove"), "只有带版本的增量数据可以使用 remove")
    if (mode === "new" && !partial) return validate(raw, current)
    if ((raw.base || raw.revision) && (raw.base || raw.revision) !== revision(current))
      throw new Error("画布版本已经变化。请重新复制给 AI，或将完整图导入为新画布。")
    if (!partial && mode === "replace") return validate(raw, current)
    if (partial) {
      requireValue(raw.base === revision(current), "增量 base 必须与当前画布版本一致，请使用刚复制的 AI 数据")
      for (const key of Object.keys(raw))
        requireValue(["format", "base", "nodes", "edges", "remove", "title"].includes(key), "未知增量字段 " + key)
    } else validate(raw, current)
    const graph = copy(current)
    if (raw.title !== undefined && partial) graph.title = raw.title
    const remove = partial ? (raw.remove ?? []) : []
    requireValue(
      Array.isArray(remove) && remove.every((x) => validID(x) && find(graph, x)),
      "remove 只能列出现有元素 id",
    )
    const gone = new Set(remove)
    const supplied = new Set()
    for (const key of ["nodes", "edges"]) {
      const updates = raw[key] ?? []
      requireValue(Array.isArray(updates), key + " 需要数组")
      for (const entry of updates) {
        requireValue(record(entry) && validID(entry.id), "变更缺少有效 id")
        requireValue(!supplied.has(entry.id) && !gone.has(entry.id), "重复或冲突的操作 " + entry.id)
        supplied.add(entry.id)
        const index = graph[key].findIndex((p) => p.id === entry.id)
        if (index < 0) graph[key].push(entry)
        else graph[key][index] = { ...graph[key][index], ...entry }
      }
    }
    graph.nodes = graph.nodes.filter((n) => !gone.has(n.id))
    graph.edges = graph.edges.filter(
      (e) => !gone.has(e.id) && (supplied.has(e.id) || (!gone.has(e.from) && !gone.has(e.to))),
    )
    return validate(graph, current)
  }
  function diff(before, after) {
    const index = (g) => new Map(items(g).map((x) => [x.id, JSON.stringify(x)]))
    const old = index(before),
      fresh = index(after)
    return {
      added: [...fresh.keys()].filter((k) => !old.has(k)),
      removed: [...old.keys()].filter((k) => !fresh.has(k)),
      changed: [...fresh.keys()].filter((k) => old.has(k) && old.get(k) !== fresh.get(k)),
    }
  }
  function mermaid(g) {
    const labels = (x) =>
      String(x).replace(/[^\p{L}\p{N} ,.-]/gu, (c) => (c === "\n" ? "<br/>" : "#" + c.codePointAt(0) + ";"))
    const lines = ["flowchart LR"]
    const ids = new Map()
    for (const n of g.nodes) {
      if (n.type === "pen") continue
      const key = "n" + ids.size
      ids.set(n.id, key)
      const label = '"' + labels(n.text || n.id) + '"'
      lines.push(
        "  " +
          key +
          ({
            diamond: "{" + label + "}",
            ellipse: "([" + label + "])",
            database: "[(" + label + ")",
            round: "(" + label + ")",
          }[n.type] || "[" + label + "]"),
      )
    }
    for (const edge of g.edges) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) continue
      lines.push(
        "  " +
          ids.get(edge.from) +
          (edge.arrow === false ? " ---" : " -->") +
          (edge.label ? '|"' + labels(edge.label) + '"|' : "") +
          " " +
          ids.get(edge.to),
      )
    }
    return lines.join("\n")
  }
  return {
    format,
    patch,
    types,
    symbols,
    empty,
    items,
    find,
    copy,
    round,
    id,
    revision,
    subset,
    exchange,
    validate,
    parse,
    prepare,
    diff,
    mermaid,
  }
})()
if (typeof module !== "undefined") module.exports = Diagram
