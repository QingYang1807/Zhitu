"use strict"

const { app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, safeStorage, shell } = require("electron")
const fs = require("node:fs")
const path = require("node:path")
const os = require("node:os")
const { pathToFileURL } = require("node:url")
const { provider } = require("./provider.cjs")

const testing = process.argv.includes("--self-test")
const home = testing
  ? fs.mkdtempSync(path.join(os.tmpdir(), "zhitu-test-"))
  : path.join(app.getPath("appData"), "Zhitu")
const boards = path.join(home, "Boards")
const tools = {
  website: "https://qingyang.ai/",
  releases: "https://github.com/QingYang1807/Zhitu/releases/latest",
  repository: "https://github.com/QingYang1807/Zhitu",
}
const web = path.join(app.isPackaged ? process.resourcesPath : path.dirname(__dirname), "web", "index.html")
let win
fs.mkdirSync(home, { recursive: true })
app.setPath("userData", home)
app.setAppUserModelId("ai.qingyang.zhitu")

function board(key) {
  if (typeof key !== "string" || !/^doc[a-z0-9]{1,32}$/.test(key)) throw Error("画布编号无效")
  return path.join(boards, key + ".json")
}

function listBoards() {
  return fs
    .readdirSync(boards)
    .filter((name) => /^doc[a-z0-9]{1,32}\.json$/.test(name))
    .map((name) => {
      const key = name.slice(0, -5)
      const file = board(key)
      const time = fs.statSync(file).mtimeMs
      try {
        return { key, time, title: JSON.parse(fs.readFileSync(file, "utf8")).title }
      } catch {
        return { key, time, title: "无法读取的画布" }
      }
    })
    .sort((a, b) => b.time - a.time)
}

async function openBoard(imageOnly) {
  const images = ["png", "jpeg", "jpg"]
  const result = await dialog.showOpenDialog(win, {
    properties: ["openFile"],
    filters: [
      {
        name: imageOnly ? "图片" : "图数据或图片",
        extensions: imageOnly ? images : ["drawio", "xml", "zhitu", "json", ...images],
      },
    ],
  })
  if (result.canceled) return false
  const file = result.filePaths[0]
  const ext = path.extname(file).slice(1).toLowerCase()
  const data = fs.readFileSync(file)
  if (images.includes(ext))
    return {
      image: true,
      value: "data:image/" + (ext === "png" ? "png" : "jpeg") + ";base64," + data.toString("base64"),
    }
  return { image: false, value: data.toString("utf8") }
}

function png(value) {
  if (typeof value !== "string" || !value.startsWith("data:image/png;base64,")) throw Error("图片格式无效")
  return Buffer.from(value.slice(22), "base64")
}

function registerBridge() {
  const model = provider(home, safeStorage)
  ipcMain.handle("zhitu", async (event, request) => {
    if (
      event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(web).href
    )
      throw Error("无效窗口")
    if (testing) console.log("Testing", request.action)
    switch (request.action) {
      case "list":
        return listBoards()
      case "read":
        return fs.readFileSync(board(request.key), "utf8")
      case "write": {
        const file = board(request.key)
        fs.writeFileSync(file + ".tmp", request.text, "utf8")
        fs.renameSync(file + ".tmp", file)
        return true
      }
      case "open":
        return openBoard(request.imageOnly)
      case "trash":
        await shell.trashItem(board(request.key))
        return true
      case "reveal":
        shell.showItemInFolder(board(request.key))
        return true
      case "export": {
        const file = request.filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
        const result = await dialog.showSaveDialog(win, {
          defaultPath: file,
          filters: [{ name: request.kind, extensions: [path.extname(file).slice(1)] }],
        })
        if (result.canceled) return false
        fs.writeFileSync(result.filePath, request.kind === "png" ? png(request.value) : request.value)
        return true
      }
      case "copy": {
        if (request.kind === "png") {
          const blob = new Blob([png(request.value)], { type: "image/png" })
          await clipboard.write([new ClipboardItem({ "image/png": blob })])
        } else await clipboard.writeText(request.value)
        return true
      }
      case "paste": {
        const items = await clipboard.read()
        const text = items.find((item) => item.types.includes("text/plain"))
        if (text) return { image: false, value: await (await text.getType("text/plain")).text() }
        const image = items.find((item) => item.types.includes("image/png"))
        if (!image) throw Error("剪贴板里没有文字或图片")
        const blob = await image.getType("image/png")
        return {
          image: true,
          value: "data:image/png;base64," + Buffer.from(await blob.arrayBuffer()).toString("base64"),
        }
      }
      case "external":
        if (!Object.hasOwn(tools, request.key)) throw Error("未知链接")
        await shell.openExternal(tools[request.key])
        return true
      case "modelSettings":
      case "saveProvider":
      case "listModels":
      case "generate":
      case "stopModel":
        return model(request)
      default:
        throw Error("不支持的操作")
    }
  })
}

async function run() {
  fs.mkdirSync(boards, { recursive: true })
  win = new BrowserWindow({
    title: "枝图 Zhitu",
    width: 1360,
    height: 880,
    minWidth: 790,
    minHeight: 570,
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#fcfcfe",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.removeMenu()
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  win.webContents.on("will-navigate", (e) => e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  registerBridge()
  if (!testing) win.once("ready-to-show", () => win.show())
  await win.loadFile(web)
  if (testing) await selfTest()
}

async function selfTest() {
  const result = await win.webContents.executeJavaScript("(" + verifyEditor.toString() + ")()")
  if (result.templates !== 44 || result.version !== app.getVersion()) throw Error(JSON.stringify(result))
  if (process.platform === "win32") {
    const conf = JSON.parse(fs.readFileSync(path.join(home, "model.json"), "utf8"))
    if (!conf.secret || JSON.stringify(conf).includes("synthetic-zhitu-key")) throw Error("Model key storage")
    const decrypted = await safeStorage.decryptStringAsync(Buffer.from(conf.secret, "base64"))
    if (decrypted.result !== "synthetic-zhitu-key") throw Error("Model key decryption")
  }
  console.log(JSON.stringify(result))
  app.exit(0)
}

async function verifyEditor() {
  for (let i = 0; i < 100 && !state.ready; i++) await new Promise((done) => setTimeout(done, 50))
  if (!state.ready || !state.graph.nodes.length)
    throw Error("Editor startup " + document.querySelector("#toast").textContent)
  await action("about")
  const version = document.querySelector("#appVersion").textContent
  if (!document.querySelector("#modal").textContent.includes("林清扬")) throw Error("Publisher")
  await action("close")
  const types = Object.keys(Plans.names)
  for (const type of types) {
    const g = Plans.build(Plans.sample(type))
    const copy = Drawio.decode(Drawio.pages(Drawio.encode(g))[0]).graph
    if (copy.nodes.length !== g.nodes.length || !Draw.svg(copy).includes("<svg")) throw Error(type)
  }
  const g = Plans.build(Plans.sample("pie"))
  await activate(g)
  const loaded = JSON.parse(await bridge("read", { key: state.key }))
  if (loaded.nodes[0].chart.kind !== "pie") throw Error("Storage")
  if (navigator.userAgent.includes("Windows")) {
    await action("ai")
    if (!JSON.parse((await bridge("paste")).value).revision) throw Error("AI clipboard")
    await action("png")
    if (!(await bridge("paste")).image) throw Error("Image clipboard")
    const config = await bridge("saveProvider", {
      base: "http://127.0.0.1:11434",
      model: "local",
      apiKey: "synthetic-zhitu-key",
    })
    if (config.hasKey !== "yes" || config.base !== "http://127.0.0.1:11434/v1") throw Error("Model configuration")
  }
  return { version, templates: types.length, boards: (await bridge("list")).length }
}

if (!testing && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on("second-instance", () => {
    if (win?.isMinimized()) win.restore()
    win?.show()
    win?.focus()
  })
  app.on("window-all-closed", () => app.quit())
  if (testing) setTimeout(() => app.exit(2), 60000).unref()
  app
    .whenReady()
    .then(run)
    .catch((error) => {
      if (testing) console.error(error)
      else dialog.showErrorBox("枝图启动失败", error.message)
      app.exit(1)
    })
}
