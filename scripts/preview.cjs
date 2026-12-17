const { chromium } = require("playwright")
const { pathToFileURL } = require("node:url")
const path = require("node:path")
async function preview() {
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1380, height: 850 } })
  page.on("pageerror", (e) => console.error("error", e))
  page.on("console", (m) => console.log(m.text()))
  await page.goto(pathToFileURL(path.resolve("web/index.html")).href)
  await page.waitForTimeout(350)
  console.log(
    await page.evaluate(() => [state.ready, document.querySelector("#toast").textContent, state.graph.nodes.length]),
  )
  await page.screenshot({ path: "artifacts/desktop.png" })
  await page.addStyleTag({
    content:
      "#tools{left:18px;transform:none;flex-direction:column;top:50%;transform:translateY(-50%)} #tools .sep{width:22px;height:1px;margin:3px 0}",
  })
  await page.screenshot({ path: "artifacts/vertical.png" })
  await browser.close()
}
preview().catch((e) => {
  console.error(e)
  process.exit(1)
})
