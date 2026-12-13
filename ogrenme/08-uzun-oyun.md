# 08 – Uzun oyun: oyuncuyu haftalarca nasıl tutarız?

**Sorun:** İlk sürüm ~2 saatte bitiyordu. Bir idle oyun "bitince" oyuncu siler. Bu yüzden oyuna **uzun vadeli döngüler** ekledik. Her biri başka bir zaman ölçeğinde çalışır:

| Zaman ölçeği | Mekanizma | Oyuncuya ne verir? |
|---|---|---|
| Saniyeler | Altın kedi + Kedi Coşkusu | "Yakaladım!" anı |
| Dakikalar | Eşya geliştirmeleri, başarımlar | Sıradaki küçük hedef |
| Saatler | Yeni mekân, eşya, cins | Yeni şeyler görme merakı |
| Günler | Günlük ödül serisi | Yarın tekrar gelme nedeni |
| Haftalar | Prestij: "Kedileri Sahiplendir" | Baştan başlayıp daha hızlı ilerleme |

**Prestij** (kalıcı bonus karşılığı isteyerek sıfırlama) ve altın pati formülü için `02-idle-ekonomisi.md` sonuna bak. Kısaca: `floor(∛(ömür boyu kazanç / 1e9))`; küp kök, bonusun sonsuza patlamasını önler.

**Geri getirme etkisi:** Başarım (+%2 üretim) ve günlük ödül, oyuncuya "kapatmadan önce şunu bitireyim" ve "yarın bir şey bekliyor" hissi verir. Seri kopunca 1'e dönmesi küçük bir kayıp korkusu yaratır. Bunu hilesiz tutmak için: aynı gün ikinci ödül yok, saati geri almak işe yaramıyor.

**Altın kedi ve reklam:** Altın kedi bilerek "dokun, ödül al" biçiminde. İleride ödüllü reklam buraya bağlanabilir ("reklam izle, coşku iki kat sürsün"). Çevrimdışı kazançta coşku sayılmaz (yoksa kapatmadan önce kedi yakalayıp saatlerce ×5 alınırdı).

## Denge: önce ölç, sonra ayarla

Denge simülasyonu (`tests/balance.test.js`) çok turlu oynuyor ve her kilometre taşının kaçıncı saatte geldiğini ölçüyor. İlk ölçümde Kedi Oteli ~408.5 saatteydi (1e17 eşiği, başarım bonusu yokken; başarım bonusu eklenince ~327 saate indi); hedefimiz 100–250 saat. Sabitleri sessizce oynatmak yerine ölçtük, sonra **otel eşiğini 1e17'den 1e15'e** indirdik (408.5 → 327 → 199.6 saat). Sonuç:

- Kedi Oteli: 408.5 saat → **199.6 saat**
- Çatı Katı: **97.6 saat**
- İlk sahiplendirme: **17.4 saat**

Ders: ayar yapmadan önce sayıyı ölç, sonra tek bir sabiti değiştir ve testin yeşile döndüğünü gör. Test, sonraki değişikliklerde dengeyi de korur.

## Kayıt şeması taşıma (v1 → v2)

Yeni özellikler kayda yeni alanlar ekledi (pati, başarımlar, seri, geliştirmeler...). Kayıtta `version` numarası var; yüklerken v1 görürsek eksik alanları varsayılanla doldurup v2 yapıyoruz (`lifetimeEarned = totalEarned`). Hiçbir şey silinmez. Kuralı: **kayıt biçimini değiştirirsen sürümü artır ve eski sürümden taşıyan kod + test yaz**; yoksa güncelleme alan oyuncuların ilerlemesi kaybolur. Bozuk ya da hileli kayıt (bilinmeyen kimlik, sonsuz sayı) sessizce temizlenir.

Çok büyük sayılar (1e20+) için `formatNumber` ve pati formülü Infinity/NaN üretmeyecek biçimde korunuyor; testi var.

## Piksel arayüz

Arayüz sahnedeki piksel sanatla uyuşsun diye yeniden çizildi: Jersey 15 piksel yazı tipi, `border-image` ile çerçeveler (küçük bir PNG'yi kenarlarını bozmadan esnetir), kodla çizilmiş piksel ikonlar. `image-rendering: pixelated` ile büyütülünce bulanıklaşmıyor.

## Küçük metin dersi

"{n} gün üst üste" 1. gün için bozuk okunuyordu ("1 days"). Çoğul/özel durumlar için ayrı çeviri anahtarı (`daily.body1`) ekledik. Ayrıca "30 sn ×5" gibi sayıları metne elle yazmak yerine koddaki sabitlerden (`FRENZY_MS`, `FRENZY_MULT`) yerleştiriyoruz; sabit değişirse metin yanlış kalmaz.
