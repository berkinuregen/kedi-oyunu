# Kedi Sepeti (gacha)

## Ağırlıklı rastgele, normalizasyon ve garanti (Görev 1)

**Ağırlıklı rastgele:** Her nadirliğin bir ağırlığı var (yaygın 60, nadir 28, epik 10, efsane 2). Rastgele sayıyı (0 ile 1 arası) toplam ağırlıkla çarpıp nadirlikleri sırayla geziyoruz; sayı hangi dilime düşerse o nadirlik çıkar. Sonra o nadirlikteki cinslerden biri eşit olasılıkla seçilir.

**Normalizasyon:** Sokakta epik ve efsane cinsi yok. Ağırlıkları olduğu gibi kullansak "boş" nadirlik çıkabilirdi. Bu yüzden havuzda cinsi olmayan nadirlik çıkarılır, kalanlar toplam 1 olacak biçimde yeniden oranlanır (sokakta 60/88 ve 28/88). Albümde gösterilen oran ile gerçek oran aynı fonksiyondan (`basketOdds`) gelir, böylece ekranda yalan söylemeyiz.

**Garanti (pity):** Şanssız oyuncu çok uzun süre yeni kedi görmeyebilir. Sayaç her "yeni olmayan" açılışta artar; 9'a gelince bir sonraki sepet sahip olunmayan bir cins vermek zorunda. Yeni cins çıkınca sayaç sıfırlanır. Havuzdaki her kedi zaten sahipse garanti devreye girmez (yoksa verilecek yeni kedi kalmaz).

**Tohumlu rastgele ile test:** `Math.random` her seferinde farklı olduğundan test kararsız olurdu. Testte tohumlu bir üreteç (mulberry32) kullanıyoruz: aynı tohum her zaman aynı diziyi verir. Böylece "100 000 çekilişte sıklık gösterilen orana ±%1 yakın" gibi istatistik testleri her çalıştırmada aynı sonucu verir. Çekirdek fonksiyon `rng` parametresini dışarıdan alır, bu da testi mümkün kılar.

**Saf fonksiyon:** `rollBasket` state'i değiştirmez, sonucu döndürür; `applyRoll` sonucu uygular. Önce "ne olacak" hesaplanıp sonra yapıldığı için para yetmezse hiçbir şey yarım kalmaz.

**Eski kayıt:** Yeni alanı olmayan kayıt "eski" sayılır; açık cinsler tam boy kalır ve bir kerelik 3 bedava sepet verilir. Yeni alan (`basket`) kayda yazıldığı için bir sonraki yüklemede hediye tekrar verilmez. Şema sürümü artmadı: eksik alan varsayılanla dolar.

**Denge:** İlk önerilen fiyat sabitleri (120 sn, ×1.35) ilk turda havuzun %70'ini toplatmadı; simülasyonla 20 sn ve ×1.15 seçildi. Sayıyı ölç, tek sabiti değiştir, testin yeşile döndüğünü gör.
