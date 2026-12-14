/**
 * ============================================================================
 * KODA GÖMÜLÜ KALICI HATIRLATICI (EMBEDDED IMMUTABLE REMINDER)
 * ============================================================================
 * BU DOSYA HEM GELİŞTİRİCİ HEM DE KULLANICI İÇİN ORTAK KALICI HAFIZADIR.
 * KURAL: Önceki onaylı maddeler ASLA silinmez ve değiştirilmez. Her yeni istek
 * veya onaylanan özellik bu listenin sonuna tarih/sürüm eklenerek kaydedilir.
 * ============================================================================
 */

export interface ReminderEntry {
  readonly id: string;
  readonly date: string;
  readonly category: 'TASARIM' | 'DUZELTME' | 'IS_KURALI' | 'YETKI_GUVENLIK' | 'YEDEKLEME';
  readonly rule: string;
}

export const EMBEDDED_REMINDER_LOG: readonly ReminderEntry[] = [
  {
    id: 'REM-001',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'Paylaşılan 14 ekran görüntüsündeki renk paleti, dekor, ikonlar, kart düzenleri ve 50x30 termal etiket düzeni bozulmadan korunur.',
  },
  {
    id: 'REM-002',
    date: '2026-12-13',
    category: 'DUZELTME',
    rule: 'Marka başlığı tüm ekranlarda "EYÜPOĞULLARI MOTORSİKLET" olarak kullanılır; tüm Türkçe karakter hataları (Hoşgeldin, Müşteri, Şase, Ücret, Borç, Barkod, Kâr vb.) düzeltilir.',
  },
  {
    id: 'REM-003',
    date: '2026-12-13',
    category: 'DUZELTME',
    rule: 'Müşteri & Formlar ekranındaki boş filtre kutusu kaldırılır (TÜMÜ, BEKLİYOR, YAPILIYOR, TAMAMLANDI, İPTAL). Çakışan örnek metinler, çift TL ve çift (Opsiyonel) yazıları temizlenir.',
  },
  {
    id: 'REM-004',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Esnaf İskonto Kuralı (Zarar Etmeme Garantisi): Esnaf indirimi ASLA alış fiyatı üzerinden değil, normal müşteriye satış (liste) fiyatı üzerinden hesaplanır. İskontolu satış fiyatı alış fiyatının altına düşerse zarar koruma kilidi devreye girer ve zararına satışı engeller.',
  },
  {
    id: 'REM-005',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Mükerrer Kayıt Uyarısı & Onayı: Yeni müşteri/motor işi eklerken ad soyad, plaka veya şase numarası sistemde kayıtlıysa sarı uyarı gösterilir ve kaydetmeden önce kullanıcıya "Yine de kayıt yapılsın mı?" diye sorularak kararına göre kayıt yapılır.',
  },
  {
    id: 'REM-006',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Motor Teslim Alma Fotoğrafları: Ön, Sol, Sağ, Arka olmak üzere 4 açı fotoğrafı zorunludur (hem cihaz kamerasından çekim hem manuel dosya yükleme desteklenir) + Eski Parça Fotoğrafı eklenebilir. 4 açı tamamlanmadan "Fotoğrafsız Kaydet" butonu pasiftir.',
  },
  {
    id: 'REM-007',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'Yazıcı ve Etiket Boyutu Seçimi: Ayarlardan Etiket Yazıcısı (Termal vb.), Form Yazıcısı (Normal A4 / Termal 80mm) ve Etiket Boyutu (50x30, 40x20, 60x40, 80x50 mm) seçilebilir; 1. Kabul Formu, 2. Form Getirmedi (Kayıp Beyanı) ve ürün barkod etiketleri seçilen boyuta göre otomatik uyarlanıp yazdırılır.',
  },
  {
    id: 'REM-008',
    date: '2026-12-13',
    category: 'YETKI_GUVENLIK',
    rule: 'Gerçek Rol Girişi & Yetki İzolasyonu: Giriş şifreleri gizlidir (maskeli ve sunucuda tuzlanmış scrypt özeti ile saklanır). Patron kodu + şifre ile Patron paneli; Teknisyen/Personel kodu veya adı + şifre ile personel paneli açılır. Teknisyene yalnızca izin verilen yetkiler gösterilir; yetkisi olmayan özellikler, sekmeler, butonlar ve fiyat/maliyet/kâr verileri arayüzden tamamen gizlenir (sanki hiç yokmuş gibi).',
  },
  {
    id: 'REM-009',
    date: '2026-12-13',
    category: 'YEDEKLEME',
    rule: 'Kalıcı Veritabanı & Otomatik Yedekleme: Sistem kendi kalıcı veri dosyasını otomatik oluşturur ve günceller. Yedekleme bölümünden otomatik yedek dosyaları oluşturulabilir, güvenli yedek indirilebilir ve yedek dosyasından geri yükleme yapılabilir.',
  },
  {
    id: 'REM-010',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Araç Tamamlandı WhatsApp Bildirimi: İş durumu "Tamamlandı" seçildiğinde müşteriye haber verilsin mi diye sorulur; onaylanırsa Patronun düzenleyebileceği WhatsApp mesaj şablonu ile bildirim gönderilir ve bildirim tarih/saati yer işgal kanıtı olarak kaydedilir.',
  },
  {
    id: 'REM-011',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'Etiket ve Belge Yazıcısı Ayrımı + Otomatik Tanımlama: Ayarlarda Etiket Yazıcısı (barkod etiketi) ve Belge/A4 Yazıcısı (2 Parça Yarım A4, Tam A4 veya Termal 80mm formlar) ayrı ayrı yönetilir ve otomatik yazıcı algılama/atama desteklenir.',
  },
  {
    id: 'REM-012',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Yasal Koruyucu & Düzenlenebilir Formlar: 1. Kabul Formu (2 Parça Yarım A4 alt-üst iki nüsha veya Tek Tam A4 seçeneği; Giriş ve Çıkış çift aşamalı imzalı) ve 2. Form Getirmedi (Kayıp Beyanı) formları Patron tarafından düzenlenebilir maddeler içerir (süre kısıtsız tamir rızası, bildirim sonrası yer işgal ücreti, değerli eşya sorumluluğu, teslimde alınmayan eski parça hakkı, ek arıza/kontrol sürüşü).',
  },
  {
    id: 'REM-013',
    date: '2026-12-13',
    category: 'YETKI_GUVENLIK',
    rule: 'Tek Birleşik Giriş Ekranı: Giriş ekranında Patron/Teknisyen ayrımı yoktur. Kendi bilgisini giren Patron kendi paneline, Teknisyen kendi yetkili paneline otomatik yönlenir. Patron şifresi hiçbir zaman açık gösterilmez.',
  },
  {
    id: 'REM-014',
    date: '2026-12-13',
    category: 'YETKI_GUVENLIK',
    rule: 'Teknisyen Düzenleme, Şifre Görme/Yenileme ve Şifre Blokesi: Patron kayıtlı teknisyeni silmeden düzenleyebilir, unuttuğunda teknisyen şifresini görebilir/yenileyebilir ve şifre blokesi/pasif durum uygulayarak geçmişini koruyabilir. Teknisyen kendi giriş/iletişim bilgilerini güncelleyebilir.',
  },
  {
    id: 'REM-015',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'Müşteri & Formlar Filtre Sayıları: TÜMÜ, BEKLİYOR, YAPILIYOR, TAMAMLANDI, İPTAL sekmelerinin yanında her duruma ait canlı kayıt adedi gösterilir.',
  },
  {
    id: 'REM-016',
    date: '2026-12-13',
    category: 'YETKI_GUVENLIK',
    rule: 'Kapsamlı İşlem Geçmişi (Log Kaydı): Sistemdeki tüm kritik işlemler (kim, ne zaman, ne yaptı) otomatik loglanır ve yalnızca Patron tarafından geçmiş ekranında incelenebilir.',
  },
  {
    id: 'REM-017',
    date: '2026-12-13',
    category: 'YEDEKLEME',
    rule: 'Ana Bilgisayar + Aynı Wi-Fi Çoklu Kullanım & Uzaktan Patron Kilidi: Ana bilgisayar üzerindeki yerel Wi-Fi adresinden aynı ağdaki cihazlar canlı veritabanını ortak kullanır; ileride internetten erişimde yalnızca Patronun bağlanabilmesi için Uzaktan Erişim Kilidi hazır tutulur.',
  },
  {
    id: 'REM-018',
    date: '2026-12-13',
    category: 'IS_KURALI',
    rule: 'Dinamik Yedek Parça Kategorileri ve Alt Bölümler: Sabit Motor/Grenaj/Lastik dışında yeni ana kategoriler (Fren, Elektrik, Aksesuar vb.) ve her kategori altında Silindir Başlığı, Silindir Üst Kapağı gibi alt bölümler eklenebilir, filtrelenebilir ve parça kayıtlarında seçilebilir.',
  },
  {
    id: 'REM-019',
    date: '2026-12-13',
    category: 'YETKI_GUVENLIK',
    rule: 'Patron Kontrollü Müşteri/İş ve Parça Düzenleme: Patron kayıtlı müşteri, iş ve yedek parça bilgilerini doğrudan düzenler. Teknisyen düzenleme yetkisi verilse bile yaptığı değişiklikler doğrudan yayınlanmaz, Patron Onayı Bekliyor kuyruğuna düşer; yetkisi olmayan teknisyen düzenleme butonlarını göremez.',
  },
  {
    id: 'REM-020',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'Hızlı Parça Düzenleme: Stok listesinde bilgisayar kullanımında satıra çift tıklayarak, telefon ve tablette ise Düzenle (kalem) ikonuna basarak parça bilgileri hızlıca güncellenir.',
  },
  {
    id: 'REM-021',
    date: '2026-12-13',
    category: 'TASARIM',
    rule: 'İç Açıcı Çift Temalı Görsel Şölen Giriş Ekranı & Tam Duyarlı Düzen: Giriş ekranında Gün Doğumu (İnci Teras) ve Turkuaz Ufuk (Mercan) temaları seçilebilir; tüm uygulama PC, tablet ve telefon boyutlarına otomatik uyum sağlar.',
  },
  {
    id: 'REM-022',
    date: '2026-12-14',
    category: 'IS_KURALI',
    rule: 'Otomatik ve Manuel Parça Barkod Üretimi: Yeni parça eklerken sistem çakışmasız 13 haneli EAN-13 (869...) barkod numarasını otomatik üretebilir veya kullanıcı isterse Manuel moda geçip kendi barkodunu yazabilir/okutabilir.',
  },
  {
    id: 'REM-023',
    date: '2026-12-14',
    category: 'TASARIM',
    rule: 'İnci Teras Giriş Ekranı: Giriş ekranında yalnızca aydınlık Gün Doğumu & İnci Teras görünümü kullanılır; Turkuaz Ufuk teması kaldırılmıştır.',
  },
  {
    id: 'REM-024',
    date: '2026-12-14',
    category: 'TASARIM',
    rule: 'Aydınlık İnci Teras Dış Yüzeyi & Modern Sade Başlık: Tüm uygulama sayfalarında boğucu olmayan aydınlık İnci Teras dış zemin kullanılır; sert kırmızı üst başlık yerine modern, sade İnci Beyazı başlık ve Derin Safir Lacivert (#1E3A8A) vurgu tonları uygulanır.',
  },
  {
    id: 'REM-025',
    date: '2026-12-14',
    category: 'TASARIM',
    rule: 'Düzenlenebilir Barkod Etiketi: Kullanıcı Ayarlar ve Stok ekranlarından barkod etiketinin başlığını, alt bilgi ön ekini, ek notunu, kategori/fiyat/uyumlu model görünürlüğünü ve yazı ölçeğini düzenleyip canlı önizleyebilir.',
  },
  {
    id: 'REM-026',
    date: '2026-12-14',
    category: 'TASARIM',
    rule: 'Renkli Raporlar + PDF ve Excel Çıktısı: Raporlar ekranı renkli başlıklar ve görsel özet kartlarıyla sunulur; tüm raporlar tek tıkla PDF (yazdırma/PDF kaydetme) ve çok sayfalı Excel (.xlsx) dosyası olarak indirilebilir.',
  },
  {
    id: 'REM-027',
    date: '2026-12-14',
    category: 'IS_KURALI',
    rule: 'Excel ile Toplu Stok Dışa/İçe Aktarım: Mevcut stok listesi birebir aynı sütun düzeniyle Excel (.xlsx) dosyasına aktarılabilir; kullanıcı aynı formatta düzenlediği veya yeni eklediği satırları sisteme toplu olarak yükleyip önizleyerek stok girişi yapabilir (boş barkodlara otomatik EAN-13 üretilir).',
  },
  {
    id: 'REM-028',
    date: '2026-12-14',
    category: 'YETKI_GUVENLIK',
    rule: 'Patron Güvenli Şifre Sıfırlama (Tek Kullanımlık Kurtarma Anahtarı): Patron şifresini unuttuğunda eski şifreyi görmeden yalnızca Patrona özel tek kullanımlık Kurtarma Anahtarı (EYUP-XXXX-XXXX-XXXX, sunucuda scrypt hash olarak saklanır, her kullanımdan sonra otomatik yenilenir ve kaba kuvvet kilidiyle korunur) veya ana bilgisayardaki yerel sıfırlama aracı ile yeni şifre oluşturabilir.',
  },
  {
    id: 'REM-029',
    date: '2026-12-14',
    category: 'IS_KURALI',
    rule: 'Windows Setup ZIP Paketi, Yetkiye Özel Kullanım Kütüphanesi, PC ESC Kapatma ve Teknisyen Otomatik WhatsApp Bağlantı Linki: Ayarlardan tüm sistem Windows Setup (.zip) paketi olarak indirilebilir; Patron ve Teknisyen kendi yetkisine göre filtrelenmiş yazılı ve görsel Kullanım Kütüphanesini görebilir; PC üzerinde ESC tuşu açık pencereleri veya programı güvenle kapatır; yeni teknisyen kaydedildiğinde telefon, tablet ve PC bağlantı adresi ile giriş bilgileri WhatsApp linki olarak otomatik hazırlanır.',
  },
  {
    id: 'REM-030',
    date: '2026-12-14',
    category: 'YETKI_GUVENLIK',
    rule: 'Tek Seferlik İlk Kurulum Şifre & Kurtarma Anahtarı Tamamlama Kilidi: Henüz Kurtarma Anahtarı oluşturulmamış ve Windows Setup (.setup-locked) kurulumu tamamlanmamış sistemde Patron için yeni şifre ve ilk kurtarma anahtarını oluşturma hakkı yalnızca 1 kez sunulur; kullanıldığı anda, Profilimden anahtar oluşturulduğunda veya Windows Setup kurulduğunda kalıcı olarak kapanır ve bir daha asla açılmaz.',
  },
] as const;

