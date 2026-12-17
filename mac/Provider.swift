import Foundation
import Security

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor
final class Provider {
    private let testing: Bool
    private let prefs = UserDefaults.standard
    private let saved = "ZhituModelSettings"
    private var config: [String: String]
    private var temporaryKey = ""
    private var task: Task<Void, Never>?
    private let session = URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)

    init(testing: Bool) {
        self.testing = testing
        config = testing ? [:] : prefs.dictionary(forKey: saved) as? [String: String] ?? [:]
    }

    private func base(_ text: String) throws -> String {
        guard var url = URLComponents(string: text.trimmingCharacters(in: .whitespacesAndNewlines)),
              let scheme = url.scheme?.lowercased(), ["http","https"].contains(scheme),
              let host = url.host, !host.isEmpty, url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil else {
            throw LocalError.invalid("请填写完整 Base URL，例如 https://example.com/v1，不含密钥和查询参数")
        }
        let path = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        url.path = "/" + (path.isEmpty ? "v1" : path)
        guard let value = url.url else { throw LocalError.invalid("请检查 Base URL") }
        return value.absoluteString
    }

    private func query(_ endpoint: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "local.qingyang.zhitu.model",
         kSecAttrAccount as String: endpoint]
    }

    private func secret(_ endpoint: String) throws -> String {
        if testing { return temporaryKey }
        var request = query(endpoint)
        request[kSecReturnData as String] = true
        var item: CFTypeRef?
        let status = SecItemCopyMatching(request as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else {
            throw LocalError.invalid("无法读取钥匙串，请在模型设置中重新填写 API Key")
        }
        return String(decoding: data, as: UTF8.self)
    }

    private func store(_ key: String, at endpoint: String) throws {
        if testing { temporaryKey = key; return }
        let request = query(endpoint) as CFDictionary
        if key.isEmpty {
            let status = SecItemDelete(request)
            guard status == errSecSuccess || status == errSecItemNotFound else {
                throw LocalError.invalid("钥匙串中的密钥未能删除")
            }
            return
        }
        let data = [kSecValueData as String: Data(key.utf8)]
        var item = query(endpoint)
        item[kSecValueData as String] = Data(key.utf8)
        var status = SecItemAdd(item as CFDictionary, nil)
        if status == errSecDuplicateItem { status = SecItemUpdate(request, data as CFDictionary) }
        guard status == errSecSuccess else { throw LocalError.invalid("写入钥匙串失败 (\(status))，请检查访问权限") }
    }

    func handle(_ action: String, _ body: [String: Any], reply: @escaping (Any?, String?) -> Void) throws {
        if action == "modelSettings" { reply(config, nil); return }
        if action == "stopModel" { task?.cancel(); reply(true, nil); return }
        let generate = action == "generate"
        let endpoint = try base((generate ? config["base"] : body["base"] as? String) ?? "")
        let same = endpoint == config["base"] && config["hasKey"] == "yes"
        let typed = (body["apiKey"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let clear = body["clear"] as? Bool == true
        let model = ((generate ? config["model"] : body["model"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if action == "saveProvider" {
            guard !model.isEmpty else { throw LocalError.invalid("请选择或手动填写模型 ID") }
            if clear || !typed.isEmpty { try store(clear ? "" : typed, at: endpoint) }
            if config["hasKey"] == "yes", let old = config["base"], old != endpoint {
                try store("", at: old)
            }
            config = ["base": endpoint, "model": model, "hasKey": !clear && (same || !typed.isEmpty) ? "yes" : "no"]
            if !testing { prefs.set(config, forKey: saved) }
            reply(config, nil)
            return
        }
        let key = try clear ? "" : same && typed.isEmpty ? secret(endpoint) : typed
        guard let url = URL(string: endpoint + (generate ? "/chat/completions" : "/models")) else {
            throw LocalError.invalid("Base URL 无效")
        }
        var request = URLRequest(url: url, timeoutInterval: generate ? 180 : 30)
        if !key.isEmpty { request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization") }
        if generate {
            guard !model.isEmpty, let messages = body["messages"] as? [[String:String]], !messages.isEmpty else {
                throw LocalError.invalid("请先配置模型并输入绘图需求")
            }
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: ["model":model,"messages":messages,"stream":false])
        }
        task?.cancel()
        task = Task {
            do {
                let (data,response) = try await session.data(for: request)
                try Task.checkCancellation()
                let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                guard (200..<300).contains(code) else {
                    let info = [401:"请检查 API Key",403:"请检查模型访问权限",404:"请核对 Base URL 路径和模型 ID",429:"已达调用上限，请稍后再试"]
                    throw LocalError.invalid("模型接口 HTTP \(code) · " + (info[code] ?? "请检查接口地址和服务状态"))
                }
                guard let json = try? JSONSerialization.jsonObject(with: data) as? [String:Any] else {
                    throw LocalError.invalid("服务没有返回 JSON，请核对兼容接口路径")
                }
                if !generate {
                    let ids = (json["data"] as? [[String:Any]] ?? []).compactMap { $0["id"] as? String }.filter { !$0.isEmpty }
                    guard !ids.isEmpty else { throw LocalError.invalid("未取得模型列表，可手动填写模型 ID") }
                    reply(Array(Set(ids)).sorted(),nil)
                    return
                }
                guard let choices = json["choices"] as? [[String:Any]],
                      let message = choices.first?["message"] as? [String:Any],
                      let content = message["content"] as? String, !content.isEmpty else {
                    throw LocalError.invalid("没有收到回答，请确认模型支持 Chat Completions")
                }
                reply(content,nil)
            } catch { reply(nil, Task.isCancelled ? "已停止" : error.localizedDescription) }
        }
    }
}
