const fs = require("node:fs")
const path = require("node:path")

function endpoint(text) {
  const url = new URL(text)
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw Error("请填写不含账号、密钥或查询参数的 HTTP 或 HTTPS Base URL")
  url.pathname = url.pathname.replace(/\/+$/, "") || "/v1"
  return url.href
}

function provider(directory, storage) {
  const file = path.join(directory, "model.json")
  const preferences = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {})
  const summary = (config) => ({ base: config.base, model: config.model, hasKey: config.secret ? "yes" : "no" })
  let active
  return async (request) => {
    if (request.action === "stopModel") {
      active?.abort()
      return true
    }
    const config = preferences()
    if (request.action === "modelSettings") return summary(config)
    const generating = request.action === "generate"
    const base = endpoint(generating ? config.base : request.base)
    const typed = generating ? "" : request.apiKey?.trim()
    const previous = config.base === base && !request.clear ? config.secret : undefined
    if (request.action === "saveProvider") {
      const model = request.model?.trim()
      if (!model) throw Error("请选择或输入对话模型 ID")
      if (typed && !(await storage.isAsyncEncryptionAvailable()))
        throw Error("Windows 用户密钥加密暂不可用，未保存 API Key")
      const secret = request.clear
        ? undefined
        : typed
          ? (await storage.encryptStringAsync(typed)).toString("base64")
          : previous
      const data = { base, model, secret }
      fs.writeFileSync(file + ".tmp", JSON.stringify(data))
      fs.renameSync(file + ".tmp", file)
      return summary(data)
    }
    const key = typed || (previous && (await storage.decryptStringAsync(Buffer.from(previous, "base64"))).result)
    const headers = key ? { Authorization: "Bearer " + key } : {}
    if (generating) headers["Content-Type"] = "application/json"
    active?.abort()
    const controller = new AbortController()
    active = controller
    const timeout = AbortSignal.timeout(generating ? 180000 : 30000)
    try {
      const response = await fetch(base + (generating ? "/chat/completions" : "/models"), {
        method: generating ? "POST" : "GET",
        headers,
        redirect: "error",
        body: generating
          ? JSON.stringify({ model: config.model, messages: request.messages, stream: false })
          : undefined,
        signal: AbortSignal.any([controller.signal, timeout]),
      })
      if (!response.ok) throw Error("模型接口 HTTP " + response.status + "，请核对地址、API Key 和模型权限")
      const json = await response.json()
      if (!generating) {
        const ids = Array.isArray(json.data)
          ? json.data.map((item) => item?.id).filter((id) => typeof id === "string" && id)
          : []
        if (!ids.length) throw Error("未获取到模型列表，可以手动输入模型 ID")
        return [...new Set(ids)].sort()
      }
      const content = json.choices?.[0]?.message?.content
      if (typeof content !== "string" || !content.trim()) throw Error("未收到回答，请确认模型支持 Chat Completions")
      return content
    } catch (error) {
      if (controller.signal.aborted) throw Error("已停止")
      if (timeout.aborted) throw Error("模型请求超时")
      if (error instanceof TypeError) throw Error("无法连接模型，请检查服务地址和网络")
      if (error instanceof SyntaxError) throw Error("模型服务没有返回有效的 JSON")
      throw error
    } finally {
      if (active === controller) active = undefined
    }
  }
}

module.exports = { provider }
