import SwiftUI
import WebKit
import StoreKit
import RealityKit

@main struct SummitApp: App {
    var body: some SwiftUI.Scene { WindowGroup { FieldView() } }
}
struct FieldView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> FieldController { FieldController() }
    func updateUIViewController(_ uiViewController: FieldController, context: Context) {}
}
final class FieldController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    var web: WKWebView!
    var working = false
    override func viewDidLoad() {
        super.viewDidLoad()
        let c = WKWebViewConfiguration()
        c.userContentController.add(self, name:"field")
        web = WKWebView(frame:.zero, configuration:c)
        web.navigationDelegate = self
        view = web
        let url = Bundle.main.url(forResource:"index", withExtension:"html")!
        web.loadFileURL(url, allowingReadAccessTo:url.deletingLastPathComponent())
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
    }
    func share(_ url: URL) {
        let sheet = UIActivityViewController(activityItems:[url], applicationActivities:nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
        sheet.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at:url) }
        present(sheet,animated:true)
    }
    func notice(_ text:String) {
        web.callAsyncJavaScript("document.getElementById('status').textContent = text",arguments:["text":text],in:nil,in:.page,completionHandler:nil)
    }
    func userContentController(_ controller:WKUserContentController, didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let input = message.body as? [String:Any], let action = input["action"] as? String else {return}
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            switch action {
            case "print":
                let printer = UIPrintInteractionController.shared
                printer.printFormatter = web.viewPrintFormatter()
                printer.present(animated:true,completionHandler:nil)
            case "xml","obj","json":
                guard let text = input["text"] as? String else {return}
                let file = base.appendingPathExtension(action)
                try text.write(to:file,atomically:true,encoding:.utf8)
                share(file)
            case "plans":
                Task {
                    do {
                        let products = try await Product.products(for:["field","pro","unlimited"].map{"com.nickshank.summitsketch."+($0)})
                        notice(products.isEmpty ? "Preview prices · StoreKit products pending" : products.sorted{$0.price < $1.price}.map{$0.displayName+" "+$0.displayPrice}.joined(separator:" · "))
                    } catch { notice("Store unavailable · preview prices only") }
                }
            case "mesh":
                guard !working, PhotogrammetrySession.isSupported, let images = input["images"] as? [String], images.count >= 8 else {
                    notice("Needs a supported device, eight or more overlapping photos and no running scan.");return
                }
                working = true
                Task { await reconstruct(images, base) }
            default: break
            }
        } catch { notice(error.localizedDescription) }
    }
    func reconstruct(_ images:[String], _ dir:URL) async {
        let file = dir.appendingPathExtension("usdz")
        defer { working = false; try? FileManager.default.removeItem(at:dir) }
        do {
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            for (i,image) in images.enumerated() {
                guard let data = Data(base64Encoded:image) else {throw CocoaError(.fileReadCorruptFile)}
                try data.write(to:dir.appendingPathComponent(String(format:"%04d.jpg",i)))
            }
            let session = try PhotogrammetrySession(input:dir)
            try session.process(requests:[.modelFile(url:file,detail:.reduced)])
            for try await output in session.outputs {
                switch output {
                case .requestProgress(_,let fraction): notice("Reconstructing \(Int(fraction*100))%")
                case .requestError(_,let error): throw error
                case .processingComplete:
                    guard FileManager.default.fileExists(atPath:file.path) else { throw CocoaError(.fileNoSuchFile) }
                    notice("Unscaled mesh ready · compare against field measurements")
                    share(file);return
                default: break
                }
            }
        } catch { try? FileManager.default.removeItem(at:file);notice("Reconstruction failed. Check overlap and coverage. "+error.localizedDescription) }
    }
}
