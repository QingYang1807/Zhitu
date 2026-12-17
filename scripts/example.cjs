const fs = require("node:fs")
const diagram = require("../web/model.js")
const graph = require("../web/example.js")(diagram)
const data = diagram.exchange(graph, new Set())
const goal =
  "把知识库应答改为「检索知识库并回答」，把转人工客服改为「人工专员跟进」。其余内容和样式保持原样。只输出符合数据中 instructions 的增量 JSON。"
const write = (name, content) => fs.writeFileSync(name, JSON.stringify(content, null, 2) + "\n")
fs.mkdirSync("examples", { recursive: true })
write("examples/客服分流.ai.json", data)
write("examples/客服分流.json", graph)
if (process.argv[2] === "request")
  write("artifacts/request.json", {
    model: "qwen3.5:4b",
    stream: false,
    think: false,
    keep_alive: 0,
    format: "json",
    options: { temperature: 0, num_ctx: 8192, num_predict: 600 },
    messages: [{ role: "user", content: JSON.stringify(data, null, 2) + "\n\n" + goal }],
  })
if (process.argv[2] === "check") {
  const result = JSON.parse(fs.readFileSync("artifacts/reply.json"))
  const raw = diagram.parse(result.message.content)
  console.log(result.model, result.prompt_eval_count, result.eval_count, raw)
  const g = diagram.prepare(raw, graph, "merge")
  const expected = diagram.copy(graph)
  diagram.find(expected, "answer").text = "检索知识库并回答"
  diagram.find(expected, "human").text = "人工专员跟进"
  require("node:assert/strict").deepEqual(g, expected)
  write("examples/AI回复.patch.json", raw)
  console.log("OK: 2 node texts changed. All other properties identical.")
}
