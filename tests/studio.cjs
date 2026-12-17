const { chromium, webkit } = require("playwright")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { pathToFileURL } = require("node:url")
const zlib = require("node:zlib")

async function verify() {
  const engine = process.env.WEBKIT_EXECUTABLE ? webkit : chromium
  const browser = await engine.launch({ headless: true, executablePath: process.env.WEBKIT_EXECUTABLE })
  const page = await browser.newPage({ viewport: { width: 1320, height: 830 }, acceptDownloads: true })
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text())
  })
  page.setDefaultTimeout(4000)
  const capture = (name) => page.screenshot({ path: "../artifacts/" + engine.name() + "-" + name + ".png" })
  const act = (a) =>
    page
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .click()
  const graph = () => page.evaluate(() => state.graph)
  try {
    await page.goto(pathToFileURL(path.resolve("../web/index.html")).href)
    await page.waitForFunction(() => state.ready)
    await page.click("#brand")
    await act("about")
    assert.equal(await page.textContent("#appVersion"), require("../windows/package.json").version)
    assert.match(await page.textContent("#modal"), /林清扬 · Lin Qingyang/)
    assert.equal(await page.evaluate(() => publisher.website), "https://qingyang.ai/")
    assert.equal(await page.evaluate(() => publisher.releases), "https://github.com/QingYang1807/Zhitu/releases/latest")
    for (const target of ["website", "releases", "repository"]) {
      assert.ok(await page.locator('[data-act="external:' + target + '"]').isVisible())
    }
    await capture("about")
    await act("close")
    await act("gallery")
    await capture("catalog")
    const kinds = await page.locator(".catalogList button").evaluateAll((bs) => bs.map((b) => b.dataset.kind))
    assert.equal(kinds.length, 44)
    for (const k of kinds) {
      await page.click('[data-kind="' + k + '"]')
      assert.equal(await page.isDisabled("#addChart"), false, k + " " + (await page.textContent("#sheetStatus")))
      assert.ok(await page.locator("#chartPreview svg").count())
      if (k === "box") await capture("box")
    }
    console.log(engine.name(), kinds.length, "templates rendered in UI")
    assert.deepEqual(await page.evaluate(() => Charts.stats([1, 2, 3, 4, 5, 6, 100])), {
      box: [1, 2.5, 4, 5.5, 6],
      outliers: [100],
    })
    const check = await page.evaluate(() => {
      const samples = Object.keys(Plans.names)
      return samples.map((k) => {
        const g = Plans.build(Plans.sample(k))
        const count = Plans.steps(g)
        for (let i = 1; i <= count; i++) Diagram.validate(Plans.step(g, i))
        const copy = Drawio.decode(Drawio.pages(Drawio.encode(g))[0]).graph
        if (g.nodes[0].chart && JSON.stringify(g.nodes[0].chart) !== JSON.stringify(copy.nodes[0].chart)) throw Error(k)
        return k
      })
    })
    assert.deepEqual(check, kinds)
    const invalid = await page.evaluate(() => {
      const chart = Plans.sample("pie")
      chart.series[0].values[0] = 0
      const partial = Plans.step(Plans.build(chart), 1)
      if (partial.nodes[0].chart.labels.length !== 2) throw Error("zero prefix")
      const group = [
        { id: "a", type: "rect", x: 30, y: 30, w: 20, h: 20 },
        { id: "b", type: "rect", x: 90, y: 90, w: 30, h: 30 },
      ]
      for (let i = 0; i < 6; i++) {
        const pair = Diagram.copy(group)
        Arrange.apply(Arrange.groups(pair), i)
        const value = (n) => (i < 3 ? n.x + (n.w * (i % 3)) / 2 : n.y + (n.h * (i % 3)) / 2)
        if (value(pair[0]) !== value(pair[1])) throw Error("alignment " + i)
      }
      return [
        () => Drawio.pages("<mxfile><diagram>bad</diagram></mxfile>")[0].read(),
        () => Drawio.pages("<broken/>"),
        () => Charts.read("box", "分布", "组别,值\n甲,1,2,x"),
        () => Charts.read("sankey", "循环", "流向,数量\n甲→乙,9\n乙→甲,8"),
        () => Plans.build({ kind: "flow", nodes: [{ id: "a", text: "单点" }], edges: [{ from: "a", to: "b" }] }),
        () => readReply("不是 JSON", { mode: "direct" }, true),
      ].map((f) => {
        try {
          f()
          return false
        } catch {
          return true
        }
      })
    })
    assert.ok(invalid.every(Boolean))
    await page.click('[data-kind="pie"]')
    await page.fill("#sheet", "类别,人数\n一,30\n二,xx")
    assert.ok(await page.isDisabled("#addChart"))
    await page.fill("#sheet", "类别,人数\n一,30\n二,70")
    await page.fill("#chartTitle", "参与情况")
    await page.click("#addChart")
    assert.deepEqual((await graph()).nodes[0].chart.series[0].values, [30, 70])
    await page.dblclick('#drawing [data-id="chart"]')
    await page.fill("#sheet", "行业\t人数\n教育\t20\n科技\t80")
    await page.click("#addChart")
    assert.deepEqual((await graph()).nodes[0].chart.labels, ["教育", "科技"])
    await act("undo")
    assert.deepEqual((await graph()).nodes[0].chart.labels, ["一", "二"])
    await act("redo")
    await page.keyboard.press("Escape")
    await capture("pie")
    const png = await page.evaluate(() => Draw.png(state.graph))
    assert.ok(png.length > 12000, "blank chart bitmap")
    fs.writeFileSync("../artifacts/" + engine.name() + "-chart.png", Buffer.from(png.split(",")[1], "base64"))
    fs.writeFileSync("../artifacts/pie.drawio", await page.evaluate(() => Drawio.encode(state.graph)))
    await act("gallery")
    await page.click('[data-kind="flow"]')
    await page.click("#addChart")
    const flow = await graph()
    const download = page.waitForEvent("download")
    await act("export")
    await act("save:drawio")
    const file = await download
    assert.ok(file.suggestedFilename().endsWith(".drawio"))
    const xml = fs.readFileSync(await file.path(), "utf8")
    fs.writeFileSync("../artifacts/roundtrip.drawio", xml)
    const base = zlib
      .deflateRawSync(encodeURIComponent(xml.match(/<mxGraphModel.*<\/mxGraphModel>/s)[0]))
      .toString("base64")
    const multi =
      '<mxfile><diagram name="原始"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" style="group;" vertex="1" parent="1"><mxGeometry x="40" y="60" width="300" height="300"/></mxCell><object id="3" label="&lt;b&gt;测试&lt;/b&gt;"><mxCell parent="2" vertex="1" style="html=1;ellipse;"><mxGeometry x="35" y="12" width="50" height="50"/></mxCell></object></root></mxGraphModel></diagram><diagram name="压缩图">' +
      base +
      "</diagram></mxfile>"
    await page.setInputFiles("#openfile", {
      name: "多页.drawio",
      mimeType: "application/xml",
      buffer: Buffer.from(multi),
    })
    await page.waitForSelector("#drawPage")
    assert.ok((await page.textContent("#drawPreview")).includes("测试"))
    assert.ok((await page.innerHTML("#drawPreview")).includes("translate(75 72)"))
    await page.selectOption("#drawPage", "1")
    await capture("drawio")
    await page.click("#apply")
    assert.deepEqual(
      (await graph()).nodes.map((n) => n.text),
      flow.nodes.map((n) => n.text),
    )
    assert.deepEqual(
      (await graph()).edges.map((e) => e.label),
      flow.edges.map((e) => e.label),
    )
    console.log("Chart data, quartiles, edit, undo, PNG, 44 step sequences, XML, nested groups and compressed pages OK")
    for (const kind of ["roundtrip", "pie"]) {
      const sample = "../artifacts/drawio-" + kind + ".xml"
      if (fs.existsSync(sample)) {
        await page.setInputFiles("#openfile", sample)
        await page.click("#apply")
        const actual = await graph()
        assert.equal(actual.nodes.length, kind === "pie" ? 1 : flow.nodes.length)
        if (kind === "pie") assert.deepEqual(actual.nodes[0].chart.labels, ["教育", "科技"])
        console.log("draw.io desktop", kind, "verified")
      }
    }
    await page.evaluate(() =>
      activate({
        format: "zhitu/1",
        title: "排列测试",
        nodes: [
          { x: 30, y: 10, w: 85, h: 50, group: "pair" },
          { x: 135, y: 10, w: 55, h: 80, group: "pair" },
          { x: 258, y: 110, w: 80, h: 60 },
          { x: 520, y: 300, w: 65, h: 55 },
        ].map((a, i) => ({ ...a, id: "node" + i, type: "round", text: "节点" + i })),
        edges: [{ id: "e", from: "node0", to: "node3" }],
      }),
    )
    await page.keyboard.press("Meta+a")
    await act("align:3")
    assert.ok((await graph()).nodes.every((n) => n.y === 10))
    await act("align:6")
    assert.equal((await graph()).nodes[2].x, 315)
    await capture("align")
    await act("undo")
    await act("undo")
    await page.keyboard.press("Escape")
    const before = await graph()
    assert.equal(before.nodes[1].x - before.nodes[0].x, 105)
    const pt = await page.evaluate(() =>
      [screen([298, 140]), screen([298, 332])].map((p) => [p[0], p[1] + canvas.getBoundingClientRect().top]),
    )
    await page.mouse.move(...pt[0])
    await page.mouse.down()
    await page.mouse.move(...pt[1], { steps: 4 })
    assert.ok(await page.locator('#overlay line[stroke="#dd4798"]').count())
    await page.mouse.up()
    assert.ok([300, 297.5, 295].includes((await graph()).nodes[2].y))
    console.log("Align, distribution, groups, undo, pointer guides OK")
    await act("studio")
    await page.click('[data-mode="ask"]')
    await page.fill("#prompt", "先聊一聊如何做项目分工")
    await capture("chat")
    await page.click("#modelConfig")
    await capture("config")
    await page.click("#back")
    assert.equal(await page.inputValue("#prompt"), "先聊一聊如何做项目分工")
    for (const [width, height] of [
      [1024, 680],
      [760, 510],
    ]) {
      await page.setViewportSize({ width, height })
      await capture("chat" + width)
      assert.ok(
        await page.evaluate(
          () => modal.scrollWidth <= modal.clientWidth + 1 && modal.scrollHeight <= modal.clientHeight + 1,
        ),
      )
      await act("close")
      await act("gallery")
      await page.click('[data-kind="box"]')
      await capture("box" + width)
      await act("close")
      await act("studio")
    }
    assert.deepEqual(errors, [])
    console.log("Layout checks, Q&A, settings navigation and drafts OK")
  } catch (error) {
    console.log(errors, await page.textContent("#toast"))
    await capture("studio-failure")
    throw error
  } finally {
    await browser.close()
  }
}
verify().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
