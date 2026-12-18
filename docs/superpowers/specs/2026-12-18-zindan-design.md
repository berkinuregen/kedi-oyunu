# Zindan modu — tasarım (2026-12-18)

## Neden
Oyun şu an kedi toplayıp mırlama biriktirmekten ibaret ve oyuncu (kullanıcı: "çok sıkıcı kaldı") yalnızca bekliyor. Zindan, koleksiyondaki kedilere ikinci bir anlam ve oyuncuya her gün yapacak, kısa, karar içeren bir iş verir. Sepetten tekrar çıkan kedi (yıldız) artık zindanda güç demektir.

## Hedefler
- Bir kedi seç, eğit, zindana gir, kat kat in, patronu yen.
- Az çizimle çıkacak: dövüş otomatik, kısa animasyon; oyuncu her katta bir **taktik** seçer.
- Ana bekleme oyunuyla bağlı: eğitim mırlamayla, ödüller ana oyuna (mırlama, bedava sepet, kalıcı bonus) döner.

## Hedef dışı (v1)
Birden çok kediyle takım, çevrimiçi/PvP, gerçek zamanlı aksiyon, kediye görünen aksesuar, reklam/uygulama içi satın alma.

## Asla olmamalı
Kedi kaybetmek ya da ana oyunda geri gitmek; zindanın ana oyunu gereksiz kılması (zindan ödülü günlük gelirin küçük bir payı); bitmeyen tekrar zorunluluğu.

## Yaklaşımlar
- A) Kedi kendi gider, dönünce ganimet: çizimsiz ama heyecansız.
- B) Her katta dokunmalı gerçek dövüş: eğlenceli ama dövüş/canavar çizimi ve iş 2–3 kat.
- **C) Seçildi (kullanıcı):** kat haritası, kat başına taktik seçimi + otomatik tur tabanlı dövüş, kısa animasyon.

## Oyuncunun gördüğü
- **Açılış:** ilk kez Bahçe'ye taşınınca "Zindan açıldı" penceresi. Alt panele yeni **Zindan** sekmesi.
- **Zindan sekmesi (panel içinde):** seçili kedi (büyük çizim), Güç sayısı, Eğitim seviyesi + "Eğit (X mırlama)" düğmesi, kedi değiştir (koleksiyondan), enerji (●●○, sonraki dolma süresi), bölüm listesi (kilitli/açık, en iyi kat), "Zindana gir" düğmesi.
- **Zindan ekranı (tam ekran, sepet açılışı gibi):**
  ```
  ┌──────────────────────────┐
  │ Bodrum · Kat 4/10   ❤ 62 │
  │                          │
  │   [kedi]  vs  [fare]     │
  │   ipucu: "çok çevik"     │
  │                          │
  │ [Pençe] [Kaçın] [Miyav]  │
  └──────────────────────────┘
  ```
  Taktik seçilince dövüş 2–4 sn oynar (kedi öne atılır/sarsılma, hasar sayıları, düşen düşman solar). Kazanınca: kat ganimeti + "Devam" / "Ganimetle dön". Kaybedince: kedi yorulur, o koşudaki ganimetin yarısı kalır.

## Kurallar
- **Güç:** taban (yaygın 10, nadir 14, epik 20, efsane 28) × (1 + 0,2 × yıldız) × (1 + 0,1 × eğitim). Can = 5 × Güç, Saldırı = Güç.
- **Eğitim:** her kedinin kendi seviyesi (0–30). Bedel = max(100, anlık mırlama/sn × 60) × 1,4^seviye — her aşamada anlamlı kalsın diye gelire bağlı.
- **Taktik:** Pençe (normal hasar), Kaçın (bu turdaki hasarın yarısını alır), Miyav-şok (düşmanı 1 tur sersemletir, düşük hasar). Her düşmanın bir zayıflığı var ve ipucuyla belli; doğru taktik ×1,5 etki. Yanlış seçim cezalandırmaz, sadece yavaşlatır.
- **Dövüş:** tur tabanlı, sabit tohumlu rastgele (test edilebilir), 3–6 tur. Kedinin canı koşu boyunca taşınır; katlar arası %20 iyileşir.
- **Bölümler:** Bodrum (fareler), Kanalizasyon (fare + yarasa), Çatı Arası (yarasa + kuzgun), Bahçe Arkası (kuzgun + köpek), Köpek Kulübesi (köpekler). Her biri 10 kat, 10. kat patron (büyük çizilmiş aynı yaratık + taç). Patronu yenmek sonraki bölümü açar. Kat zorluğu bölüm içinde ve bölümler arasında ~1,18^kat büyür.
- **Enerji:** en çok 3; her zindana giriş 1 enerji; 2 saatte bir dolar. Dolunca bildirim (açıksa).
- **Ödüller:** her kat: mırlama (anlık gelir × 2–5 dk); patron: 1 bedava sepet + bölümün **tasması** (kalıcı +%5 mırlama, bölüm başına bir kez). Yeni en iyi kat başarımı.
- **Kayıt:** `state.dungeon = { unlocked, cat, energy, energyAt, training: {cins: seviye}, best: {bölüm: kat}, collars: [], run: null|{bölüm, kat, can, ganimet, tohum} }`. Yarıda kapanırsa koşu kaldığı yerden sürer. Kayıt sürümü artmaz; alan yoksa varsayılan.

## Nasıl yapılır (benim kararlarım)
- Saf mantık `src/core/dungeon.js` (güç, bedel, dövüş simülasyonu, ödül) + birim testleri; arayüz `src/ui/dungeon.js`; mevcut panel/sekme ve modal yapısı kullanılır.
- Düşman çizimleri: OpenGameArt CC0 paketleri (8x8 Critter Pack, Animal Enemies 10 Pack, Various Tiny Animals, Tiny Creatures); CC0 bulunamazsa CC-BY (ör. Animated Rat and Bat) ve Ayarlar'a emeği geçenler satırı. Köpekler mevcut köpek çizimlerinden. Kedi mevcut hareketlerle (walk/stretch/meow) "saldırır".
- Arka planlar: bölüm başına basit piksel tuğla/zemin deseni (kodla ya da pixel-art ile çizilir).
- 7 dil; e2e: aç → eğit → gir → bir kat kazan → dön.

## Kurucuya kalanlar
Sayıların ince ayarı (oyun testinde), animasyon süreleri, panel yerleşiminin ayrıntısı.
