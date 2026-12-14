# Eşya taşıma ve kedi–eşya etkileşimleri

## Niyet
Oyuncu sahnedeki eşyaları kendi istediği gibi yerleştirsin, sahne kendi düzenlediği bir oda gibi hissettirsin. Kediler de arada bir eşyalarla kendiliğinden bir şey yapsın: yemek yesin, kutuya girsin, mindere kıvrılsın, yumakla oynasın. Amaç oyun hissi. Ekonomi değişmez.

## Kullanıcının kararları
- **Tutma (A):** Eşyanın üstüne yaklaşık 0,5 sn basılı tutunca eşya kalkar ve hafifçe titrer, sonra sürüklenir. Kısa dokunuş yine mırlama verir.
- Claude'un önerdiği tasarım bütün olarak kabul edildi (aşağıda).

## Tasarım
### Taşıma
- **Tutma:** Sahnede, sahip olunan bir eşyanın kutusuna (görselin sınırları, en az 10×10 sahne pikseli) basılıp 0,5 sn içinde parmak 4 CSS pikselden fazla kaymazsa eşya tutulur. Tutulunca eşya 3 sahne pikseli yukarı kalkar, gölge bırakır, titrer. Bir de kısa "tık" sesi çalar.
- **Sürükleme:** Eşya parmağı izler (eşyanın tabanı parmağın altında). Bırakınca tabanı mekânın zemin bandına (yürüme alanı + eşya bandı: `zone.minY − 10 … zone.maxY + 6`, `x` görselin yarısı kadar kenarlardan içeride) sıkıştırılır ve küçük bir toz bulutuyla yere iner.
- **Dokunuşla ayrım:** Basılı tutma süresi dolmadan parmak kalkarsa normal dokunuş (mırlama, kediye tepki) olur. Tutma başlayınca o basış mırlama vermez. Tutma sırasında panel sürüklemesi ve sekmeler etkilenmez.
- **Sıralama:** Ön/arka sıralama tabanın y değerinden gelir (bugünkü gibi). Eşyalar üst üste bırakılabilir.
- **Kayıt:** Konumlar `state.placements[venue][itemId] = { x, y }` olarak kaydedilir (sahne pikseli, kaydırmasız `venues.json` koordinatı). Kayıt sürümü değişmez: alan yoksa boş kabul edilir, geçersiz değerler atılır. Sahiplendirme konumları silmez (oyuncunun düzeni kalır).
- **Sıfırlama:** Ayarlara "Eşya yerlerini sıfırla" düğmesi gelir. Bulunulan mekânın düzenini varsayılana döndürür.
- **Tünekler:** Tırmanma noktaları eşyanın güncel konumundan hesaplanır. Tutulan eşyanın üstündeki kedi aşağı atlar.

### Kedi–eşya etkileşimleri
- Her kedi yaklaşık 20–40 sn'de bir, bugünkü tünek davranışının yanında, sahip olunan rastgele bir eşyayı seçip yanına yürür ve eşyanın türüne göre bir şey yapar. Eşya türü kökünden (`base`) gelir:

| Tür (kök) | Davranış |
|---|---|
| bowl | kasenin yanında `eat` (4–7 sn) |
| box | kutunun üstüne zıplar, `sit` (6–12 sn) |
| cushion, hammock | üstüne zıplar, `lay` → `sleep` (8–15 sn) |
| yarn | yanına gider, `stretch` + `meow`; yumak 6–10 px yuvarlanıp yeni yerinde kalır (konum kaydedilir) |
| scratcher, cattree | bugünkü tünek davranışı |
| cathouse | kapısının önüne oturur, `lick` (4–8 sn) |
| diğerleri (counter, espresso, tunnel, telescope, suite, spa, fountain) | yanında `sit` ya da `meow` (3–6 sn) |

- Aynı eşyayı aynı anda tek kedi kullanır. Yavrular etkileşime girmez, annelerini izler.
- Taşınan eşyayı kullanan kedi etkileşimi bırakır ve dolaşmaya döner.

## Hedef olmayanlar
- Eşyaların mekânlar arasında taşınması, döndürülmesi, saklanması.
- Yeni kedi animasyonları. Mevcut 9 animasyon kullanılır.
- Ekonomi değişikliği (etkileşim mırlama vermez).

## Anti-hedefler
- Hızlı tıklarken eşyanın yanlışlıkla kalkması.
- Eşyanın sahne dışına, duvara ya da gökyüzüne bırakılabilmesi.
- Kedinin eşyanın içinde "kaybolması" ya da havada asılı kalması (eşya taşınınca).

## Yaklaşımlar
1. **Sahne katmanında taşıma (seçilen):** Tutma/sürükleme ve etkileşimler `src/scene/` içinde. `main.js` dokunma olayını sahneye sorar, sahne "bu bir eşya tutma" derse mırlama vermez. Konumlar oyun durumunda. Tek bir çizim ve dokunma yolu kalır.
2. DOM üstünde sürüklenebilir eşya katmanı: tarayıcının sürükleme olayları hazır gelir. Ama pikseller canvas ile hizalanmaz, derinlik sıralaması kedilerle karışır. Bu yüzden elendi.

## Uygulayıcıya kalanlar
Titreme/gölge görünümü, etkileşim süreleri (aralıklar içinde), oturma noktalarının (kutu, minder üstü) piksel konumları, sesler.
