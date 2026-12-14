# Mekânı satın alma ve zemin bandı

## Niyet
Kullanıcı: "diğer mekânlar kendi kendine açılmasın, parasını verip biz açalım" ve "eşyalar yol başlangıcına kadar yerleştirilebilsin, duvara yerleştirilemesin". Fiyatı ve biçimi Claude'a bıraktı ("sen karar ver").

## Tasarım
### Mekân satın alma
- Kazanç eşiği artık taşımaz. Sıradaki mekân Eşyalar listesinde sevgi eli satırının altında bir satır olarak durur: mekânın küçük resmi, "<Mekân>'a taşın", fiyat.
- Fiyat = bugünkü eşik (`VENUE_THRESHOLDS`: bahçe 5e4, kafe 2e8, çatı 1e13, otel 1e15). Mırlamadan düşülür. Mırlama yetmezse düğme kapalı.
- Taşınınca bugünkü taşınma aynen olur: önceki mekânların eşyaları yenilenir (harcanan geri verilir), bir bedava sepet, taşınma penceresi.
- Mekânlar sırayla açılır, atlanamaz. Otelde satır görünmez. Sahiplendirme sokağa döndürür (bugünkü gibi).
- Sonraki mekânın kilitli eşya önizlemesi kalır.

### Zemin bandı
- Her mekân için eşya tabanı bandı (`venues.json` → `floor`): duvarın bittiği satırdan yolun başladığı satıra. sokak 173–246, bahçe 174–230, kafe 172–246, çatı 173–232, otel 173–246.
- Varsayılan yerleri bandın üstünde kalan eşyalar (kafe, çatı, otel arka sırası y 166–168) banda indirilir.
- Kedilerin etkileşim hedefleri yürüme alanı yerine bu banda sıkıştırılır (uzağa konan eşyaya da giderler).

## Yaklaşımlar
1. **Satır olarak satın alma (seçilen):** Mevcut mağaza listesi ve satır bileşeni kullanılır; oyuncu parayı nerede harcadığını tek yerde görür.
2. Eşik dolunca pencere açıp "taşın / sonra" sormak: oyuncuyu bölüyor, "sonra" deyince yeniden bulmak zor.
3. Ayrı "Mekânlar" sekmesi: dört satır için yeni sekme fazla.

## Claude'un kararları
Fiyatın eşikle aynı olması; satırın yeri; etkileşim hedefinin zemin bandına genişlemesi.
