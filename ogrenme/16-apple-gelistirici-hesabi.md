# 16 · Apple Developer hesabı ve iCloud yetkisi (2026-12-21)

**Ne oldu:** Bireysel Apple Developer Program üyeliği onaylandı (takım `24N7258HHG`). Projede Team ve paket kimliği (`work.cokobik.meowtown`) zaten ayarlıydı; eksik olan iCloud anahtar-değer yetkisiydi.

**Yapılan:**
- `ios/App/App/App.entitlements` eklendi: `com.apple.developer.ubiquity-kvstore-identifier = $(TeamIdentifierPrefix)$(CFBundleIdentifier)`. Xcode'daki "iCloud → Key-value storage" kutusunun yaptığı şey tam olarak bu dosya + `CODE_SIGN_ENTITLEMENTS` ayarı.
- `xcodebuild ... -allowProvisioningUpdates` ile derlenince Xcode, Apple tarafında App ID'yi ve iCloud yeteneğini kendisi açtı, "iOS Team Provisioning Profile: work.cokobik.meowtown" profilini üretti. Elle developer.apple.com'a girmek gerekmedi.
- Telefona komut satırından kurulum: `xcrun devicectl device install app --device <UDID> App.app`.

**Doğrulama:** `security cms -D -i embedded.mobileprovision` profilde `ubiquity-kvstore-identifier` var; `codesign -d --entitlements -` imzalı uygulamada da var. Ücretsiz (Personal Team) hesapla iCloud yetkisi alınamaz, bu yüzden bu adım ücretli hesabı bekliyordu.

**Bir dahaki sefere:** Bir yetenek (capability) eklemek = entitlements dosyasına anahtar + otomatik imzalı derleme. Xcode arayüzüne girmeden de olur.

## App Store Connect ve ilk TestFlight yüklemesi
- Kayıt (kullanıcı yaptı): Apps → + → New App, ad "Meowtown: Cat Clicker", Bundle ID `work.cokobik.meowtown`, SKU `meowtown`.
- Yükleme komut satırından: `xcodebuild archive` (Release, `generic/platform=iOS`, `-allowProvisioningUpdates`) → `xcodebuild -exportArchive` ile ExportOptions'ta `method=app-store-connect`, `destination=upload`, `manageAppVersionAndBuildNumber=true` (build numarasını App Store Connect kendisi artırır). Xcode Organizer'a girmeden doğrudan yükler.
- Info.plist'te `ITSAppUsesNonExemptEncryption = false` olduğu için her build'de şifreleme sorusu çıkmaz.
- Yüklenen paket App Store Connect'te önce "Processing" olur (genelde 5–30 dk), sonra TestFlight'ta görünür.
