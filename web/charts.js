const Charts = (() => {
  const names = {
    bar: "柱状图",
    horizontal: "条形图",
    stack: "堆叠柱状图",
    line: "折线图",
    area: "面积图",
    combo: "柱线组合图",
    pie: "饼图",
    donut: "环形图",
    rose: "玫瑰图",
    radar: "雷达图",
    funnel: "漏斗图",
    box: "箱线图",
    scatter: "散点图",
    bubble: "气泡图",
    histogram: "直方图",
    heat: "热力图",
    waterfall: "瀑布图",
    treemap: "矩形树图",
    gauge: "仪表盘",
    candle: "K 线图",
    gantt: "甘特图",
    sankey: "桑基图",
  }
  const colors = ["#7355d9", "#18a78b", "#ef9360", "#5086de", "#d96597", "#d5ac43", "#686f94"]
  const single = [
    "pie",
    "donut",
    "rose",
    "funnel",
    "box",
    "scatter",
    "bubble",
    "histogram",
    "waterfall",
    "treemap",
    "gauge",
    "candle",
    "gantt",
    "sankey",
  ]
  const columns = {
    box: "每行输入一组原始观测值，样本数可以不同",
    scatter: "每行一个点，输入 X、Y",
    bubble: "每行一个点，输入 X、Y、大小",
    candle: "每行输入开盘、收盘、最低、最高",
    gantt: "每行输入开始日、结束日（天数）",
    sankey: "首列放「来源→去向」，流量为非负数，流向不可循环",
    histogram: "每行一个观测值，将自动分箱",
    gauge: "输入一行 0 到 100 的百分比",
  }
  const lengths = { scatter: 2, bubble: 3, candle: 4, gantt: 2 }
  function sample(kind) {
    const labels = ["一月", "二月", "三月", "四月", "五月", "六月"]
    const set = (title, labels, values, name = "数量") => ({ kind, title, labels, series: [{ name, values }] })
    if (kind === "box")
      return set(
        "响应时长分布",
        ["客服 A", "客服 B", "客服 C", "客服 D"],
        [
          [5, 7, 11, 9, 14, 8, 6, 21],
          [10, 13, 15, 19, 17, 13, 22],
          [4, 6, 10, 8, 3, 12, 9],
          [9, 15, 13, 18, 20, 15, 17],
        ],
        "分钟",
      )
    if (kind === "sankey")
      return set(
        "用户来源与去向",
        ["搜索→首页", "社交→首页", "推荐→详情", "首页→详情", "首页→离开", "详情→购买", "详情→离开"],
        [55, 35, 20, 70, 20, 48, 42],
        "访客",
      )
    if (kind === "gauge") return set("年度目标", ["完成率"], [72], "百分比")
    if (kind === "candle")
      return set(
        "每日价格",
        ["周一", "周二", "周三", "周四", "周五"],
        [
          [21, 26, 20, 28],
          [26, 24, 22, 27],
          [24, 28, 24, 30],
          [28, 29, 27, 31],
          [29, 27, 25, 30],
        ],
        "价格",
      )
    if (kind === "gantt")
      return set(
        "项目排期 · 天",
        ["调研", "方案", "开发", "测试", "发布"],
        [
          [1, 5],
          [4, 9],
          [8, 19],
          [15, 22],
          [22, 25],
        ],
        "日期",
      )
    if (kind === "histogram")
      return set(
        "订单金额分布",
        Array.from({ length: 18 }, (_, i) => "订单" + (i + 1)),
        [12, 19, 24, 27, 43, 42, 31, 41, 58, 26, 35, 15, 36, 20, 29, 39, 30, 23],
        "金额",
      )
    if (["scatter", "bubble"].includes(kind))
      return set(
        "投入与产出",
        labels,
        [
          [4, 6, 3],
          [6, 4, 8],
          [5, 11, 5],
          [9, 14, 4],
          [14, 13, 6],
          [17, 19, 4],
        ].map((v) => v.slice(0, lengths[kind])),
        "项目",
      )
    if (kind === "waterfall")
      return set("现金流变动", ["期初", "收入", "材料", "运费", "人力", "补贴"], [56, 34, -12, -5, -14, 9], "万元")
    if (kind === "funnel")
      return set("购买转化", ["访问", "浏览", "收藏", "加购", "支付"], [1000, 820, 610, 370, 260], "人数")
    if (single.includes(kind))
      return set("渠道占比", ["搜索", "社交", "直接访问", "推荐", "其他"], [38, 24, 19, 12, 7], "访客")
    const radar = kind === "radar"
    return {
      kind,
      title: radar ? "能力对比" : "上半年销售额 · 万元",
      labels: radar ? ["设计", "研发", "运营", "市场", "服务", "交付"] : labels,
      series: [
        { name: "一组", values: [42, 57, 48, 76, 65, 89] },
        { name: "二组", values: [28, 38, 61, 45, 72, 61] },
      ],
    }
  }
  function normalize(raw) {
    const kind = raw?.kind
    if (typeof kind !== "string" || !Object.hasOwn(names, kind)) throw Error("请选择图表类型")
    const title =
      String(raw.title || names[kind])
        .trim()
        .slice(0, 100) || names[kind]
    if (
      !Array.isArray(raw.labels) ||
      !raw.labels.length ||
      raw.labels.some((v) => !["string", "number"].includes(typeof v) || !String(v).trim())
    )
      throw Error("请填写每行的名称")
    const labels = raw.labels.map(String)
    if (labels.some((v) => /[\t\r\n]/.test(v))) throw Error("行名不能有换行或制表符")
    if (
      !Array.isArray(raw.series) ||
      !raw.series.length ||
      (single.includes(kind) && raw.series.length !== 1) ||
      (kind === "combo" && raw.series.length < 2)
    )
      throw Error(kind === "combo" ? "组合图至少需要两列数值" : "请检查系列数，这种图表需要一个系列")
    if (kind === "gauge" && labels.length !== 1) throw Error("仪表盘仅显示一个百分比")
    if (kind === "sankey") {
      const outgoing = new Map(),
        incoming = new Map()
      for (const label of labels) {
        const parts = label.split("→").map((v) => v.trim())
        if (parts.length !== 2 || parts.some((v) => !v)) throw Error("请按 来源→去向 填写流向")
        const [a, b] = parts
        if (!outgoing.has(a)) outgoing.set(a, [])
        outgoing.get(a).push(b)
        incoming.set(a, incoming.get(a) || 0)
        incoming.set(b, (incoming.get(b) || 0) + 1)
      }
      const todo = [...incoming.keys()].filter((k) => !incoming.get(k))
      for (const k of todo)
        for (const next of outgoing.get(k) || []) {
          incoming.set(next, incoming.get(next) - 1)
          if (!incoming.get(next)) todo.push(next)
        }
      if (todo.length !== incoming.size) throw Error("桑基图中存在循环流向")
    }
    const series = raw.series.map((s, i) => {
      if (!Array.isArray(s?.values) || s.values.length !== labels.length)
        throw Error("每个系列的数值数量要与名称数量相同")
      const values = s.values.map((v, j) => {
        const invalid = () => {
          throw Error("第 " + (j + 1) + " 组数据无效。" + (columns[kind] || "请检查数值"))
        }
        if (kind === "box" || lengths[kind]) {
          if (
            !Array.isArray(v) ||
            !v.length ||
            !v.every(Number.isFinite) ||
            (lengths[kind] && v.length !== lengths[kind])
          )
            invalid()
          if (
            (kind === "candle" && (v[2] > Math.min(v[0], v[1]) || v[3] < Math.max(v[0], v[1]))) ||
            (kind === "gantt" && (v[0] < 0 || v[1] < v[0])) ||
            (kind === "bubble" && v[2] <= 0)
          )
            invalid()
        } else if (
          !Number.isFinite(v) ||
          (["pie", "donut", "rose", "gauge", "funnel", "treemap", "sankey", "radar"].includes(kind) && v < 0) ||
          (kind === "gauge" && v > 100)
        )
          invalid()
        return v
      })
      if (["pie", "donut", "rose", "treemap", "sankey"].includes(kind) && !values.some((v) => v > 0))
        throw Error("至少需要一个正数")
      const name = String(s.name || "系列" + (i + 1))
      if (/[\t\r\n]/.test(name)) throw Error("列名不能有换行或制表符")
      return { name, values }
    })
    return { kind, title, labels, series }
  }
  function table(chart) {
    const names = {
      box: ["原始样本"],
      scatter: ["X", "Y"],
      bubble: ["X", "Y", "大小"],
      candle: ["开", "收", "低", "高"],
      gantt: ["开始日", "结束日"],
    }
    return [
      ["名称", ...(names[chart.kind] || chart.series.map((s) => s.name))],
      ...chart.labels.map((v, i) => [v, ...chart.series.flatMap((s) => s.values[i])]),
    ]
      .map((row) => row.join("\t"))
      .join("\n")
  }
  function read(kind, title, text) {
    const rows = text
      .trim()
      .split(/\r?\n/)
      .filter((v) => v.trim())
      .map((row) => row.split(row.includes("\t") ? /\t/ : /[,，]/).map((v) => v.trim()))
    const headings = rows.shift()?.slice(1)
    if (!headings?.length || !rows.length) throw Error("首行是列名，请使用制表符或逗号分列")
    const data = rows.map((row, i) => {
      if (
        row.length < 2 ||
        (kind !== "box" && row.length !== headings.length + 1) ||
        row.slice(1).some((v) => v === "")
      )
        throw Error("请检查第 " + (i + 2) + " 行的列数与空值")
      return row.slice(1).map(Number)
    })
    return normalize({
      kind,
      title,
      labels: rows.map((r) => r[0]),
      series:
        kind === "box" || lengths[kind]
          ? [{ name: headings[0], values: data }]
          : headings.map((name, i) => ({ name, values: data.map((r) => r[i]) })),
    })
  }
  function stats(sample) {
    const v = [...sample].sort((a, b) => a - b)
    const q = (p) => {
      const i = (v.length - 1) * p,
        a = Math.floor(i)
      return v[a] + (v[Math.ceil(i)] - v[a]) * (i - a)
    }
    const low = q(0.25),
      high = q(0.75),
      fence = (high - low) * 1.5
    const inside = v.filter((x) => x >= low - fence && x <= high + fence)
    return {
      box: [inside[0], low, q(0.5), high, inside.at(-1)],
      outliers: v.filter((x) => x < inside[0] || x > inside.at(-1)),
    }
  }
  function option(c) {
    const { kind, labels, series } = c
    const v = series[0].values,
      data = labels.map((name, i) => ({ name, value: v[i] }))
    const basic = {
      animation: false,
      color: colors,
      backgroundColor: "#ffffff",
      textStyle: { fontFamily: "PingFang SC, Microsoft YaHei UI, sans-serif", color: "#37425c", fontSize: 14 },
      title: {
        text: c.title,
        left: "center",
        top: 14,
        textStyle: { color: "#24243c", fontSize: 20, width: 660, overflow: "truncate" },
      },
      legend: { show: series.length > 1, bottom: 12, icon: "circle" },
    }
    const axis = {
      type: "category",
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#cdd3df" } },
      axisLabel: { color: "#475169", fontSize: 13 },
    }
    const num = { type: "value", splitLine: { lineStyle: { color: "#ebedf4" } } }
    const grid = {
      grid: { left: 30, right: 35, top: 75, bottom: series.length > 1 ? 60 : 35, containLabel: true },
      xAxis: axis,
      yAxis: num,
    }
    const chart = (items, options = grid) => ({ ...basic, ...options, series: items })
    if (["pie", "donut", "rose"].includes(kind))
      return chart(
        [
          {
            type: "pie",
            radius: [kind === "donut" ? "39%" : "0%", "65%"],
            center: ["50%", "55%"],
            roseType: kind === "rose" ? "radius" : false,
            data,
            label: { formatter: "{b}  {d}%", fontSize: 14 },
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
          },
        ],
        {},
      )
    if (kind === "sankey") {
      const links = data.map((d) => {
        const parts = d.name.split("→").map((v) => v.trim())
        return { source: parts[0], target: parts[1], value: d.value }
      })
      return chart(
        [
          {
            type: kind,
            top: 72,
            right: 98,
            bottom: 40,
            data: Array.from(new Set(links.flatMap((l) => [l.source, l.target])), (name) => ({ name })),
            links,
            lineStyle: { color: "gradient", opacity: 0.4 },
          },
        ],
        {},
      )
    }
    if (kind === "gauge")
      return chart(
        [
          {
            type: kind,
            data,
            center: ["50%", "57%"],
            progress: { show: true },
            detail: { formatter: "{value}%", offsetCenter: [0, "53%"] },
          },
        ],
        {},
      )
    if (kind === "treemap" || kind === "funnel")
      return chart(
        [
          {
            type: kind,
            top: 66,
            bottom: 25,
            sort: kind === "funnel" ? "descending" : true,
            data,
            breadcrumb: { show: false },
            label: { show: true, position: "inside", formatter: "{b}  {c}", fontSize: 15 },
            gap: 3,
          },
        ],
        {},
      )
    if (kind === "radar")
      return chart(
        [{ type: "radar", areaStyle: { opacity: 0.1 }, data: series.map((s) => ({ name: s.name, value: s.values })) }],
        {
          radar: {
            center: ["50%", "51%"],
            radius: "60%",
            indicator: labels.map((name) => ({ name, max: Math.max(1, ...series.flatMap((s) => s.values)) * 1.1 })),
          },
        },
      )
    if (kind === "box") {
      const summary = v.map(stats)
      return chart([
        { type: "boxplot", data: summary.map((s) => s.box), itemStyle: { color: "#e4dffd", borderWidth: 2 } },
        { type: "scatter", data: summary.flatMap((s, i) => s.outliers.map((x) => [i, x])) },
      ])
    }
    if (kind === "scatter" || kind === "bubble")
      return chart(
        [
          {
            type: "scatter",
            data,
            symbolSize: kind === "bubble" ? (point) => Math.sqrt(point[2] / Math.max(...v.map((a) => a[2]))) * 50 : 14,
            label: { show: true, position: "top", formatter: "{b}" },
          },
        ],
        { ...grid, xAxis: num },
      )
    if (kind === "histogram") {
      const low = Math.min(...v),
        high = Math.max(...v)
      const count = low === high ? 1 : Math.ceil(Math.sqrt(v.length)),
        step = (high - low) / count || 1
      const bins = Array(count).fill(0)
      v.forEach((x) => bins[Math.min(count - 1, Math.floor((x - low) / step))]++)
      const bound = (i) => Number((low + i * step).toPrecision(5))
      return chart([{ type: "bar", barWidth: "98%", data: bins }], {
        ...grid,
        xAxis: {
          ...axis,
          data: bins.map((_, i) => "[" + bound(i) + ", " + bound(i + 1) + (i === count - 1 ? "]" : ")")),
        },
      })
    }
    if (kind === "candle") return chart([{ type: "candlestick", data: v }])
    if (kind === "heat") {
      const all = series.flatMap((s) => s.values)
      return chart(
        [{ type: "heatmap", label: { show: true }, data: series.flatMap((s, i) => s.values.map((x, j) => [j, i, x])) }],
        {
          ...grid,
          legend: { show: false },
          yAxis: { ...axis, data: series.map((s) => s.name) },
          visualMap: {
            min: Math.min(...all),
            max: Math.max(...all),
            orient: "horizontal",
            bottom: 4,
            left: "center",
            inRange: { color: ["#f0ecff", "#7255d4"] },
          },
        },
      )
    }
    if (["gantt", "waterfall"].includes(kind)) {
      let sum = 0
      const ranges = kind === "gantt" ? v : v.map((x) => [sum, (sum += x)])
      const gantt = kind === "gantt"
      const values = ranges.map((r, i) => [i, ...r])
      return chart(
        [
          {
            type: "custom",
            encode: gantt ? { x: [1, 2], y: 0 } : { x: 0, y: [1, 2] },
            data: values,
            renderItem: (params, api) => {
              const pt = (k) => api.coord(gantt ? [api.value(k), api.value(0)] : [api.value(0), api.value(k)])
              const a = pt(1),
                b = pt(2),
                h = api.size([1, 1])[gantt ? 1 : 0] * 0.55
              const shape = gantt
                ? { x: a[0], y: a[1] - h / 2, width: b[0] - a[0], height: h }
                : { x: a[0] - h / 2, y: Math.min(a[1], b[1]), width: h, height: Math.abs(a[1] - b[1]) }
              return {
                type: "rect",
                shape,
                style: { fill: colors[gantt ? params.dataIndex % colors.length : api.value(2) < api.value(1) ? 2 : 1] },
              }
            },
          },
        ],
        gantt ? { ...grid, xAxis: num, yAxis: { ...axis, inverse: true } } : grid,
      )
    }
    return chart(
      series.map((s, i) => ({
        name: s.name,
        type: ["line", "area"].includes(kind) || (kind === "combo" && i > 0) ? "line" : "bar",
        stack: kind === "stack" ? "total" : undefined,
        areaStyle: kind === "area" ? { opacity: 0.15 } : undefined,
        barMaxWidth: 52,
        lineStyle: { width: 3 },
        symbolSize: 8,
        data: s.values,
      })),
      kind === "horizontal" ? { ...grid, xAxis: num, yAxis: axis } : grid,
    )
  }
  const cache = new Map()
  function image(chart) {
    const key = JSON.stringify(chart)
    if (cache.has(key)) return cache.get(key)
    const plot = echarts.init(null, null, { renderer: "svg", ssr: true, width: 720, height: 440 })
    try {
      plot.setOption(option(chart))
      const svg = plot.renderToSVGString()
      const bytes = new TextEncoder().encode(svg)
      let binary = ""
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
      const url = "data:image/svg+xml;base64," + btoa(binary)
      if (cache.size >= 40) cache.delete(cache.keys().next().value)
      cache.set(key, url)
      return url
    } finally {
      plot.dispose()
    }
  }
  return { names, columns, single, sample, normalize, read, table, stats, image }
})()
