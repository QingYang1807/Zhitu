const { test } = require("node:test")
const check = require("node:assert/strict")
const D = require("../web/model.js")
const g = D.validate({
  title: "需求池",
  nodes: [
    { id: "a", type: "round", text: "需求", x: 0, y: 0, w: 140, h: 70 },
    { id: "b", type: "rect", text: "评审", x: 220, y: 0, w: 140, h: 70 },
    { id: "c", type: "rect", text: "发布", x: 440, y: 0, w: 140, h: 70 },
  ],
  edges: [
    { id: "ab", from: "a", to: "b" },
    { id: "bc", from: "b", to: "c" },
  ],
})
const patch = { format: D.patch, base: D.revision(g) }
test("JSON, fenced JSON and incremental updates preserve stable IDs", () => {
  const data = D.exchange(g, new Set())
  check.deepEqual(D.prepare(data, g, "new"), g)
  const raw = D.parse(
    "AI 结果\n\x60\x60\x60json\n" +
      JSON.stringify({ ...patch, nodes: [{ id: "a", text: "接收反馈" }] }) +
      "\n\x60\x60\x60",
  )
  const next = D.prepare(raw, g, "merge")
  check.deepEqual(D.diff(g, next), { changed: ["a"], added: [], removed: [] })
  check.equal(next.nodes[0].text, "接收反馈")
  check.equal(g.nodes[0].text, "需求")
  check.throws(() => D.prepare(raw, next, "merge"), /版本/)
})
test("selection captures connected edges and endpoints, never removes adjacent content on merge", () => {
  const edge = D.exchange(g, new Set(["ab"]))
  check.deepEqual(
    edge.nodes.map((n) => n.id),
    ["a", "b"],
  )
  check.equal(edge.scope, "selection")
  check.deepEqual(edge, D.exchange(g, new Set(["a", "b"])))
  edge.nodes[1].x = 275
  const next = D.prepare(edge, g, "merge")
  check.deepEqual(next.nodes[2], g.nodes[2])
  check.deepEqual(next.edges, g.edges)
  check.equal(next.nodes[1].x, 275)
})
test("only versioned patches can request removals", () => {
  check.throws(
    () => D.prepare({ format: D.format, scope: "selection", nodes: [], edges: [], remove: ["a"] }, g, "merge"),
    /remove/,
  )
  check.throws(() => D.prepare({ format: D.patch, remove: ["a"] }, g, "merge"), /base/)
  const next = D.prepare({ ...patch, remove: ["b"] }, g, "merge")
  check.deepEqual(D.diff(g, next).removed, ["b", "ab", "bc"])
})
test("creates and reconnects nodes in one patch", () => {
  const next = D.prepare(
    {
      ...patch,
      remove: ["c"],
      nodes: [{ id: "d", type: "diamond", x: 460, y: 10, w: 100, h: 100 }],
      edges: [{ id: "bc", to: "d" }],
    },
    g,
    "merge",
  )
  check.deepEqual(D.diff(g, next), { added: ["d"], removed: ["c"], changed: ["bc"] })
})
test("reject malformed or broken content without changes", () => {
  for (const data of [
    { nodes: [{ id: "a", x: NaN }] },
    { nodes: [{ id: "a", fill: "url(external)" }] },
    { nodes: [{ id: "a", type: "unknown" }] },
    { nodes: [{ id: "a" }, { id: "a" }] },
    { edges: [{ id: "ab", from: "bad" }] },
    { nodes: [{ id: "ab" }] },
    { remove: ["bad"] },
    { nodes: [{ id: "b" }], remove: ["b"] },
  ])
    check.throws(() => D.prepare({ ...patch, ...data }, g, "merge"))
  check.equal(D.revision(g), patch.base)
})
test("image references survive a local round trip but bytes do not leave through AI copy", () => {
  const src = "data:image/png;base64,dGVzdA=="
  const original = D.validate({ ...g, nodes: [...g.nodes, { type: "image", id: "z", x: 10, y: 0, w: 50, h: 80, src }] })
  const ai = D.exchange(original, new Set())
  check.ok(!JSON.stringify(ai).includes(src))
  check.deepEqual(D.prepare(ai, original, "new"), original)
  check.throws(() => D.prepare(ai, g, "new"), /缺少图片/)
})
test("Mermaid contains the process links", () => {
  check.match(D.mermaid(g), /n0 --> n1/)
  check.match(D.mermaid(g), /评审/)
})
