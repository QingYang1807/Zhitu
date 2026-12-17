"use strict"
function typeOptions(list) {
  return Object.entries(list)
    .map(([key, name]) => '<option value="' + key + '">' + name + "</option>")
    .join("")
}
function showProblem(el, err) {
  el.classList.add("error")
  el.textContent = err.message || String(err)
}
function place(graph, mode) {
  if (mode === "new") return activate(graph)
  const before = Draw.bounds(state.graph, 0),
    add = Draw.bounds(graph, 0)
  if (before && add) {
    const dx = before.x + before.w + 40 - add.x,
      dy = before.y - add.y - 25
    for (const n of graph.nodes) {
      n.x += dx
      n.y += dy
    }
    for (const e of graph.edges)
      for (const p of [e.from, e.to])
        if (Array.isArray(p)) {
          p[0] += dx
          p[1] += dy
        }
  }
  tool("select")
  insert(graph)
  fit()
}
const destination =
  '<select id="targetBoard" aria-label="绘制位置"><option value="new">新建画布</option><option value="insert">插入当前画布</option></select>'
function importDrawio(text) {
  const pages = Drawio.pages(text)
  dialog(
    "导入 draw.io",
    '<div class="row"><span>图页</span><select id="drawPage">' +
      pages.map((p, i) => '<option value="' + i + '">' + esc(p.title) + "</option>").join("") +
      '</select><span class="muted">共 ' +
      pages.length +
      ' 页</span></div><div id="drawPreview" class="visual"></div><div id="report" role="status"></div><footer>' +
      destination +
      '<button class="primary" id="apply">导入此页</button></footer>',
    true,
  )
  const pick = $("#drawPage")
  const preview = () => {
    $("#apply").disabled = true
    $("#drawPreview").innerHTML = ""
    try {
      const result = Drawio.decode(pages[pick.value])
      const graph = result.graph
      $("#drawPreview").innerHTML = Draw.svg(graph)
      $("#report").className = ""
      $("#report").textContent =
        graph.nodes.length + " 个节点 · " + graph.edges.length + " 条连线　" + result.warnings.join(" · ")
      $("#apply").disabled = false
      $("#apply").onclick = () => {
        const mode = $("#targetBoard").value
        modal.close()
        run(() => place(graph, mode))
      }
    } catch (error) {
      showProblem($("#report"), error)
    }
  }
  pick.onchange = preview
  preview()
}
function gallery(node) {
  const chart = !!node
  dialog(
    chart ? "编辑图表数据" : "图表模板",
    '<div class="catalog"><div class="catalogList"></div><div class="workbench"><div id="chartPreview" class="visual"></div><div id="chartFields"><input id="chartTitle" aria-label="图表标题" placeholder="图表标题"><div id="sheetHint" class="muted"></div><textarea id="sheet" aria-label="图表数据" spellcheck="false" wrap="off"></textarea></div><div id="sheetStatus" role="status"></div></div></div><footer>' +
      (chart ? '<button data-act="close">取消</button>' : destination) +
      '<button id="addChart" class="primary">' +
      (chart ? "保存修改" : "使用模板") +
      "</button></footer>",
    true,
  )
  modal.classList.add("studio")
  const list = $(".catalogList"),
    title = $("#chartTitle"),
    sheet = $("#sheet"),
    status = $("#sheetStatus")
  function section(label, types) {
    return (
      "<h4>" +
      label +
      "</h4><div>" +
      Object.entries(types)
        .map(([key, name]) => '<button data-kind="' + key + '">' + name + "</button>")
        .join("") +
      "</div>"
    )
  }
  list.innerHTML = (chart ? "" : section("结构与关系", Plans.diagrams)) + section("数据与统计", Charts.names)
  const drafts = new Map()
  let kind, graph
  function preview() {
    const stat = Object.hasOwn(Charts.names, kind)
    $("#chartFields").hidden = !stat
    $("#chartPreview").innerHTML = ""
    $("#addChart").disabled = true
    status.className = "muted"
    try {
      const spec = stat ? Charts.read(kind, title.value, sheet.value) : Plans.sample(kind)
      graph = Plans.build(spec)
      $("#chartPreview").innerHTML = Draw.svg(graph, false)
      status.textContent = stat
        ? "双击画布中的图表可再次编辑数据"
        : "包含 " + graph.nodes.length + " 个可编辑图形 · " + graph.edges.length + " 条连线"
      $("#addChart").disabled = false
    } catch (error) {
      showProblem(status, error)
    }
  }
  function choose(key) {
    if (kind && Object.hasOwn(Charts.names, kind)) drafts.set(kind, { title: title.value, text: sheet.value })
    const previous = kind
    kind = key
    list.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.kind === key))
    if (Object.hasOwn(Charts.names, key)) {
      const initial = chart && key === node.chart.kind ? node.chart : Charts.sample(key)
      const draft = drafts.get(key)
      const reuse =
        chart &&
        Object.hasOwn(Charts.names, previous) &&
        !Charts.columns[key] &&
        !Charts.columns[previous] &&
        (!Charts.single.includes(key) || sheet.value.split("\n")[0].split(/[\t,，]/).length === 2)
      if (!reuse || draft) {
        title.value = draft?.title ?? initial.title
        sheet.value = draft?.text ?? Charts.table(initial)
      }
      $("#sheetHint").textContent = (Charts.columns[key] || "首行写列名，制表符或逗号分列") + " · 可从表格粘贴"
    }
    preview()
  }
  list.onclick = (e) => {
    const key = e.target.closest("button")?.dataset.kind
    if (key) choose(key)
  }
  title.oninput = sheet.oninput = preview
  $("#addChart").onclick = () => {
    modal.close()
    if (chart)
      return change(() => {
        node.chart = graph.nodes[0].chart
      })
    const mode = $("#targetBoard").value
    run(() => place(graph, mode))
  }
  choose(node?.chart.kind || "flow")
  list.querySelector(".active").scrollIntoView({ block: "nearest" })
}
