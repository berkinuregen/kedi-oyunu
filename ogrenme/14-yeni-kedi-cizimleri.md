# 14 – Yeni kedi çizimleri

**Ne yaptık:** Ücretsiz (CC0) kedi paketini, satın aldığımız daha detaylı bir paketle (girlypixels, $2,50) değiştirdik. Kediler 20×14 piksellik lekelerden 32×32'lik gerçek kedi siluetlerine çıktı.

**Neden böyle:**
- **Lisans, fiyattan önemli.** "Ücretsiz" paketlerin çoğu CC0 değil: atıf ister, yeniden dağıtımı yasaklar ya da yapay zekâyı yasaklar. Mağazaya çıkacak oyunda her asset'in lisansını okuyup `assets/LISANSLAR.md`'ye yazmak, sonradan kaldırma derdinden kurtarır.
- **Açık repo + "dağıtma" maddesi çatışır.** Paket repoya girerse herkes indirebilir; bu yüzden kaynak `.gitignore`'da. Oyunun sitede görselleri göstermesi normal kullanım, ama ham paketi paylaşmak değil.
- **Adaptör katmanı:** Yeni paketin karelerini eski 50×50 kareye yerleştirdik. Böylece sahne, albüm, sepet kodu neredeyse hiç değişmedi; değişiklik tek dosyada (`tools/build_assets.py`) kaldı.
- **Animasyon eşleme yaratıcı bir iş:** pakette "miyavlama" ya da "yemek yeme" yoktu; en yakın hareketleri seçtik (baş çevirme, çömelme).

**Bir dahaki sefere:** Asset almadan önce sor: (1) lisans ticari kullanıma ve değiştirmeye izin veriyor mu, (2) yeniden dağıtım serbest mi, (3) kare boyutu ve animasyon listesi oyunun ihtiyacıyla örtüşüyor mu?
