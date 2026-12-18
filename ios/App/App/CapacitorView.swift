import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Uygulamanın kendi eklentilerini köprüye tanıtır.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(CloudSavePlugin())
    }

    // Oyunda hızlı çok parmakla dokunmak iOS'un üç parmak düzenleme hareketini (geri al / kes / kopyala /
    // yapıştır / yinele çubuğu) tetikliyordu: bu hareketler hem görünümde hem denetleyicide kapatılır.
    override var editingInteractionConfiguration: UIEditingInteractionConfiguration { .none }

    override open func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        GameWebView(frame: frame, configuration: configuration)
    }
}

/// Üç parmak düzenleme hareketi kapalı web görünümü.
class GameWebView: WKWebView {
    override var editingInteractionConfiguration: UIEditingInteractionConfiguration { .none }
}

/// Oyun kaydını iCloud anahtar-değer deposunda tutar: aynı Apple hesabındaki cihazlar arasında taşınır.
/// iCloud yetkisi (Signing & Capabilities → iCloud → Key-value storage) yoksa depo yalnızca cihazda kalır, hata vermez.
@objc(CloudSavePlugin)
public class CloudSavePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudSavePlugin"
    public let jsName = "CloudSave"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
    ]
    private let store = NSUbiquitousKeyValueStore.default

    override public func load() {
        store.synchronize()
    }

    @objc func get(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { call.reject("key gerekli"); return }
        store.synchronize()
        if let value = store.string(forKey: key) {
            call.resolve(["value": value])
        } else {
            call.resolve([:])
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let key = call.getString("key"), let value = call.getString("value") else { call.reject("key ve value gerekli"); return }
        store.set(value, forKey: key)
        store.synchronize()
        call.resolve()
    }
}
