# 12 · Eşya taşıma ve kedi–eşya etkileşimleri

## Ne yaptık
Sahnedeki eşyalar basılı tutup sürüklenerek istenen yere konabiliyor; konumlar mekân başına kaydediliyor. Kediler de arada bir eşyalarla bir şey yapıyor: kasede yemek, kutunun üstünde oturmak, minderde uyumak, yumağı yuvarlamak.

## Neden böyle
- **Dokunuş ile tutmayı ayırmak:** Sahneye dokunmak oyunun ana hareketi. Eşyanın dışındaki dokunuşlar eskisi gibi hemen (`pointerdown`) mırlama veriyor. Eşyanın üstündeki basışta ise karar parmak kalkınca ya da 0,5 sn dolunca veriliyor; böylece hızlı tıklarken eşya kazara kalkmıyor.
- **Konum varsayılanın üstüne yazılıyor:** Sahne her karede `itemSlots(state, venue)` ile "varsayılan + oyuncunun koyduğu" konumu okuyor. Çizim, tırmanma noktaları, parçacıklar hepsi aynı yerden beslendiği için taşınan eşyada hepsi birlikte doğru kalıyor.
- **Oturma yüzeyi görselden:** 15 farklı kutu/minder/salıncak çizimine elle sayı yazmak yerine yüzey görselin piksellerinden bulunuyor. Önce yalnız orta sütun denendi (hediye kutusunda kedi kurdelenin tepesine oturdu), sonra ortanca (kurdele geniş olduğu için yine tepeye), en son "%60 genişlik" kuralı eklendi.
- **Kayıt sürümü artmadı:** Yeni alan yoksa boş kabul ediliyor; bozuk değerler tek tek atılıyor, oyun açılmaya devam ediyor.

## Nasıl test edildi
- Birim: zemin sınırı, bozuk kayıt, mekânların ayrı tutulması, etkileşim tablosu, oturma yüzeyi.
- Uçtan uca: basılı tut-sürükle-bırak (mırlama vermez, yenilemede yerinde), hızlı dokunuşlar (eşya kalkmaz), sıfırlama düğmesi, kedinin kasede yemesi ve kase taşınınca bırakması, kutunun üstüne çıkması, yumağın yuvarlanıp kaydedilmesi.
