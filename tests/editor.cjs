const { chromium, webkit } = require("playwright")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { pathToFileURL } = require("node:url")

async function verify() {
  const engine = process.env.WEBKIT_EXECUTABLE ? webkit : chromium
  const browser = await engine.launch({ headless: true, executablePath: process.env.WEBKIT_EXECUTABLE })
  const page = await browser.newPage({ viewport: { width: 1380, height: 850 }, acceptDownloads: true })
  page.setDefaultTimeout(4200)
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text())
  })
  const name = engine.name()
  const capture = (key) => page.screenshot({ path: "../artifacts/" + name + "-" + key + ".png" })
  const graph = () => page.evaluate(() => state.graph)
  const drag = async (a, b) => {
    await page.mouse.move(...a)
    await page.mouse.down()
    await page.mouse.move(...b, { steps: 8 })
    await page.mouse.up()
  }
  const button = (act) => page.locator('[data-act="' + act + '"]:visible').first()
  const click = (act) => button(act).click()
  const tool = (t) => page.locator('#tools [data-tool="' + t + '"]').click()
  const at = async (id) => {
    const b = await page.locator('#drawing [data-id="' + id + '"]').boundingBox()
    return [b.x + b.width / 2, b.y + b.height / 2]
  }
  const download = async (kind) => {
    await click("export")
    const task = page.waitForEvent("download")
    await click("save:" + kind)
    const file = await task
    assert.ok(file.suggestedFilename().endsWith("." + kind))
    return fs.readFileSync(await file.path())
  }
  try {
    await page.goto(pathToFileURL(path.resolve("../web/index.html")).href)
    await page.waitForFunction(() => state.ready)
    const initial = await graph()
    assert.equal(initial.nodes.length, 14)
    assert.equal(initial.edges.length, 6)
    await capture("desktop")
    for (const [width, height] of [
      [760, 510],
      [900, 670],
      [1100, 720],
      [1380, 850],
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(140)
      assert.ok(
        await page.evaluate(() =>
          Array.from(document.querySelectorAll("header button,#tools button,#right button,#left button"))
            .filter((b) => b.offsetWidth > 0)
            .every((b) => {
              const r = b.getBoundingClientRect()
              return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
            }),
        ),
        width + " has clipped button",
      )
      if (width === 760) await capture("small")
    }
    console.log(name, "4 window sizes OK")
    const ai = JSON.parse(await download("ai.json"))
    assert.ok(ai.instructions.includes(ai.revision))
    assert.deepEqual(ai.nodes, initial.nodes)
    await page.locator("#openfile").setInputFiles("../examples/AI回复.patch.json")
    await page.locator("#apply").waitFor({ state: "visible" })
    await page.locator("#preview").click()
    assert.ok(await page.locator("#json").isHidden())
    await capture("model-patch")
    await page.click("#apply")
    assert.equal((await graph()).nodes.find((n) => n.id === "human").text, "人工专员跟进")
    assert.equal((await graph()).nodes.find((n) => n.id === "answer").text, "检索知识库并回答")
    await click("undo")
    assert.deepEqual(await graph(), initial)
    console.log(name, "local model response file, zoom preview and undo OK")
    const patch = {
      format: "zhitu/patch-1",
      base: ai.revision,
      nodes: [{ id: "answer", text: "检索并回复" }],
      remove: ["tip"],
    }
    await click("import")
    const field = page.locator("#json")
    await field.fill('{"nodes":[')
    assert.ok(await page.locator("#apply").isDisabled())
    await field.fill(JSON.stringify({ ...patch, base: "outdated" }))
    assert.match(await page.innerText("#report"), /版本/)
    assert.ok(await page.locator("#apply").isDisabled())
    await field.fill("\x60\x60\x60json\n" + JSON.stringify(patch, null, 2) + "\n\x60\x60\x60")
    assert.match(await page.innerText("#report"), /知识库应答 → 检索并回复/)
    assert.match(await page.innerText("#report"), /优先转人工/)
    await capture("import")
    assert.deepEqual(await graph(), initial)
    await page.click("#apply")
    assert.equal((await graph()).nodes.find((n) => n.id === "answer").text, "检索并回复")
    assert.equal((await graph()).nodes.length, 13)
    await click("undo")
    assert.deepEqual(await graph(), initial)
    console.log(name, "AI JSON export, malformed input, stale guard, preview, apply and undo OK")
    await page.mouse.dblclick(...(await at("question")))
    await page.locator("#editor").waitFor({ state: "visible" })
    assert.equal(await page.locator("#editor").inputValue(), "用户提问")
    await page.locator("#editor").fill("用户咨询")
    await page.keyboard.press("Enter")
    assert.equal((await graph()).nodes.length, 14)
    assert.equal((await graph()).nodes.find((n) => n.id === "question").text, "用户咨询")
    await capture("inspector")
    await click("prop:fill:#ddf8ed")
    assert.equal((await graph()).nodes.find((n) => n.id === "question").fill, "#ddf8ed")
    const selection = JSON.parse(await download("ai.json"))
    assert.equal(selection.scope, "selection")
    assert.equal(selection.nodes.length, 1)
    await page.keyboard.press("Escape")
    assert.deepEqual(JSON.parse(await download("json")), await graph())
    assert.match((await download("svg")).toString(), /用户咨询/)
    assert.match((await download("mmd")).toString(), /-->/)
    const png = await download("png")
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a")
    console.log(name, "node edit, style, selection, PNG, SVG, Mermaid and JSON OK")
    await page.click("#create")
    assert.equal((await graph()).nodes.length, 0)
    await capture("empty")
    await tool("rect")
    await drag([235, 300], [385, 394])
    await tool("ellipse")
    await drag([630, 300], [782, 394])
    const [a, b] = (await graph()).nodes
    assert.equal(a.type, "rect")
    assert.equal(b.type, "ellipse")
    await tool("arrow")
    await drag(await at(a.id), await at(b.id))
    let edge = (await graph()).edges[0]
    assert.deepEqual([edge.from, edge.to], [a.id, b.id])
    await page.mouse.dblclick(...(await at(edge.id)))
    await page.locator("#editor").fill("通过")
    await page.keyboard.press("Enter")
    assert.equal((await graph()).edges[0].label, "通过")
    const first = await at(a.id)
    await drag(first, [first[0] + 50, first[1] + 90])
    assert.equal((await graph()).nodes[0].x - a.x, 50)
    const handle = await page.locator("[data-handle=se]").boundingBox()
    await drag([handle.x + 4, handle.y + 4], [handle.x + 55, handle.y + 31])
    assert.ok((await graph()).nodes[0].w > a.w + 30)
    assert.equal((await graph()).edges[0].from, a.id)
    await page.keyboard.press("Backspace")
    assert.equal((await graph()).edges.length, 0)
    await page.keyboard.press("Meta+z")
    assert.equal((await graph()).edges.length, 1)
    await page.keyboard.press("Meta+Shift+z")
    assert.equal((await graph()).edges.length, 0)
    await page.keyboard.press("Meta+z")
    await tool("pen")
    await drag([260, 530], [440, 610])
    assert.equal((await graph()).nodes.at(-1).type, "pen")
    await tool("note")
    await page.mouse.click(650, 580)
    await page.locator("#editor").fill("一个便签")
    await page.keyboard.press("Enter")
    await page.keyboard.press("Escape")
    await page.mouse.dblclick(430, 230)
    await page.locator("#editor").fill("我的流程")
    await page.keyboard.press("Enter")
    await page.keyboard.press("Escape")
    assert.equal((await graph()).nodes.at(-1).text, "我的流程")
    console.log(name, "draw, bind, edit edge, move, resize, cascade, hotkeys, note and pen OK")
    await page.locator("#openfile").setInputFiles("../artifacts/clipboard.png")
    await page.waitForFunction(() => state.graph.nodes.some((n) => n.type === "image"))
    const image = JSON.parse(await download("ai.json"))
    assert.ok(image.nodes[0].asset && !image.nodes[0].src)
    assert.ok(JSON.parse(await download("json")).nodes[0].src.startsWith("data:image/png;"))
    await page.keyboard.press("Escape")
    const final = await graph()
    await page.reload()
    await page.waitForFunction(() => state.ready)
    assert.deepEqual(await graph(), final)
    await page.click("#title")
    await page.getByText("智能客服分流方案", { exact: true }).last().click()
    assert.equal((await graph()).title, "智能客服分流方案")
    assert.deepEqual(errors, [])
    console.log(name, "image import, privacy, autosave, reload and document switching OK")
  } catch (e) {
    console.error("Page errors", errors, "status:", await page.locator("#toast").textContent())
    await capture("failure")
    throw e
  } finally {
    await browser.close()
  }
}
verify().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
