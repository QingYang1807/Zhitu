async function settings(back = false) {
  const config = native ? await bridge("modelSettings") : {}
  dialog(
    "自定义模型",
    '<div class="settings"><label>Base URL<input id="baseUrl" type="url" placeholder="https://example.com/v1" spellcheck="false"></label><label>API Key<input id="apiKey" type="password" autocomplete="off" placeholder="' +
      (config.hasKey === "yes" ? "留空使用已保存的密钥" : "本地服务可留空") +
      '"></label><label class="check" ' +
      (config.hasKey === "yes" ? "" : "hidden") +
      '><input type="checkbox" id="clearKey">删除已保存的密钥</label><label>模型<div class="row"><input id="modelId" list="available" placeholder="获取列表或填写模型 ID" spellcheck="false"><button id="requestModels" class="outline">获取模型列表</button></div><datalist id="available"></datalist></label><select id="modelChoice" aria-label="可用模型" hidden></select><p>支持 OpenAI 兼容接口。只填主机时自动补 /v1。密钥' +
      (windows ? "由 Windows 当前用户加密保存" : "存入 macOS 钥匙串") +
      '，切换地址后需重新填写。</p><div id="apiStatus" role="status"></div></div><footer><button id="back">取消</button><button id="keep" class="primary">保存并绘图</button></footer>',
  )
  const base = $("#baseUrl"),
    key = $("#apiKey"),
    model = $("#modelId"),
    choice = $("#modelChoice"),
    status = $("#apiStatus"),
    clear = $("#clearKey")
  base.value = config.base || ""
  model.value = config.model || ""
  const params = () => ({ base: base.value, apiKey: key.value, clear: clear.checked, model: model.value })
  clear.onchange = () => {
    key.disabled = clear.checked
    if (clear.checked) key.value = ""
  }
  base.oninput = () => {
    choice.hidden = true
    $("#available").innerHTML = ""
    key.placeholder = config.base === base.value && config.hasKey === "yes" ? "留空使用已保存的密钥" : "本地服务可留空"
    status.textContent = /^http:\/\/(?!localhost\b|127\.0\.0\.1\b|\[::1\])/.test(base.value)
      ? "HTTP 将明文传送内容和密钥，请优先使用 HTTPS。"
      : ""
  }
  choice.onchange = () => (model.value = choice.value)
  $("#back").onclick = () => (back ? studio() : modal.close())
  if (!native) {
    $("#requestModels").disabled = $("#keep").disabled = true
    status.textContent = "请在枝图桌面客户端中配置和调用模型。"
    return
  }
  async function submit(save) {
    const fetch = $("#requestModels"),
      keep = $("#keep")
    base.disabled = key.disabled = clear.disabled = fetch.disabled = keep.disabled = true
    status.className = "muted"
    status.textContent = save ? "正在保存…" : "正在读取模型列表…"
    try {
      const result = await bridge(save ? "saveProvider" : "listModels", params())
      if (!modal.open || !status.isConnected) return
      if (save) {
        if (config.base && (config.base !== result.base || config.model !== result.model))
          conversation = {
            ...fresh(),
            mode: conversation.mode,
            draft: conversation.draft,
            kind: conversation.kind,
            progressive: conversation.progressive,
          }
        key.value = ""
        return studio()
      }
      const html = result.map((m) => "<option>" + esc(m) + "</option>").join("")
      choice.innerHTML = $("#available").innerHTML = html
      choice.hidden = false
      choice.value = result.includes(model.value) ? model.value : result[0]
      model.value = choice.value
      status.textContent = "已获取 " + result.length + " 个模型，请选择支持对话的模型"
    } catch (error) {
      showProblem(status, error)
    } finally {
      base.disabled = clear.disabled = fetch.disabled = keep.disabled = false
      key.disabled = clear.checked
    }
  }
  $("#requestModels").onclick = () => submit(false)
  $("#keep").onclick = () => submit(true)
  base.focus()
}
