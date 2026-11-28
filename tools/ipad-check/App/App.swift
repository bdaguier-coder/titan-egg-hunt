import SwiftUI
import WebKit

struct GameProbe: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "check")
        let script = """
        (async () => {
          const report = s => window.webkit.messageHandlers.check.postMessage(s);
          const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
          report('iPad document loaded');
          for (let i = 0; i < 150 && !window.gameLoaded; i++) {
            const fatal = document.querySelector('#fatal');
            if (fatal && !fatal.classList.contains('hidden')) { report('FAILED ' + fatal.innerText); return; }
            await wait(1000);
          }
          if (!window.gameLoaded) { report('FAILED ' + document.querySelector('#load-status')?.textContent); return; }
          document.querySelector('#play').click();
          await wait(2000);
          if (document.querySelector('#resume')?.offsetWidth) document.querySelector('#resume').click();
          document.querySelector('#pov-toggle').click();
          await wait(1500);
          const state=document.body.dataset.gameState;
          const pov=document.querySelector('#pov-toggle').getAttribute('aria-pressed');
          const timer=document.querySelector('#timer').innerText;
          report((state==='playing' && pov==='true' ? 'PASSED ' : 'FAILED ') + [state,pov,timer].join(' '));
        })().catch(e=>window.webkit.messageHandlers.check.postMessage('FAILED '+String(e)));
        """
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let config = WKWebViewConfiguration()
        config.userContentController = controller
        let view = WKWebView(frame: .zero, configuration: config)
        view.load(URLRequest(url: URL(string: "https://bdaguier-coder.github.io/titan-egg-hunt/?safe=1")!))
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    func makeCoordinator() -> Recorder { Recorder() }
    final class Recorder: NSObject, WKScriptMessageHandler {
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            let url=FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("result.txt")
            try? String(describing: message.body).write(to: url, atomically: true, encoding: .utf8)
        }
    }
}
@main struct TabletCheckApp: App { var body: some Scene { WindowGroup { GameProbe().ignoresSafeArea() } } }
