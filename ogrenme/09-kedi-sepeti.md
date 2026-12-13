# Kedi Sepeti (gacha)

## Gacha nedir? (genel bakış)

Gacha, "kapsülü çevir, ne çıkacağını bilmeden ödül al" mantığıdır (adı Japon oyuncak makinelerinden gelir). Oyuncu bir bedel öder (bizde mırlama ya da bedava hak), oyun nadirliğe göre ağırlıklı rastgele bir ödül verir. Çekici olan, nadir şeyin "belki bu sefer" heyecanı; tehlikeli olan, kötü şansta oyuncunun sonsuza dek beklemesi ve oranların gizlenmesi. Bu yüzden iki güvenlik ağı koyduk: **garanti** (şanssızlık sınırlı) ve **açık oranlar** (kimseyi kandırmayız). Kedi Sepeti şu parçalardan oluşur:

| parça | nerede | ne yapar |
|---|---|---|
| çekirdek | `src/core/basket.js` | havuz, oranlar, çekiliş, garanti, yıldız, fiyat (saf, test edilebilir) |
| arayüz | `src/ui/basket.js` | albümde sepet kartı, oranlar penceresi, açılış katmanı |
| sahne | `src/scene/` | cins kedisi yıldıza göre büyür |

Önce çekirdeği yazıp test ettik, arayüzü sonra bağladık: kural hatası ile görüntü hatası karışmasın.

## Ağırlıklı rastgele, normalizasyon ve garanti (Görev 1)

**Ağırlıklı rastgele:** Her nadirliğin bir ağırlığı var (yaygın 60, nadir 28, epik 10, efsane 2). Rastgele sayıyı (0 ile 1 arası) toplam ağırlıkla çarpıp nadirlikleri sırayla geziyoruz; sayı hangi dilime düşerse o nadirlik çıkar. Sonra o nadirlikteki cinslerden biri eşit olasılıkla seçilir.

**Normalizasyon:** Sokakta epik ve efsane cinsi yok. Ağırlıkları olduğu gibi kullansak "boş" nadirlik çıkabilirdi. Bu yüzden havuzda cinsi olmayan nadirlik çıkarılır, kalanlar toplam 1 olacak biçimde yeniden oranlanır (sokakta 60/88 ve 28/88). Albümde gösterilen oran ile gerçek oran aynı fonksiyondan (`basketOdds`) gelir, böylece ekranda yalan söylemeyiz.

**Garanti (pity):** Şanssız oyuncu çok uzun süre yeni kedi görmeyebilir. Sayaç her "yeni olmayan" açılışta artar; 9'a gelince bir sonraki sepet sahip olunmayan bir cins vermek zorunda. Yeni cins çıkınca sayaç sıfırlanır. Havuzdaki her kedi zaten sahipse garanti devreye girmez (yoksa verilecek yeni kedi kalmaz).

**Tohumlu rastgele ile test:** `Math.random` her seferinde farklı olduğundan test kararsız olurdu. Testte tohumlu bir üreteç (mulberry32) kullanıyoruz: aynı tohum her zaman aynı diziyi verir. Böylece "100 000 çekilişte sıklık gösterilen orana ±%1 yakın" gibi istatistik testleri her çalıştırmada aynı sonucu verir. Çekirdek fonksiyon `rng` parametresini dışarıdan alır, bu da testi mümkün kılar.

**Saf fonksiyon:** `rollBasket` state'i değiştirmez, sonucu döndürür; `applyRoll` sonucu uygular. Önce "ne olacak" hesaplanıp sonra yapıldığı için para yetmezse hiçbir şey yarım kalmaz.

**Eski kayıt:** Yeni alanı olmayan kayıt "eski" sayılır; açık cinsler tam boy kalır ve bir kerelik 3 bedava sepet verilir. Yeni alan (`basket`) kayda yazıldığı için bir sonraki yüklemede hediye tekrar verilmez. Şema sürümü artmadı: eksik alan varsayılanla dolar.

**Denge:** Sepet fiyatı `max(100, 20 × üretim/sn) × 1.15^n` (n = o turdaki ücretli açılış sayısı). İlk önerilen sabitler (120 sn üretim, ×1.35 artış) ilk turda havuzun %70'ini toplatmadı: fiyat çok hızlı fırlıyor, oyuncu cinslerin çoğunu hiç göremeden sıkılıyordu. Küçük bir simülasyonla (oyuncu hep sepet alıyor, kalan mırlamayla eşya alıyor) sabitleri 20 sn ve ×1.15 yaptık. Sonuç: ilk sahiplendirmeye 16,2 saat, Çatı'ya 76,0 saat, Otel'e 142,3 saat. Fiyatı üretime bağlamak sepeti her aşamada "birkaç dakikalık kazanç" seviyesinde tutar; üstel çarpan ise art arda almayı giderek pahalılaştırır. Ders: sayıyı tahmin etme, ölç; sonra tek sabiti değiştirip testin yeşile döndüğünü gör.

**Yıldız ve büyüme:** Tekrar çıkan kedi +1★ alır (en çok 5★) ve üretim çarpanı `(1 + 0.005 × toplam yıldız)` olur. Yani tekrar çıkmak "boşa gitmez"; 5★ kedi tekrar çıkarsa sepet parası geri gelir, kayıp hissi azalır. Sahnede yeni cins **yavru** doğar (ölçek 0,5) ve her yıldızda 0,1 büyür; 5★'ta tam boy. Böylece oyuncu ilerlemeyi sayıdan önce gözüyle görür.

## CC0 efekt sayfaları ve JSON kare haritası (Görev 2)

**Hazır efekt kullanmak:** Her şeyi kendimiz çizmek zorunda değiliz. CC0 lisanslı "Free Pixel Effects" paketi tek satırlık PNG sayfaları (kareler yan yana) ve her sayfanın yanında bir JSON verir: `frame_width`, `frame_height`, `frame_count`, `fps`. Sayfayı ölçeksiz kopyalıyoruz (yeniden boyutlandırma pikselleri bozar) ve bu sayıları `public/assets/fx/manifest.json`a yazıyoruz; oyun kodu kare boyutunu elle yazmak yerine manifestten okur.

**Oynatma:** Zamana göre kare numarası `floor(t * fps)` olur; canvas'ta `drawImage(sayfa, kare * frameW, 0, frameW, frameH, x, y, frameW * k, frameH * k)` ile o dilim çizilir. `imageSmoothingEnabled = false` olmazsa pikseller bulanır. Efektler tek seferliktir: son kareden sonra çizmeyi bırakırız.

**Lisans:** CC0 zorunlu kılmasa da kaynağı `assets/LISANSLAR.md`ye yazarız; neyi nereden aldığımız belli olsun.

**Kodla sepet çizmek:** Sepeti gövde + kapak olarak ayrı çiziyoruz. Sallanma için her kareyi baştan çizmek yerine satırları kaydırıyoruz: alt sabit, üst yana kayar (eğim). Aynı çizimden birkaç kare böyle ucuza çıkar.

## Sprite'ı bulanıklaştırmadan ölçeklemek (Görev 3)

**Kesirli ölçek:** Cins kedisi `0.5 + 0.1 × yıldız` boyunda; 50 pikselik kare 0.7 ile 35 piksel olur ama 0.3 gibi bir sayıyla 15 piksel olurdu, kesirli sonuçlar pikseli yarım piksele düşürür. Çözüm: hedef genişlik/yüksekliği ve sol-üst köşeyi `Math.round` ile tam sayıya yuvarlayıp çizmek; `imageSmoothingEnabled = false` ile de ara renk üretimini kapatmak. Ölçek ne olursa olsun çizim tam piksel sınırlarına oturur, kenarlar keskin kalır.

**Ayaklar yerinde kalsın:** Ölçek kedinin ortasından değil ayak noktasından uygulanır: `y = ayakY - ayakSatırı × ölçek`. Böylece yavru ve yetişkin aynı zemin çizgisinde durur.

**Ölçeğe bağlı her şey:** Çizim, dokunma kutusu (gövde merkezi `8 × ölçek` yukarıda) ve zıplama yayı (`jumpPoint`'e `lift` çarpanı) aynı ölçeği kullanır; yoksa küçük kedi tünekte dev gibi zıplar. Ölçeği tek yerde (`breedScale`) hesaplayıp sahnede `cat.s`'e koymak bunları tutarlı tutar.

## Oranları göstermek ve açılış animasyonunun zamanlaması (Görev 4)

**Oranlar neden ekranda:** Para (ya da oyun içi para) karşılığı rastgele ödül veren her şey "ganimet kutusu" sayılır. App Store kuralları (3.1.1) ve Google Play politikası, satın alınabilen rastgele ödüllerde oyuncuya **satın almadan önce** her ödülün çıkma olasılığını göstermeyi ister; bazı ülkeler (ör. Çin, Güney Kore) bunu yasayla zorunlu tutar. Bizim sepet şimdilik yalnızca mırlamayla açılıyor, ama kuralı baştan uygulamak hem dürüst hem de ileride gerçek para eklenirse hazır olmak demek. "Oranlar" penceresi yüzdeleri elle yazmaz: çekilişin kullandığı `basketOdds(state)` fonksiyonunu çağırır. Tarayıcı testi de aynı fonksiyonu çağırıp ekrandaki her yüzdeyi onunla karşılaştırır; biri değişip öteki unutulursa test kırmızıya döner. Garanti (10. sepette yeni kedi) de düz cümleyle yazılır ve kaç sepet kaldığı gösterilir: gizli bir "acıma" kuralı oyuncuya yalan söylemek olurdu.

**Açılış katmanının zamanlaması:** Ödül anı üç parçadır: *beklenti → patlama → ödül*. Sonuç tıklandığı anda belli ve kaydedilmiştir (animasyon yalnızca gösterir; sayfa kapansa da kedi kaybolmaz). Zamanlar `TIMING` sabitinde (ms):

| an | ne olur |
|---|---|
| 0–260 | sepet yukarıdan düşer, yere değince 1 piksel seker |
| 360 / 840 / 1320 | 3 sallanma; her biri 4 kare × 80 ms, aralarında 160 ms durak; genlik 2, 2, 3 piksel (giderek sertleşir) |
| 1320–1720 | son sallanmada kapak aralığından nadirlik renginde kıvılcım sızar (merak) |
| 1720 | kapak açılır, nadirlik ışık patlaması ve jingle; epik/efsanede ekran sarsılır, efsanede beyaz parlama |
| 1860 | kedi sepetten zıplar (yukarı, biraz aşağı, otur), hale nabız atar |
| 1960 / 2200 | ad, nadirlik, "YENİ!" / "Büyüdü! ★N" / "+N mırlama" gelir; sonra dokununca kapanır |

**Piksel sanatta hareket:** Sallanma döndürme ya da bulanıklık değil, tam piksel kaydırmadır: sahne 48×48 birimlik küçük bir canvas'a çizilir, CSS onu tam sayı katıyla (`k = floor(alan / 48)`) büyütür ve `image-rendering: pixelated` kenarları keskin tutar. Bu yüzden 2 birimlik kayma ekranda `2 × k` piksel olur ve her karede tam piksel sınırına oturur. Kedi ödülün kahramanı olduğu için 2 kat çizilir (yine tam sayı kat).

**Atlama ve çift dokunuş:** Sabırsız oyuncu için ilk dokunuş animasyonu açılış anına atlatır, ama katman ancak 320 ms sonra kapanabilir; yoksa hızlı çift dokunuş sonucu görmeden kapatırdı. Aynı nedenle `opening` bayrağı katman açıkken ikinci bir sepetin açılmasını engeller ve çekilişten **önce** kurulur. Katman açıkken gelen sahne kutlaması ve başarım bildirimi sıraya alınır, katman kapanınca gösterilir: aksi halde katmanın arkasında kimse görmeden kaybolurlardı.

## Küçük hatalardan dersler (Görev 5)

- **Hata önbelleğe alınmasın:** Efekt dosyalarını yükleyen `preloadBasketFx` sonucunu bir kez saklıyordu. Ağ hatasında *reddedilmiş* söz de saklanır, sonraki her açılış aynı hatayı alırdı. Çözüm: söz reddedilince önbelleği boşalt (`fx = null`) ve çağıran tarafta `.catch` ile kilidi (`opening`) aç. Kural: bir bayrağı çekilişten önce kuruyorsan, her çıkış yolunda (başarı, hata, vazgeçme) indirdiğinden emin ol. Test: tarayıcı testinde manifest isteğini 404'e yönlendirip ikinci sepetin yine açıldığını doğruladık.
- **Dar ekranda pencere:** Önemli bilgiyi (garanti) ve ana düğmeyi (Tamam) kaydırma gerektirmeyen yere koy: garanti kutusu başa taşındı, metinler kısaldı, düğme `position: sticky` ile altta sabit. 360×640'ta test edilir.
- **Yarı saydam arka plan sızdırır:** Tam ekran katmanın arka planı `.97` iken altındaki albüm hayalet gibi görünüyordu; odağı çalan katman opak olmalı.
