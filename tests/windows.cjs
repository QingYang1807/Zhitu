const assert = require("node:assert/strict")
const fs = require("node:fs")
const http = require("node:http")
const os = require("node:os")
const path = require("node:path")
const { once } = require("node:events")
const { test } = require("node:test")
const { provider } = require("../windows/provider.cjs")

test("Windows model list, saved endpoint, chat, cancellation and redirection", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zhitu-model-"))
  const server = http.createServer(async (req, res) => {
    if (req.url === "/v1/models" && req.headers.authorization === "Bearer test-only") {
      return res.end(JSON.stringify({ data: [{ id: "z" }, { id: "a" }, { id: "a" }] }))
    }
    if (req.url === "/custom/chat/completions" && req.method === "POST") {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const input = JSON.parse(Buffer.concat(chunks))
      return res.end(
        JSON.stringify({ choices: [{ message: { content: input.model + " " + input.messages[0].content } }] }),
      )
    }
    if (req.url === "/wait/models") return
    if (req.url === "/redirect/models") return res.writeHead(302, { Location: "/v1/models" }).end()
    res.writeHead(401).end()
  })
  t.after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  const base = "http://127.0.0.1:" + server.address().port
  const send = provider(dir)
  const models = { action: "listModels", base, apiKey: "test-only" }
  assert.deepEqual(await send(models), ["a", "z"])
  await assert.rejects(send({ ...models, apiKey: "" }), /401/)
  await assert.rejects(send({ ...models, base: base + "/redirect" }), /无法连接/)
  await assert.rejects(send({ ...models, base: base + "?token=secret" }), /查询参数/)
  await send({ action: "saveProvider", base: base + "/custom/", model: "a" })
  assert.deepEqual(await provider(dir)({ action: "modelSettings" }), {
    base: base + "/custom",
    model: "a",
    hasKey: "no",
  })
  assert.equal(await send({ action: "generate", messages: [{ role: "user", content: "画图" }] }), "a 画图")
  const received = once(server, "request")
  const wait = send({ ...models, base: base + "/wait" })
  await received
  await send({ action: "stopModel" })
  await assert.rejects(wait, /已停止/)
})
