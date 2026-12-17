import AppKit
import WebKit
import UniformTypeIdentifiers

enum LocalError: LocalizedError {
    case invalid(String)
    var errorDescription: String? {
        switch self {
        case .invalid(let message): return message
        }
    }
}

@main
@MainActor
final class BranchApp: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    private var window: NSWindow!
    private var web: WKWebView!
    private let testing = CommandLine.arguments.contains("--self-test")
    private lazy var provider = Provider(testing: testing)
    private lazy var storage: URL = {
        let files = FileManager.default
        if testing { return files.temporaryDirectory.appendingPathComponent("zhitu-test-\(UUID().uuidString)") }
        return files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Zhitu/Boards")
    }()
    private lazy var pasteboard = testing ? NSPasteboard.withUniqueName() : NSPasteboard.general

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "local")
        config.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.allowsMagnification = false
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 840),
                          styleMask: [.titled, .closable, .resizable, .miniaturizable],
                          backing: .buffered, defer: false)
        window.title = "枝图"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.appearance = NSAppearance(named: .aqua)
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.contentMinSize = NSSize(width: 760, height: 510)
        if let screen = NSScreen.main?.visibleFrame {
            window.setContentSize(NSSize(width: min(screen.width - 38, 1360), height: min(screen.height - 60, 840)))
        }
        window.center()
        if !testing { window.setFrameAutosaveName("ZhituWindow") }
        buildMenu()
        guard let resources = Bundle.main.resourceURL?.appendingPathComponent("web") else {
            fatalError("Missing resources")
        }
        web.loadFileURL(resources.appendingPathComponent("index.html"), allowingReadAccessTo: resources)
        if !testing {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        } else {
            DispatchQueue.main.asyncAfter(deadline: .now() + (CommandLine.arguments.contains("--local-model") ? 560 : 45)) { self.testExit(1, "WebKit timed out") }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    private func buildMenu() {
        let bar = NSMenu()
        func submenu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            let menu = NSMenu(title: title)
            bar.addItem(item)
            item.submenu = menu
            return menu
        }
        func add(_ menu: NSMenu, _ title: String, _ key: String, _ command: String, _ shift: Bool = false) {
            let item = menu.addItem(withTitle: title, action: #selector(dispatch(_:)), keyEquivalent: key)
            item.target = self
            item.representedObject = command
            item.keyEquivalentModifierMask = shift ? [.command, .shift] : [.command]
        }
        let app = submenu("枝图")
        add(app, "关于枝图与更新…", "", "about")
        let license = app.addItem(withTitle: "软件许可与商业授权…", action: #selector(showLicense), keyEquivalent: "")
        license.target = self
        app.addItem(.separator())
        app.addItem(withTitle: "隐藏枝图", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "退出枝图", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = submenu("文件")
        add(file, "新建画布", "n", "new")
        add(file, "打开文件…", "o", "open")
        add(file, "保存到本机", "s", "save")
        add(file, "重命名画布…", "", "rename")
        file.addItem(.separator())
        add(file, "导入 AI 数据…", "v", "import", true)
        add(file, "导入 draw.io…", "", "open")
        add(file, "导出 draw.io…", "", "save:drawio")
        add(file, "导出 AI 数据…", "", "save:ai.json")
        add(file, "导出 JSON…", "s", "save:json", true)
        add(file, "导出 PNG…", "", "save:png")
        add(file, "导出 SVG…", "", "save:svg")
        add(file, "导出 Mermaid…", "", "save:mmd")
        file.addItem(.separator())
        add(file, "在访达中显示画布", "", "reveal")
        file.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let edit = submenu("编辑")
        add(edit, "撤销", "z", "undo")
        add(edit, "重做", "z", "redo", true)
        edit.addItem(.separator())
        add(edit, "剪切", "x", "cut")
        add(edit, "复制", "c", "copy")
        add(edit, "粘贴", "v", "paste")
        add(edit, "全选", "a", "selectAll")
        add(edit, "创建副本", "d", "duplicate")
        add(edit, "组合", "g", "group")
        add(edit, "取消组合", "g", "ungroup", true)
        edit.addItem(.separator())
        add(edit, "复制图片", "c", "png", true)
        add(edit, "复制 AI 数据", "a", "ai", true)
        let arrange = submenu("排列")
        for (index, name) in ["左对齐","水平居中","右对齐","顶对齐","垂直居中","底对齐","水平等距","垂直等距"].enumerated() {
            add(arrange, name, "", "align:\(index)")
        }
        add(arrange, "切换智能对齐参考线", "", "guides")
        let charts = submenu("绘图")
        add(charts, "图表模板…", "", "gallery")
        add(charts, "AI 绘图…", "j", "studio")
        add(charts, "模型设置…", ",", "provider")
        let view = submenu("显示")
        add(view, "放大", "=", "in")
        add(view, "缩小", "-", "out")
        add(view, "适应画布", "0", "fit")
        add(view, "切换网格", "", "grid")
        add(view, "切换图层", "", "layers")
        let help = submenu("帮助")
        add(help, "枝图使用说明", "/", "help")
        NSApp.mainMenu = bar
    }

    @objc private func showLicense() {
        guard let folder = Bundle.main.resourceURL else { return }
        NSWorkspace.shared.activateFileViewerSelecting(["NOTICE", "LICENSE"].map { folder.appendingPathComponent($0) })
    }

    @objc private func dispatch(_ sender: NSMenuItem) {
        guard let cmd = sender.representedObject as? String else { return }
        let script = """
        (() => {
          if (document.activeElement.matches('input,textarea,[contenteditable]')) return true
          command('\(cmd)')
          return false
        })()
        """
        web.evaluateJavaScript(script) { needsNative, _ in
            guard (needsNative as? Bool) == true,
                  ["paste","selectAll","copy","cut","undo","redo"].contains(cmd) else { return }
            NSApp.sendAction(NSSelectorFromString(cmd + ":"), to: nil, from: sender)
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = navigationAction.request.url
        decisionHandler(url?.isFileURL == true && url?.lastPathComponent == "index.html" ? .allow : .cancel)
    }

    private func board(_ key: String) throws -> URL {
        guard key.range(of: "^doc[a-z0-9]{1,32}$", options: .regularExpression) != nil else {
            throw LocalError.invalid("画布编号无效")
        }
        return storage.appendingPathComponent(key).appendingPathExtension("json")
    }
    private func bytes(_ text: String, _ kind: String) throws -> Data {
        if kind != "png" { return Data(text.utf8) }
        guard text.hasPrefix("data:image/png;base64,"), let data = Data(base64Encoded: String(text.dropFirst(22))),
              NSBitmapImageRep(data: data) != nil else { throw LocalError.invalid("PNG 图片无效") }
        return data
    }
    private func list() throws -> [[String: Any]] {
        let files = FileManager.default
        try files.createDirectory(at: storage, withIntermediateDirectories: true)
        let urls = try files.contentsOfDirectory(at: storage, includingPropertiesForKeys: [.contentModificationDateKey])
        var results = [[String: Any]]()
        for url in urls where url.pathExtension == "json" {
            let key = url.deletingPathExtension().lastPathComponent
            guard (try? board(key)) != nil else { continue }
            let data = try Data(contentsOf: url)
            let doc = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            let time = try url.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
            results.append(["key": key, "title": doc?["title"] as? String ?? "无法读取的画布", "time": time?.timeIntervalSince1970 ?? 0])
        }
        return results.sorted { ($0["time"] as? Double ?? 0) > ($1["time"] as? Double ?? 0) }
    }
    private func copy(_ text: String, _ kind: String) throws -> Bool {
        if kind != "png" {
            pasteboard.clearContents()
            guard pasteboard.setString(text, forType: .string) else { throw LocalError.invalid("无法复制文字") }
            return true
        }
        let data = try bytes(text,kind)
        let item = NSPasteboardItem()
        item.setData(data, forType: .png)
        if let tiff = NSBitmapImageRep(data: data)?.tiffRepresentation { item.setData(tiff, forType: .tiff) }
        pasteboard.clearContents()
        guard pasteboard.writeObjects([item]) else { throw LocalError.invalid("无法复制图片") }
        return true
    }
    private func paste() throws -> [String: Any] {
        if let text = pasteboard.string(forType: .string) { return ["image": false, "value": text] }
        let png = pasteboard.data(forType: .png) ?? pasteboard.data(forType: .tiff).flatMap {
            NSBitmapImageRep(data: $0)?.representation(using: .png, properties: [:])
        }
        guard let data = png else { throw LocalError.invalid("剪贴板里没有图片或文字") }
        return ["image": true, "value": "data:image/png;base64," + data.base64EncodedString()]
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any],
              let action = body["action"] as? String else { replyHandler(nil,"无效请求"); return }
        let value = body["value"] as? String ?? ""
        let kind = body["kind"] as? String ?? ""
        let key = body["key"] as? String ?? ""
        do {
            switch action {
            case "modelSettings", "saveProvider", "listModels", "generate", "stopModel":
                try provider.handle(action, body, reply: replyHandler)
            case "list": replyHandler(try list(), nil)
            case "read": replyHandler(try String(contentsOf: board(key), encoding: .utf8), nil)
            case "external":
                let links = ["website": "https://qingyang.ai/",
                             "repository": "https://github.com/QingYang1807/Zhitu",
                             "releases": "https://github.com/QingYang1807/Zhitu/releases/latest"]
                guard let link = links[key], let url = URL(string: link) else { throw LocalError.invalid("未知链接") }
                replyHandler(NSWorkspace.shared.open(url), nil)
            case "reveal":
                NSWorkspace.shared.activateFileViewerSelecting([try board(key)])
                replyHandler(true,nil)
            case "trash":
                try FileManager.default.trashItem(at: board(key), resultingItemURL: nil)
                replyHandler(true,nil)
            case "write":
                guard let text = body["text"] as? String else { throw LocalError.invalid("画布数据为空") }
                try Data(text.utf8).write(to: board(key), options: .atomic)
                replyHandler(true, nil)
            case "copy": replyHandler(try copy(value, kind),nil)
            case "paste": replyHandler(try paste(),nil)
            case "open":
                let panel = NSOpenPanel()
                panel.allowedContentTypes = body["imageOnly"] as? Bool == true ? [.png, .jpeg] : [.json, .png, .jpeg, .xml, UTType(filenameExtension: "drawio") ?? .xml, UTType(filenameExtension: "zhitu") ?? .json]
                panel.allowsMultipleSelection = false
                panel.beginSheetModal(for: window) { result in
                    guard result == .OK, let url = panel.url else { replyHandler(false,nil); return }
                    do {
                        let data = try Data(contentsOf: url)
                        let ext = url.pathExtension.lowercased()
                        if ["jpg","jpeg","png"].contains(ext) {
                            let mime = ext == "png" ? "png" : "jpeg"
                            replyHandler(["image":true,"value":"data:image/\(mime);base64,"+data.base64EncodedString()],nil)
                            return
                        }
                        replyHandler(["image":false,"value":String(decoding: data, as: UTF8.self)],nil)
                    } catch { replyHandler(nil,error.localizedDescription) }
                }
            case "export":
                let data = try bytes(value, kind)
                let panel = NSSavePanel()
                panel.nameFieldStringValue = body["filename"] as? String ?? "画布.json"
                panel.canCreateDirectories = true
                panel.beginSheetModal(for: window) { result in
                    guard result == .OK, let url = panel.url else { replyHandler(false,nil); return }
                    do {
                        try data.write(to: url, options: .atomic)
                        replyHandler(true,nil)
                    } catch { replyHandler(nil,error.localizedDescription) }
                }
            default: replyHandler(nil,"不支持的操作")
            }
        } catch { replyHandler(nil,error.localizedDescription) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard testing else { return }
        Task { await self.check() }
    }
    private func check() async {
        do {
            let result = try await web.callAsyncJavaScript("""
              for(let i=0;i<100&&!state.ready;i++)await new Promise(r=>setTimeout(r,40))
              if(!state.ready)throw Error('启动失败 '+document.querySelector('#toast').textContent)
              const g=state.graph
              await action('ai')
              const text=JSON.parse((await bridge('paste')).value)
              if(text.nodes.length!==g.nodes.length||!text.revision)throw Error('AI clipboard')
              showImport(JSON.stringify({format:'zhitu/patch-1',base:text.revision,nodes:[{id:'question',text:'已修改'}]}))
              document.querySelector('#apply').click()
              await save()
              const loaded=JSON.parse(await bridge('read',{key:state.key}))
              if(Diagram.find(loaded,'question').text!=='已修改')throw Error('round trip')
              await action('undo')
              if(Diagram.find(state.graph,'question').text!=='用户提问')throw Error('undo')
              await action('png')
              const image=await bridge('paste')
              if(!image.image||!image.value.startsWith('data:image/png;base64,'))throw Error('PNG')
              document.querySelector('#toast').hidden=true
              return [text.nodes.length,text.edges.length,text.revision]
            """, arguments: [:], in: nil, contentWorld: .page)
            guard let png = pasteboard.data(forType: .png), let bitmap = NSBitmapImageRep(data: png),
                  bitmap.pixelsWide > 1000, pasteboard.data(forType: .tiff) != nil else {
                throw LocalError.invalid("图片尺寸或格式异常")
            }
            let out = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("artifacts")
            try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
            try png.write(to: out.appendingPathComponent("clipboard.png"))
            let snap = try await web.takeSnapshot(configuration: nil)
            if let data = snap.tiffRepresentation, let rep = NSBitmapImageRep(data: data) {
                try rep.representation(using: .png, properties: [:])?.write(to: out.appendingPathComponent("mac.png"))
            }
            let checks = try await web.callAsyncJavaScript("""
              await action("about")
              if(document.querySelector('#appVersion').textContent!==version||!document.querySelector('#modal').textContent.includes('林清扬'))throw Error("Publisher")
              await action("close")
              const kinds=Object.keys(Plans.names)
              for(const k of kinds){
                const s=Plans.build(Plans.sample(k))
                const xml=Drawio.encode(s)
                const result=Drawio.decode(Drawio.pages(xml)[0]).graph
                if(result.nodes.length!==s.nodes.length||result.edges.length!==s.edges.length) throw Error('draw.io '+k)
                if(!Draw.svg(result).includes('<svg'))throw Error('svg '+k)
              }
              const plot=Plans.build(Plans.sample('box'))
              const image=await Draw.png(plot)
              if(!image.startsWith("data:image/png"))throw Error('chart PNG')
              return kinds.length
            """, arguments: ["version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""], in: nil, contentWorld: .page)
            print("Chart rendering and draw.io round trips: \(checks ?? "")")
            if CommandLine.arguments.contains("--local-model") {
                let flow = try await web.callAsyncJavaScript("""
                  const local={base:'http://127.0.0.1:11434',model:'qwen3.5:4b',apiKey:'local-synthetic-key'}
                  await settings()
                  document.querySelector('#baseUrl').value=local.base
                  document.querySelector('#apiKey').value=local.apiKey
                  document.querySelector('#requestModels').click()
                  while(document.querySelector('#requestModels').disabled)await new Promise(r=>setTimeout(r,100))
                  const choice=document.querySelector('#modelChoice')
                  const models=Array.from(choice.options,o=>o.value)
                  if(!models.includes(local.model))throw Error("local model missing "+document.querySelector('#apiStatus').textContent)
                  choice.value=local.model;choice.dispatchEvent(new Event('change'))
                  document.querySelector('#keep').click()
                  for(let i=0;i<100&&!document.querySelector('#send');i++)await new Promise(r=>setTimeout(r,50))
                  const config=await bridge('modelSettings')
                  if(config.model!==local.model||config.base!==local.base+'/v1'||JSON.stringify(config).includes(local.apiKey))throw Error("model settings")

                  async function send(mode,kind,prompt,draw=false){
                    document.querySelector('[data-mode="'+mode+'"]').click()
                    const type=document.querySelector('#chartKind')
                    type.value=kind;type.dispatchEvent(new Event('change'))
                    document.querySelector('#prompt').value=prompt
                    document.querySelector(draw?'#make':'#send').click()
                    await new Promise(r=>setTimeout(r,100))
                    while(document.querySelector('#resetChat').disabled)await new Promise(r=>setTimeout(r,200))
                    const error=document.querySelector('#chatError').textContent
                    if(error)throw Error(error)
                    return conversation.history.at(-1).display
                  }
                  const question=await send("ask","flow","我想画一个审批流程图，请先问我一个问题。")
                  const pace=document.querySelector('#pace')
                  pace.value='step';pace.dispatchEvent(new Event('change'))
                  await send("ask","flow","申请、主管审批、通过后归档、未通过退回修改。现在生成图。",true)
                  if(!conversation.graph?.edges.length||conversation.index!==1)throw Error("no flow")
                  document.querySelector('#next').click()
                  if(conversation.index!==2)throw Error("step")
                  const count=conversation.graph.nodes.length
                  const brain=await send("brain","auto","为社区图书馆想三个吸引读者的主题活动。简单列出即可。")
                  pace.value='all';pace.dispatchEvent(new Event('change'))
                  await send("direct","pie","现在改画借阅占比饼图，文学50，科学30，历史20。")
                  const c=conversation.graph.nodes[0].chart
                  if(c?.kind!=="pie"||c.series[0].values.reduce((a,b)=>a+b,0)!==100)throw Error("pie")
                  document.querySelector('#useAI').click()
                  await new Promise(r=>setTimeout(r,100))
                  await save()
                  await openDoc(state.key)
                  if(state.graph.nodes[0].chart.kind!=='pie')throw Error('apply and reload')
                  if(JSON.stringify(Diagram.exchange(state.graph,new Set())).includes(local.apiKey))throw Error('privacy')
                  await studio()
                  return [models.length,question,count,brain,c.labels]
                """, arguments: [:], in: nil, contentWorld: .page)
                let chat = try await web.takeSnapshot(configuration: nil)
                if let data = chat.tiffRepresentation, let rep = NSBitmapImageRep(data: data) {
                    try rep.representation(using: .png, properties: [:])?.write(to: out.appendingPathComponent("ai-chat.png"))
                }
                print("Models, Q&A, steps, brainstorming and pie: \(flow ?? "")")
            }
            testExit(0,"Native WebKit, storage, AI patch, undo, pasteboard OK \(result ?? "") PNG \(bitmap.pixelsWide)x\(bitmap.pixelsHigh)")
        } catch {
            testExit(1, "\(error) \((error as NSError).userInfo)")
        }
    }
    private func testExit(_ code: Int32, _ message: String) {
        pasteboard.releaseGlobally()
        print(message)
        exit(code)
    }
    static func main() {
        let app = NSApplication.shared
        let delegate = BranchApp()
        app.delegate = delegate
        app.setActivationPolicy(delegate.testing ? .accessory : .regular)
        withExtendedLifetime(delegate) { app.run() }
    }
}
