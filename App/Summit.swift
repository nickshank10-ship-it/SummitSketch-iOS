import ImageIO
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
                guard let token = input["token"] as? String else { return }
                guard !working, PhotogrammetrySession.isSupported, let count = input["count"] as? Int, count >= 8 else {
                    finishScan(token)
                    notice("Needs a supported device, eight or more overlapping photos and no running scan.");return
                }
                working = true
                Task { await reconstruct(token, count, base) }
            default: break
            }
        } catch { notice(error.localizedDescription) }
    }
    func finishScan(_ token:String) {
        web.callAsyncJavaScript("meshFinished(token)",arguments:["token":token],in:nil,in:.page,completionHandler:nil)
    }
    // Each call returns before fetching the next frame. No array of JPEG strings
    // crosses into the app process or stays alive during RealityKit processing.
    func stageFrame(_ token:String, _ index:Int, _ dir:URL) async throws {
        let args = try JSONEncoder().encode([token, String(index)])
        let parameters = String(decoding: args, as: UTF8.self)
        let value = try await web.evaluateJavaScript("meshFrame(...\(parameters))")
        guard let encoded = value as? String else {
            throw NSError(domain:"SummitSketch.PhotoTransfer",code:1)
        }
        guard let data = Data(base64Encoded:encoded), data.starts(with:[0xff,0xd8,0xff]) else {
            throw NSError(domain:"SummitSketch.PhotoData",code:1)
        }
        let url = dir.appendingPathComponent(String(format:"%04d.jpg",index))
        try await Task.detached(priority:.utility) {
            guard let source = CGImageSourceCreateWithData(data as CFData, nil),
                  CGImageSourceCreateImageAtIndex(source, 0, nil) != nil else {
                throw CocoaError(.fileReadCorruptFile)
            }
            try data.write(to:url,options:.atomic)
        }.value
    }
    func reconstruct(_ token:String, _ count:Int, _ dir:URL) async {
        let file = dir.appendingPathExtension("usdz")
        defer { working = false; finishScan(token); try? FileManager.default.removeItem(at:dir) }
        var recovery = "Could not prepare the photos. Close and reopen SummitSketch, then try again."
        do {
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            for index in 0..<count {
                recovery = "Could not prepare photo \(index + 1) of \(count). Re-select that photo from your library or retake it, then try again."
                try await stageFrame(token,index,dir)
            }
            recovery = "The 3D engine stopped after loading your photos. Keep the saved set. You can use Measure building for measurements and reports."
            notice("Building model from \(count) photos…")
            do {
                try await buildMesh(from:dir, to:file, highSensitivity:true)
            } catch let failure as NSError where failure.domain == "CoreOC.PhotogrammetrySession.Error" && failure.code == 6 {
                try? FileManager.default.removeItem(at:file)
                notice("Retrying your saved photos with standard matching…")
                try await buildMesh(from:dir, to:file, highSensitivity:false)
            }
            notice("Unscaled mesh ready · compare against field measurements")
            share(file)
        } catch {
            try? FileManager.default.removeItem(at:file)
            let failure = error as NSError
            let message = failure.domain == "SummitSketch.PhotoTransfer"
                ? "Could not transfer a photo for reconstruction. Close and reopen SummitSketch and retry your saved photos."
                : failure.domain == "SummitSketch.MeshOutput"
                    ? "Reconstruction ended without a shareable USDZ. Your photos are still saved."
                    : recovery
            notice(message + " Reference: \(failure.domain) \(failure.code).")
        }
    }
    private func buildMesh(from directory:URL, to file:URL, highSensitivity:Bool) async throws {
        var configuration = PhotogrammetrySession.Configuration()
        if highSensitivity { configuration.featureSensitivity = .high }
        let session = try PhotogrammetrySession(input:directory, configuration:configuration)
        var rejectedPhotos = 0
        try session.process(requests:[.modelFile(url:file,detail:.reduced)])
        for try await output in session.outputs {
            switch output {
            case .requestProgress(_,let fraction):
                notice("Reconstructing \(Int(fraction*100))% · \(rejectedPhotos) photos skipped or rejected")
            case .invalidSample, .skippedSample:
                rejectedPhotos += 1
            case .requestError(_,let error):
                throw error
            case .processingComplete:
                guard FileManager.default.fileExists(atPath:file.path) else {
                    throw NSError(domain:"SummitSketch.MeshOutput",code:1)
                }
                return
            default:
                break
            }
        }
        throw NSError(domain:"SummitSketch.MeshOutput",code:1)
    }

}
