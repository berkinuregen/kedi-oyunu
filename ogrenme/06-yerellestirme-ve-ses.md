# 06 – Yerelleştirme (EN/TR) ve ses

**Yerelleştirme:** Ekranda görünen her metin `src/i18n/en.json` ve `src/i18n/tr.json` dosyalarında. Kod yalnızca anahtar kullanır (`t(lang, 'offline.title')`).
- Oyun telefonun diline bakar: Türkçe ise Türkçe, değilse İngilizce açılır. Ayarlardan değiştirilebilir.
- Bir test iki dosyada aynı anahtarların olduğunu kontrol ediyor; bir çeviriyi unutursan test kırmızı olur.
- Yeni dil eklemek = yeni bir JSON dosyası + `i18n.js`'ye bir satır.
- Mağaza sayfası metinleri de iki dilde yazılacak (Aşama 4).

**Ses:** Hazır ses dosyası yerine sesler `src/audio.js` içinde tarayıcının ses motoruyla (Web Audio) **üretiliyor**: kısa "pıt" (dokunma), iki notalı çınlama (satın alma), dört notalı arpej (kilit açılışı), her 7 dokunuşta bir sentezlenmiş miyav. Artısı: lisans sorunu yok, dosya boyutu sıfır. Eksisi: gerçek bir kedi sesi kadar sevimli değil. İleride CC0 bir miyav kaydı eklenebilir.

**Önemli kural:** Tarayıcılar ve iPhone, kullanıcı bir yere dokunmadan ses çalmaya izin vermez. O yüzden ses motoru ilk dokunuşta açılıyor (`audio.unlock()`).
