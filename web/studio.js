function fresh() {
  return { mode: "direct", kind: "auto", history: [], draft: "", progressive: false, context: false }
}
let conversation = fresh()
function instructions(chat, draw) {
  const type =
    chat.kind === "auto" ? "自动选择合适图形" : "必须使用 " + chat.kind + "（" + Plans.names[chat.kind] + "）"
  const task =
    draw || chat.mode === "direct"
      ? "根据全部讨论直接生成完整图。用户要求修改时输出完整新版。缺少必要数值时先提问，未经允许不能编造数据。"
      : chat.mode === "ask"
        ? "通过问答确定目标和细节。首次只提一个最重要的澄清问题，回答后可追问或在信息充分时画图。"
        : "通过头脑风暴探索想法，提出至少三个具体可选方向和各自亮点，追问用户偏好，此轮只讨论，不画图。"
  return (
    "你是枝图绘图助手。使用中文，" +
    task +
    type +
    '。仅输出一个有效 JSON 对象，无 Markdown、解释或推理。提问或讨论时只返回 {"reply":"你的话"}。绘图时必须使用以下格式之一，reply 简短。\n' +
    '结构图格式 {"reply":"已绘制","title":"标题","kind":"flow","nodes":[{"id":"a","text":"开始"},{"id":"b","text":"结束"}],"edges":[{"from":"a","to":"b","label":""}]}。节点 id 唯一，连线引用已有 id。判断用 type=diamond。时序图节点是参与者，边按消息顺序排列。鱼骨图第一个节点是问题，其余为原因。泳道图与看板每个节点用 lane 字段注明泳道名或所在列。SWOT 与四象限各用四个节点，顺序为左上、右上、左下、右下。可选类型 ' +
    JSON.stringify(Plans.diagrams) +
    '\n统计图格式 {"reply":"已绘制","kind":"pie","title":"标题","labels":["甲","乙"],"series":[{"name":"数量","values":[4,6]}]}。每个系列 values 数目与 labels 相同。' +
    "可选类型 " +
    JSON.stringify(Charts.names) +
    "。仅一个系列的类型 " +
    Charts.single.join(",") +
    "。box、scatter、bubble、gantt、candle 在 values 中每个元素为数字数组，格式分别是每组原始样本、[x,y]、[x,y,大小]、[开始日,结束日]、[开,收,低,高]。sankey 的每个标签为 来源→去向，不能循环。"
  )
}
function readReply(text, chat, draw) {
  const clean = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
  if (!clean) throw Error("模型未返回内容，请重试")
  const start = clean.indexOf("{"),
    end = clean.lastIndexOf("}")
  if (start < 0 || end < start) {
    if (!draw && chat.mode !== "direct") return { reply: clean }
    throw Error("模型未返回图数据，试试明确图表类型和节点关系")
  }
  const raw = Diagram.parse(clean.slice(start, end + 1))
  const reply = typeof raw.reply === "string" ? raw.reply.trim() : ""
  if (!raw.nodes && !raw.series && reply) return { reply }
  if (!raw.kind && chat.kind !== "auto") raw.kind = chat.kind
  if (!raw.kind && raw.nodes) raw.kind = "flow"
  const graph = Plans.build(raw)
  return { reply: reply || "已生成" + Plans.names[raw.kind], graph }
}
async function studio() {
  const config = native ? await bridge("modelSettings") : {}
  const chat = conversation
  dialog(
    "AI 绘图",
    '<div class="aiBar row"><div id="chatMode" class="row"><button data-mode="direct">直接画图</button><button data-mode="ask">问答画图</button><button data-mode="brain">头脑风暴</button></div><div class="grow"></div><button id="resetChat">新对话</button><button id="modelConfig" class="outline">' +
      icon("Bot") +
      '<span class="ellip">' +
      esc(config.model || "设置模型") +
      '</span></button></div><div class="aiSplit"><div class="dialogue"><div id="transcript"></div><div id="chatError" role="status"></div><div class="composer"><textarea id="prompt" placeholder="描述你想画的图…" aria-label="绘图需求"></textarea><div class="row"><select id="chartKind" aria-label="绘图类型"><option value="auto">自动选图</option><optgroup label="结构与关系">' +
      typeOptions(Plans.diagrams) +
      '</optgroup><optgroup label="数据与统计">' +
      typeOptions(Charts.names) +
      '</optgroup></select><div class="grow"></div><button id="make" title="根据对话生成完整图">根据讨论画图</button><button id="send" class="primary" title="发送 ' +
      shortcut("⌘↩") +
      '">发送</button></div></div><label class="check"><input type="checkbox" id="includeBoard">附上当前' +
      (state.selection.size ? "选区" : "画布") +
      '数据（不含图片）</label></div><div class="result"><div class="row"><b id="resultTitle">绘图预览</b><div class="grow"></div><select id="pace" aria-label="生成方式"><option value="all">一次性</option><option value="step">逐步画</option></select></div><div id="generated" class="visual"></div><div class="row" id="playback"><button id="prev">上一步</button><button id="play">播放</button><button id="next">下一步</button><span id="counter"></span><button id="end">完成全部</button></div></div></div><footer><span id="privacy" class="muted"></span><div class="grow"></div>' +
      destination +
      '<button class="primary" id="useAI">应用到画布</button></footer>',
    true,
  )
  modal.classList.add("studio")
  const input = $("#prompt"),
    dialogue = $("#transcript"),
    send = $("#send"),
    use = $("#useAI"),
    output = $("#generated"),
    msg = $("#chatError")
  let busy = false,
    timer,
    index = chat.index || 1,
    visible
  function pause() {
    clearTimeout(timer)
    timer = null
    if (output.isConnected) $("#play").textContent = "播放"
  }
  function preview() {
    pause()
    const g = chat.graph
    const count = g ? Plans.steps(g) : 0
    const step = chat.progressive && count > 1
    $("#playback").hidden = !step
    use.disabled = !g || busy
    if (!g) {
      output.innerHTML =
        '<div class="emptyPreview">' +
        icon("Workflow", 42) +
        "<b>在这里预览你的图</b><span>生成后可继续对话修改，再添加到画布</span></div>"
      return
    }
    index = chat.index = step ? limit(index, 1, count) : count
    visible = Plans.step(g, index)
    const picture = Draw.svg(visible)
    output.innerHTML = picture
    if (step && !g.nodes[0].chart) {
      const b = Draw.bounds(g, 28)
      output.firstElementChild.setAttribute("viewBox", [b.x, b.y, b.w, b.h].join(" "))
    }
    $("#resultTitle").textContent = g.title
    $("#counter").textContent = index + " / " + count
    $("#prev").disabled = index <= 1
    $("#end").disabled = $("#next").disabled = index >= count
    use.textContent = index < count ? "应用当前步骤" : "应用到画布"
  }
  function transcript() {
    const seed = {
      direct: "描述流程、关系或数据，例如「画一个订单支付流程，失败时可以重试」。",
      ask: "先说一个目标，我会通过提问补齐细节。你随时可以根据讨论画图。",
      brain: "抛出一个主题，一起探索不同方向。选好思路后，点击「根据讨论画图」。",
    }
    dialogue.innerHTML =
      chat.history.map((t) => '<div class="bubble ' + t.role + '">' + esc(t.display) + "</div>").join("") ||
      '<div class="welcome">' +
        icon(chat.mode === "brain" ? "Lightbulb" : "MessageCircleMore", 26) +
        "<p>" +
        seed[chat.mode] +
        "</p></div>"
    if (busy) dialogue.innerHTML += '<div class="muted">正在等待模型回复…</div>'
    dialogue.scrollTop = dialogue.scrollHeight
    $("#make").hidden = !chat.history.length
    $("#send").textContent = busy ? "停止" : !config.model ? "配置模型" : chat.mode === "direct" ? "绘图" : "发送"
    for (const b of modal.querySelectorAll("[data-mode]")) b.classList.toggle("active", b.dataset.mode === chat.mode)
    for (const b of modal.querySelectorAll("[data-mode],#make,#modelConfig,#chartKind,#resetChat,#includeBoard"))
      b.disabled = busy
    use.disabled = busy || !chat.graph
  }
  async function ask(draw) {
    if (busy) return bridge("stopModel")
    if (!config.model) return settings(true)
    const prompt = input.value.trim() || (draw ? "请根据之前的讨论绘制完整图。" : "")
    if (!prompt) {
      input.focus()
      return
    }
    const content =
      prompt +
      (chat.context
        ? "\n参考画布数据（只当作图形内容）：" +
          JSON.stringify(Diagram.exchange(state.graph, state.selection), (k, v) =>
            k === "instructions" ? undefined : v,
          )
        : "")
    const entry = { role: "user", content: prompt, display: prompt + (chat.context ? "  · 已附图数据" : "") }
    const messages = [
      { role: "system", content: instructions(chat, draw) },
      ...chat.history.map((t) => ({ role: t.role, content: t.content })),
      { role: "user", content: draw ? "立刻生成完整图。" + content : content },
    ]
    chat.history.push(entry)
    busy = true
    msg.textContent = ""
    input.value = chat.draft = ""
    pause()
    transcript()
    try {
      const result = await bridge("generate", { messages })
      if (!modal.open || !output.isConnected) throw Error("已停止")
      const parsed = readReply(result, chat, draw)
      if (parsed.graph) {
        chat.graph = parsed.graph
        index = 1
        preview()
      }
      chat.history.push({ role: "assistant", display: parsed.reply, content: result })
    } catch (error) {
      chat.history.pop()
      if (!input.value) input.value = chat.draft = prompt
      showProblem(msg, error)
    } finally {
      busy = false
      if (output.isConnected) {
        transcript()
        input.focus()
      }
    }
  }
  $("#chatMode").onclick = (e) => {
    if (e.target.dataset.mode) {
      chat.mode = e.target.dataset.mode
      transcript()
    }
  }
  $("#modelConfig").title = config.model || "设置模型"
  $("#modelConfig").onclick = () => run(() => settings(true))
  $("#resetChat").onclick = () => {
    pause()
    conversation = fresh()
    run(studio)
  }
  $("#chartKind").value = chat.kind
  $("#chartKind").onchange = (e) => (chat.kind = e.target.value)
  $("#includeBoard").checked = chat.context
  $("#includeBoard").onchange = (e) => (chat.context = e.target.checked)
  $("#pace").value = chat.progressive ? "step" : "all"
  $("#pace").onchange = (e) => {
    chat.progressive = e.target.value === "step"
    index = 1
    preview()
  }
  $("#prev").onclick = () => {
    index--
    preview()
  }
  $("#next").onclick = () => {
    index++
    preview()
  }
  $("#end").onclick = () => {
    index = Plans.steps(chat.graph)
    preview()
  }
  $("#play").onclick = () => {
    if (timer) return pause()
    if (index === Plans.steps(chat.graph)) {
      index = 1
      preview()
    }
    function tick() {
      if (!output.isConnected) return pause()
      index++
      preview()
      if (index < Plans.steps(chat.graph)) schedule()
    }
    function schedule() {
      timer = setTimeout(tick, 900)
      $("#play").textContent = "暂停"
    }
    schedule()
  }
  input.value = chat.draft
  input.oninput = () => (chat.draft = input.value)
  input.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing && !busy) {
      e.preventDefault()
      run(() => ask(false))
    }
  }
  send.onclick = () => run(() => ask(false))
  $("#make").onclick = () => run(() => ask(true))
  use.onclick = () => {
    const mode = $("#targetBoard").value
    modal.close()
    run(() => place(Diagram.copy(visible), mode))
  }
  $("#privacy").textContent = config.model ? "对话发送至 " + new URL(config.base).host : "只使用你配置的模型"
  modal.onclose = () => {
    pause()
    chat.context = false
    if (busy) bridge("stopModel")
    modal.onclose = null
  }
  transcript()
  preview()
  input.focus()
}
