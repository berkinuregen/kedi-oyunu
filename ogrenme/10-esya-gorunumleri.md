# 10 – Eşya görünümleri: ilerleme gözle görülsün

## Neden görsel geri bildirim?

Bir geliştirme alınca tek değişen şey sayı olsaydı ("+0,1 → +0,2 mırlama/sn"), oyuncu bunu hissetmezdi. Oyunlarda **geri bildirim** (feedback), oyuncunun yaptığı şeyin işe yaradığını anında göstermektir. Biz üç katmanda verdik: eşyanın kendisi güzelleşir (kalıcı), alındığı anda parıltı ve zıplama olur (anlık), bir de "Mama Kabı ★1" bildirimi çıkar (yazılı). Kalıcı olan en önemlisi: oyuncu bir hafta sonra döndüğünde sokağına bakıp ne kadar ilerlediğini görür.

## Durumdan görünüm türetme

Oyunun hafızası tek yerde: `state.upgrades` (hangi eşya kaçıncı kademede, ör. `{ bowl: 2 }`). Ekrandaki hiçbir şeyi ayrıca kaydetmedik. Sahne, mağaza satırı ve geliştirme kartı her seferinde bu sayıya bakıp görseli **hesaplar**: `itemArt('bowl', 2)` → `items/bowl-t2.png`. Üç yararı var:

- Kayıt dosyası değişmedi. Eski kayıt yüklenince ilk karede doğru görsel çıkar, çünkü görsel zaten kayıttaki sayıdan türüyor.
- "Eşyalar sıfırlandı" (sahiplendirme) durumunda `upgrades` sıfırlanır, görsel kendiliğinden kademe 0'a döner. Ayrı bir "görseli geri al" kodu yazmadık, yazsaydık unutabilirdik.
- Tek doğru kaynak olduğu için sahne ile mağazanın birbirinden farklı göstermesi mümkün değil.

Kural: **durumu sakla, görünümü ondan üret.** Görünümü ayrıca saklarsan iki şey birbirinden kopabilir.

## Sprite varyantları ve ayak izi kuralı

Her eşyanın 5 görünümü var: kademe 0 (eski çizim, piksel piksel aynı) ve `-t1` … `-t4`. Toplam 15 × 4 = 60 yeni PNG; hepsi `tools/build_assets.py` içinde kodla çiziliyor, elle düzenlenmiş dosya yok (bkz. not 05). Her kademe bir öncekinden belirgin süslü: 1 dolgunluk, 2 renk ve kenar zenginliği, 3 altın süs, 4 parıltı/taç.

Bir görsel daha büyük çizilince sahnede sorun çıkabilir: eşya yer değiştirir, kedinin üstüne biner, oturma yüzeyi yükselir. Bunu **ayak izi kuralı** ile önledik:

- Alt kenar ve yatay merkez kademe 0 ile aynı hizada. Eşya "yerde durduğu" noktadan oynamaz.
- Genişlik ve yükseklik en çok kademe 0 + 4 piksel.
- Tırmalama oyuncağı ve kedi ağacında oturma yüzeyinin yüksekliği değişmez (kediler aynı yere konar).

Arayüzde ikon boyutu da kademe 0'dan hesaplanıyor (`pixelFit(img, kutu, kademe0Yolu)`): kademe 0'ın boyutu + 4 piksel üzerinden **tam sayı** kat seçilir. Böylece ikon kademeler arasında zıplamaz ve kesirli büyütme pikselleri bulanıklaştırmaz.

## Yükleme hatasında geri düşme

Ağ kesilir, bir dosya eksik kalır, yanlış adlandırılır... Oyun bu yüzden açılmamazsa kötü olur. Kural: **görsel yüklenemezse kademe 0'a düş, oyun devam etsin.** İki yerde uyguladık:

- Sahne: yüklerken kademe görseli patlarsa yerine kademe 0 konur ve konsola **tek** uyarı yazılır (her eşya için değil, yoksa konsol dolar).
- Arayüz: mağaza ikonu, geliştirme kartı ve bildirimdeki `<img>` için `onerror` olayı. Hata olunca `src` kademe 0'a çevrilir ve `onerror` hemen kapatılır. Kapatmasak ve kademe 0 da bozuksa sonsuz döngü olurdu ("yüklenemedi → yeniden dene → yüklenemedi"). Ayrıca `data-want` ile "istenen yol" saklanır; mağaza her güncellemede "src istediğim mi?" diye karşılaştırırsa düşmüş ikonu sürekli yeniden isterdi.

Bunu e2e testle de kanıtladık: Playwright ile bir `-t1.png` isteğini 404'e çevirip ikonların kademe 0 ile görüldüğünü kontrol ediyoruz. Hata yolunu denemediysen çalıştığını bilemezsin.

## Küçük bir ders: ★ ve yazı arası boşluk

Yazı tipinde ★ ve ♥ yok, bu yüzden bildirimde piksel ikonla çiziyoruz. İkon yazıya bitişik olunca "★1" ezilip bulanık göründü; yanlarına 3 px kenar boşluğu ve dikey hizalama koyunca düzeldi. Ekran görüntüsüne bakmadan bunu fark etmezdik: görsel işi hep ekranda kontrol et.
