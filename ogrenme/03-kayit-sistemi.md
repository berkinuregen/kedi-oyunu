# 03 – Kayıt sistemi

**Ne yaptık?** Oyunun ilerlemesini cihazda saklayan sistemi yazdık: `src/core/state.js` ve `src/platform/storage.js`.

- **Oyun durumu tek bir nesne:** mırlama, eşya adetleri, mekân, açılan kediler, ayarlar. Kaydetmek = bu nesneyi metne (JSON) çevirip cihaza yazmak.
- **localStorage:** tarayıcının küçük kalıcı deposu. Telefonda ise Capacitor'un "Preferences" eklentisini kullanacağız. Bu değişiklik yalnızca `storage.js` dosyasını etkileyecek şekilde ayrı tuttuk: buna "platform katmanı" denir.
- **Şema sürümü (`version: 1`):** ileride kaydın biçimini değiştirirsek eski kayıtları tanıyıp dönüştürebilmek için.
- **Bozuk kayda dayanıklılık:** kayıt elle bozulmuşsa, sayı yerine metin varsa ya da bilinmeyen bir sürümse oyun çökmez; yeni oyun başlar ve bozuk veri `kedi-oyunu-save-bozuk` anahtarına yedeklenir (gerekirse kurtarılabilir). Eksik alanlar ise varsayılanla doldurulur, ilerleme kaybolmaz.

**Neden önemli?** Mağazada en sinir bozucu yorumlar "ilerlemem silindi" yorumlarıdır. Kayıt kodu en çok test edilen kısım olmalı.
