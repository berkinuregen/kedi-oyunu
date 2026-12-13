# 04 – İlerleme: mekânlar, kediler, oyun kapalıyken kazanç

- **Mekânlar** toplam kazanılan mırlamaya bağlı: 50 000'de bahçe, 50 milyonda kafe. Harcadığın para geri sayılmaz; "toplam kazanç" hep artar, yani geri gitme yok.
- **Kediler** `src/data/breeds.json` dosyasında: 13 cins, her birinin hangi paket kedisinden geldiği, rengi nasıl değiştirileceği ve ne zaman açılacağı. Yeni bir kedi eklemek = bu dosyaya bir satır eklemek. Kod değişmez. Buna **veri odaklı tasarım** denir.
- **Oyun kapalıyken kazanç:** uygulamaya dönünce `geçen süre × saniyelik üretim` eklenir, en fazla 8 saat. Sınır, oyuncuyu günde birkaç kez geri getirmek için var (idle türünün ritmi bu).
- **Saat hilesi:** telefonun saati geri alınırsa kazanç 0 olur, oyun bozulmaz (testi var).
