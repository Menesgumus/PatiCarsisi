PATİ ÇARŞISI — Görsel paket v1

ZIP içindeki public klasörünü proje köküne çıkar, mevcut public ile birleştir.
Merkezi src/game-data/assets.ts manifestinde .webp yollarını tanımla; var olan PNG/SVG fallback kalsın.
characters ve businesses ana dosyaları tam kart önleridir. portraits alt dizini küçük panel ve avatar içindir.
board/board-center.webp sadece merkez illüstrasyonudur, 28 kare CSS Grid ile çizilmelidir. Üzerine zar için kontrastlı panel ekle.
İki piyonun arka planı açık renktir, transparan değildir; CSS ile uygun açık renkli rozet içinde kullan. Pril kırmızı, Mönes yeşildir; oyuncu kimliği pembe/yeşil UI ile korunmalı.
İşletme seviyeleri görseli yalnızca kafe için hazır; diğer işletmelerde geçerli kartı göster.
Kartların görsel simgeleri dekoratiftir, mekanik stat değildir. Şans ve ödül kart arka yüzleri ve iki başlangıç eşyası bulunur.
Bütün eksik eşyalar, olaylar ve diğer işletme seviye görselleri sonraki aşamada tamamlanmalıdır.
