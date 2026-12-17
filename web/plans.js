const Plans = (() => {
  const diagrams = {
    flow: "流程图",
    mind: "思维导图",
    org: "组织结构图",
    guide: "引导图",
    tree: "树状图",
    decision: "决策树",
    architecture: "架构图",
    network: "网络拓扑图",
    er: "实体关系图",
    state: "状态图",
    sequence: "时序图",
    swimlane: "泳道图",
    quadrant: "四象限图",
    swot: "SWOT 分析",
    kanban: "看板",
    timeline: "时间轴",
    fishbone: "鱼骨图",
    journey: "用户旅程图",
    brainstorm: "头脑风暴",
    logic: "逻辑图",
    wbs: "工作分解图",
    concept: "概念图",
  }
  const names = { ...diagrams, ...Charts.names }
  const examples = {
    flow: [
      "订单处理",
      ["收到订单", "核对库存", "库存充足？", "打包发货", "通知补货", "订单完成"],
      [
        [0, 1],
        [1, 2],
        [2, 3, "是"],
        [2, 4, "否"],
        [3, 5],
      ],
    ],
    mind: [
      "规划一次旅行",
      ["周末旅行", "目的地", "预算", "行程", "海滨", "古镇", "交通费", "住宿费", "景点", "美食"],
      [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [1, 5],
        [2, 6],
        [2, 7],
        [3, 8],
        [3, 9],
      ],
    ],
    org: [
      "项目团队",
      [
        "负责人",
        "产品组",
        "研发组",
        "运营组",
        "产品经理",
        "设计师",
        "前端工程师",
        "后端工程师",
        "内容运营",
        "用户运营",
      ],
      [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [1, 5],
        [2, 6],
        [2, 7],
        [3, 8],
        [3, 9],
      ],
    ],
    guide: ["新手上手指南", ["创建账号", "选择模板", "填写内容", "邀请协作", "分享作品"]],
    tree: ["知识库目录", ["知识库", "产品资料", "团队手册", "用户研究", "产品设计", "新人培训", "工作规范"]],
    decision: [
      "出行决策",
      ["下雨吗？", "距离近吗？", "有地铁吗？", "步行", "骑车", "乘地铁", "打车"],
      [
        [0, 1, "否"],
        [0, 2, "是"],
        [1, 3, "是"],
        [1, 4, "否"],
        [2, 5, "是"],
        [2, 6, "否"],
      ],
    ],
    architecture: [
      "应用架构",
      ["客户端", "网关", "用户服务", "订单服务", "消息队列", "业务数据库", "通知服务"],
      [
        [0, 1],
        [1, 2],
        [1, 3],
        [3, 4],
        [2, 5],
        [3, 5],
        [4, 6],
      ],
    ],
    network: [
      "办公网络",
      ["互联网", "防火墙", "交换机", "无线接入点", "应用服务器", "笔记本", "手机"],
      [
        [0, 1],
        [1, 2],
        [2, 3],
        [2, 4],
        [3, 5],
        [3, 6],
      ],
    ],
    er: [
      "订单数据模型",
      ["用户\nid · 昵称", "订单\nid · 用户 id", "明细\n订单 id · 商品 id", "商品\nid · 单价"],
      [
        [0, 1, "1 : N"],
        [1, 2, "1 : N"],
        [3, 2, "1 : N"],
      ],
    ],
    state: [
      "工单生命周期",
      ["待处理", "处理中", "待验收", "已关闭", "挂起"],
      [
        [0, 1, "分配"],
        [1, 2, "提交"],
        [2, 3, "通过"],
        [1, 4, "受阻"],
        [4, 2, "解决"],
      ],
    ],
    quadrant: [
      "任务优先级",
      [
        "重要且紧急\n立即处理 · 生产故障",
        "重要不紧急\n安排时间 · 季度规划",
        "紧急不重要\n委派 · 汇总报表",
        "不重要不紧急\n精简 · 例行会议",
      ],
      [],
    ],
    swot: [
      "产品分析",
      ["S  优势\n上手简单 · 本地运行", "W  劣势\n品牌知名度低", "O  机会\n新兴市场需求增长", "T  威胁\n同类产品竞争"],
      [],
    ],
    kanban: [
      "版本进度",
      ["收集需求", "整理反馈", "交互设计", "开发原型", "发布公告", "团队复盘"],
      [],
      ["待办", "待办", "进行中", "进行中", "已完成", "已完成"],
    ],
    swimlane: [
      "报销审批",
      ["提交发票", "审核申请", "核实金额", "支付款项", "确认到账"],
      [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
      ],
      ["申请人", "主管", "财务", "财务", "申请人"],
    ],
    sequence: [
      "登录时序",
      ["用户", "客户端", "认证服务"],
      [
        [0, 1, "输入凭据"],
        [1, 2, "请求认证"],
        [2, 1, "返回令牌"],
        [1, 0, "展示首页"],
      ],
    ],
    timeline: ["发布里程碑", ["1 月\n完成调研", "2 月\n原型评审", "3 月\n内部测试", "4 月\n正式上线"]],
    fishbone: ["交付延期分析", ["交付延期", "人员不足", "需求变化", "依赖延期", "测试缺陷", "环境不稳", "流程繁琐"]],
    journey: ["用户旅程", ["发现\n社交媒体", "探索\n浏览介绍", "尝试\n免费体验", "购买\n完成支付", "推荐\n分享给好友"]],
    brainstorm: [
      "提升复购率",
      ["提升复购率", "体验", "服务", "激励", "缩短下单路径", "定期回访", "会员积分", "老客礼遇"],
      [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [2, 5],
        [3, 6],
        [3, 7],
      ],
    ],
    logic: ["业务逻辑", ["投入资源", "核心活动", "直接产出", "短期效果", "长期影响"]],
    wbs: ["活动筹备", ["活动筹备", "线上推广", "现场执行", "海报", "推文", "场地", "物料"]],
    concept: [
      "生态系统",
      ["生态系统", "生物", "环境", "生产者", "消费者", "土壤", "水"],
      [
        [0, 1, "包含"],
        [0, 2, "包含"],
        [1, 3, "分为"],
        [1, 4, "分为"],
        [2, 5, "例如"],
        [2, 6, "例如"],
      ],
    ],
  }
  function sample(kind) {
    if (Object.hasOwn(Charts.names, kind)) return Charts.sample(kind)
    const [title, labels, links, lanes] = examples[kind]
    const nodes = labels.map((text, i) => ({ id: "n" + i, text, lane: lanes?.[i] }))
    const pairs =
      links ||
      nodes
        .slice(1)
        .map((_, i) => [["tree", "wbs"].includes(kind) ? Math.floor(i / 2) : kind === "fishbone" ? 0 : i, i + 1])
    return {
      kind,
      title,
      nodes,
      edges: pairs.map(([a, b, label]) => ({ from: "n" + a, to: "n" + b, label: label || "" })),
    }
  }
  const fills = ["#eae4ff", "#e0f6ef", "#ffefdc", "#e3efff", "#ffe7ef", "#eef1fa"]
  const strokes = ["#7652cb", "#169575", "#d77a35", "#5081cb", "#cf688f", "#737d99"]
  function build(raw) {
    const kind = raw.kind
    if (typeof kind !== "string" || !Object.hasOwn(names, kind)) throw Error("无法识别图表类型，请指定一种图表重试")
    if (Object.hasOwn(Charts.names, kind)) {
      const chart = Charts.normalize(raw)
      Charts.image(chart)
      return Diagram.validate({
        ...Diagram.empty(chart.title),
        nodes: [{ id: "chart", type: "chart", x: 0, y: 0, w: 720, h: 440, chart }],
      })
    }
    const graph = Diagram.empty(String(raw.title || names[kind]).slice(0, 100))
    if (!Array.isArray(raw.nodes) || !raw.nodes.length || !Array.isArray(raw.edges || []))
      throw Error("需要节点与连线列表")
    const ids = new Map()
    const horizontal = ["mind", "guide", "flow", "er", "state", "logic", "journey", "timeline", "brainstorm"].includes(
      kind,
    )
    const layout = new dagre.graphlib.Graph({ multigraph: true })
    layout.setGraph({
      rankdir: horizontal ? "LR" : "TB",
      nodesep: 32,
      ranksep: horizontal ? 76 : 64,
      marginx: 16,
      marginy: 16,
    })
    graph.nodes = raw.nodes.map((n, i) => {
      const id = String(n.id ?? i)
      if (ids.has(id)) throw Error("节点编号重复 " + id)
      ids.set(id, "node" + i)
      const text = String(n.text ?? n.label ?? "").trim()
      if (!text) throw Error("请为节点添加文字")
      const decision = ["decision", "flow"].includes(kind) && /[?？]$/.test(text)
      const type = ["rect", "round", "ellipse", "diamond", "hexagon", "triangle", "database", "note"].includes(n.type)
        ? n.type
        : decision
          ? "diamond"
          : kind === "brainstorm" && i
            ? "note"
            : kind === "architecture" && /数据库/.test(text)
              ? "database"
              : kind === "er"
                ? "rect"
                : "round"
      const featured = !i && ["mind", "tree", "org", "wbs", "concept", "brainstorm", "fishbone"].includes(kind)
      const color = i % fills.length
      const w =
        type === "diamond"
          ? 178
          : kind === "sequence"
            ? 164
            : Math.max(125, Math.min(220, Math.max(...text.split("\n").map((t) => t.length)) * 17 + 38))
      const h = Math.max(
        type === "diamond" ? 94 : kind === "brainstorm" ? 84 : 60,
        26 + text.split("\n").reduce((v, t) => v + Math.ceil(Math.max(1, t.length) / (w / 17 - 2)) * 22, 0),
      )
      layout.setNode("node" + i, { width: w, height: h })
      return {
        id: "node" + i,
        type,
        text: kind === "guide" ? i + 1 + " · " + text : text,
        x: 0,
        y: 0,
        w,
        h,
        font: 16,
        fill: featured ? strokes[0] : fills[color],
        stroke: strokes[color],
        color: featured ? "#ffffff" : "#27324c",
        bold: featured || kind === "org" || kind === "sequence",
        width: 1.7,
      }
    })
    const tree = ["mind", "org", "wbs", "tree", "network", "brainstorm"].includes(kind)
    const links = raw.edges || []
    graph.edges = links.map((e, i) => {
      const from = ids.get(String(e.from)),
        to = ids.get(String(e.to))
      if (!from || !to) throw Error("连线缺少对应节点 " + e.from + " → " + e.to)
      const label = String(e.label || "")
      layout.setEdge(
        from,
        to,
        { width: horizontal ? Math.min(150, label.length * 14) : 0, height: label ? 20 : 0 },
        "link" + i,
      )
      const route = ["mind", "network", "brainstorm", "er", "concept", "decision"].includes(kind) ? "straight" : "elbow"
      return { id: "link" + i, from, to, label, route, stroke: "#78839c", font: 14, arrow: !tree && kind !== "er" }
    })
    if (kind === "quadrant" || kind === "swot") {
      if (graph.nodes.length !== 4) throw Error("四格分析需要四个节点，每格一个")
      graph.nodes.forEach((n, i) =>
        Object.assign(n, { x: (i % 2) * 314, y: Math.floor(i / 2) * 162, w: 300, h: 148, type: "round", bold: true }),
      )
    } else if (kind === "swimlane" || kind === "kanban") {
      const lanes = new Map(),
        kanban = kind === "kanban"
      const size = Math.max(100, ...graph.nodes.map((n) => n.h + 28))
      graph.nodes.forEach((n, i) => {
        const lane = String(raw.nodes[i].lane || "未分配")
        if (!lanes.has(lane)) lanes.set(lane, { index: lanes.size, count: 0 })
        const row = lanes.get(lane)
        n.x = kanban ? row.index * 258 : 162 + i * 256
        n.y = kanban ? 80 + size * row.count++ : size * row.index + (size - n.h) / 2
        n.w = 222
        if (kanban) n.type = "note"
      })
      const heads = Array.from(lanes, ([text, row]) => ({
        id: "lane" + row.index,
        type: "round",
        text,
        x: kanban ? row.index * 258 : 0,
        y: kanban ? 0 : row.index * size + (size - 56) / 2,
        w: kanban ? 222 : 128,
        h: 56,
        font: 16,
        fill: strokes[row.index % strokes.length],
        stroke: "none",
        color: "#ffffff",
        bold: true,
      }))
      if (!kanban) {
        heads
          .slice(1)
          .forEach((_, i) =>
            graph.edges.push({
              id: "divider" + i,
              from: [0, (i + 1) * size],
              to: [graph.nodes.length * 256 + 162, (i + 1) * size],
              stroke: "#c6cce0",
              arrow: false,
              dash: true,
              width: 1,
            }),
          )
      }
      graph.nodes.unshift(...heads)
    } else if (kind === "sequence") {
      const x = (id) => Number(id.slice(4)) * 250 + 82
      graph.nodes.forEach((n, i) => {
        n.x = i * 250
        graph.edges.push({
          id: "axis" + i,
          from: n.id,
          to: [x(n.id), 116 + links.length * 78],
          dash: true,
          arrow: false,
          stroke: "#a2abc2",
          start: "bottom",
        })
      })
      graph.edges.slice(0, links.length).forEach((e, i) => {
        const y = 110 + i * 78
        e.from = [x(e.from), y]
        e.to = [x(e.to), y]
      })
    } else if (kind === "fishbone") {
      const end = Math.ceil((graph.nodes.length - 1) / 2) * 240 + 80
      graph.nodes.forEach((n, i) => {
        n.x = i ? Math.floor((i - 1) / 2) * 240 : end
        n.y = i ? (i % 2 ? 0 : 270) : 165 - n.h / 2
      })
      graph.edges = graph.nodes
        .slice(1)
        .map((n, i) => ({ id: "rib" + i, from: n.id, to: [n.x + 205, 165], arrow: false }))
      graph.edges.push({ id: "spine", from: [0, 165], to: graph.nodes[0].id, width: 3 })
    } else {
      dagre.layout(layout)
      graph.nodes.forEach((n) => {
        const pt = layout.node(n.id)
        n.x = pt.x - n.w / 2
        n.y = pt.y - n.h / 2
      })
    }
    if (kind === "timeline") {
      const lineY = Math.max(...graph.nodes.map((n) => n.h)) + 45
      graph.nodes.forEach((n, i) => {
        n.x = i * 248
        n.w = 194
        n.y = i % 2 ? lineY + 44 : lineY - 44 - n.h
        graph.edges.push({ id: "stem" + i, from: n.id, to: [n.x + n.w / 2, lineY], arrow: false, stroke: n.stroke })
      })
      graph.edges = graph.edges.filter((e) => e.id.startsWith("stem"))
      graph.edges.push({ id: "axis", from: [0, lineY], to: [graph.nodes.length * 248, lineY], width: 3 })
    }
    return Diagram.validate(graph)
  }
  function steps(graph) {
    const chart = graph.nodes[0]?.chart
    if (chart) return chart.kind === "radar" ? chart.series.length : chart.labels.length - leadingZeros(chart)
    return graph.nodes.length + graph.edges.filter((e) => Array.isArray(e.from) && Array.isArray(e.to)).length
  }
  function leadingZeros(chart) {
    return ["pie", "donut", "rose", "treemap", "sankey"].includes(chart.kind)
      ? chart.series[0].values.findIndex((v) => v > 0)
      : 0
  }
  function step(graph, index) {
    const total = steps(graph)
    if (index >= total) return graph
    const c = graph.nodes[0].chart
    if (c) {
      if (c.kind === "radar") return build({ ...c, series: c.series.slice(0, index) })
      const length = index + leadingZeros(c)
      return build({
        ...c,
        labels: c.labels.slice(0, length),
        series: c.series.map((s) => ({ ...s, values: s.values.slice(0, length) })),
      })
    }
    const nodes = graph.nodes.slice(0, index),
      ids = new Set(nodes.map((n) => n.id))
    let free = graph.nodes.length
    const edges = graph.edges.filter((e) =>
      Array.isArray(e.from) && Array.isArray(e.to)
        ? ++free <= index
        : [e.from, e.to].every((t) => Array.isArray(t) || ids.has(t)),
    )
    return { ...graph, nodes, edges }
  }
  return { names, diagrams, build, sample, steps, step }
})()
