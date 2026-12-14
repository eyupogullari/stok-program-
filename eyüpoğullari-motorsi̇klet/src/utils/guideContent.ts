import type { SessionUser } from '../types/app';

export type GuideDiagramKind =
  | 'device-network'
  | 'intake-photos'
  | 'barcode-stock'
  | 'esnaf-protection'
  | 'reports-export'
  | 'permissions-whatsapp'
  | 'recovery-vault'
  | 'esc-shortcuts';

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuideChapter {
  id: string;
  orderLabel: string;
  title: string;
  subtitle: string;
  audience: 'patron-only' | 'all' | 'permission-based';
  diagram: GuideDiagramKind;
  whereToFind: string;
  steps: GuideStep[];
  proTips: string[];
}

/**
 * Kullanıcı rolüne ve teknisyen yetkilerine göre Kullanım Kütüphanesi bölümlerini döndürür.
 * KURAL: Teknisyene yetkisi olmayan modüller, fiyat/maliyet/kâr ve Patron-özel özellikler ASLA gösterilmez.
 */
export function getGuideChaptersForUser(user: SessionUser): GuideChapter[] {
  const isPatron = user.role === 'patron';
  const p = user.permissions;
  const chapters: GuideChapter[] = [];

  // 1. Herkesin göreceği: Telefon, Tablet ve PC Bağlantısı + Oto Boyutlanma + ESC
  chapters.push({
    id: 'device-connection',
    orderLabel: '01',
    title: 'Telefon, Tablet ve PC Bağlantısı',
    subtitle: 'Tüm cihazlardan tek adresle canlı bağlantı ve ekran uyumu',
    audience: 'all',
    diagram: 'device-network',
    whereToFind: isPatron
      ? 'Ayarlar → Dükkan Wi-Fi Ağı & Kurulum'
      : 'Patronun WhatsApp ile gönderdiği bağlantı adresi',
    steps: [
      {
        title: '1. Cihazları aynı Wi-Fi ağına bağlayın',
        detail:
          'Ana bilgisayar açıkken dükkandaki telefon ve tabletlerin aynı Wi-Fi ağına bağlı olması yeterlidir.',
      },
      {
        title: '2. Bağlantı adresini tarayıcıda açın',
        detail: isPatron
          ? 'Ayarlar ekranındaki yerel ağ adresini (örneğin http://192.168.1.45:3000) kopyalayıp açın veya teknisyen kaydederken otomatik açılan WhatsApp linkiyle gönderin.'
          : 'Patronunuzun size WhatsApp ile gönderdiği bağlantıya dokunun; açılan giriş ekranından Teknisyen Kodunuz ve şifrenizle giriş yapın.',
      },
      {
        title: '3. Ana ekrana uygulama gibi ekleyin',
        detail:
          'Telefonda veya tablette tarayıcı menüsünden "Ana Ekrana Ekle" seçildiğinde program tam ekran uygulama simgesi gibi açılır ve ekran boyutuna otomatik uyum sağlar.',
      },
    ],
    proTips: [
      'Bilgisayarda çalışırken ESC tuşu ile açık pencereleri kapatabilir veya doğrudan programdan güvenli çıkış yapabilirsiniz.',
      'Telefon ve tablette alt menü otomatik olarak parmak erişimine göre konumlanır.',
    ],
  });

  // 2. Yeni Motor İşi & 4 Açı Fotoğraf (Patron veya addCustomer / editJobs)
  if (isPatron || p.addCustomer || p.viewJobs || p.editJobs) {
    const jobSteps: GuideStep[] = [];
    if (isPatron || p.addCustomer) {
      jobSteps.push({
        title: '1. Yeni Motor İşi / Müşteri kaydı oluşturma',
        detail:
          'Sol menüden veya Ana Ekrandaki "Yeni Motor İşi" butonundan müşteri adı, telefon, plaka, şase no, model ve şikayeti girin. Aynı plaka veya şase varsa sistem otomatik uyarır.',
      });
    }
    if (isPatron || p.editJobs || p.addCustomer) {
      jobSteps.push({
        title: '2. Zorunlu 4 açı teslim alma fotoğrafı',
        detail:
          'İş kaydından "Teslim Foto" butonuna basın. Ön, Sol, Sağ ve Arka olmak üzere 4 açıyı çekmeden kayıt tamamlanmaz; çıkan eski parça fotoğrafı da eklenebilir.',
      });
    }
    if (isPatron || p.viewJobs || p.editJobs) {
      jobSteps.push({
        title: '3. İş durumu güncelleme ve düzenleme',
        detail: isPatron
          ? 'İşler ekranından durumu "Devam Ediyor" veya "Tamamlandı" yapabilir, müşteri bilgilerini doğrudan düzenleyebilirsiniz. "Tamamlandı" seçiminde WhatsApp müşteri bildirimi penceresi açılır.'
          : p.editJobs
            ? 'Aktif İşlerim veya İşlerim bölümünden işin durumunu güncelleyebilirsiniz. Müşteri bilgisi düzeltme talepleriniz Patron onayına düşer.'
            : 'Aktif İşlerim bölümünden üzerinize atanan işlerin durumunu takip edebilirsiniz.',
      });
    }

    chapters.push({
      id: 'service-jobs',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Motor Kabul, 4 Açı Fotoğraf ve İş Takibi',
      subtitle: 'Hızlı kayıt, mükerrer plaka koruması ve teslim fotoğrafları',
      audience: 'permission-based',
      diagram: 'intake-photos',
      whereToFind: 'Anasayfa → Yeni Motor İşi / İşler',
      steps: jobSteps,
      proTips: [
        isPatron
          ? 'Müşteri bilgilerini güncellediğinizde değişiklik anında kayda geçer ve log defterine işlenir.'
          : 'Yetkiniz varsa yaptığınız müşteri veya parça düzenlemeleri güvenlik gereği Patron onayından geçtikten sonra kesinleşir.',
        'Tamamlanan işlerde WhatsApp gönderildi tarihi otomatik kaydedilir.',
      ],
    });
  }

  // 3. Stok & Barkod & Excel (Patron veya scanBarcode / manageStock)
  if (isPatron || p.scanBarcode || p.manageStock) {
    const stockSteps: GuideStep[] = [];
    if (isPatron || p.scanBarcode) {
      stockSteps.push({
        title: '1. Barkod okutma ve parça arama',
        detail:
          'Stok ekranında barkod okuyucuyla okutun veya parça adı/uyumlu model yazarak arayın. Yetkiniz varsa stoktan düşüm yapabilirsiniz.',
      });
    }
    if (isPatron || p.manageStock) {
      stockSteps.push({
        title: '2. Yeni parça ekleme ve otomatik barkod',
        detail:
          'Kategori (örneğin MOTOR → Silindir Başlığı / Silindir Üst Kapağı) ve alt bölümü seçin. Barkod alanını boş bırakırsanız sistem otomatik çakışmasız 13 haneli EAN-13 barkod üretir; isterseniz kendi barkodunuzu da yazabilirsiniz.',
      });
      stockSteps.push({
        title: '3. Düzenleme ve Excel toplu stok aktarımı',
        detail: isPatron
          ? 'Parçayı düzenlemek için düzenle simgesine basın veya satıra çift tıklayın. "Stok Excel İndir" ile aldığınız tabloyu düzenleyip "Excel\'den Toplu Yükle" ile tek seferde güncelleyebilirsiniz.'
          : 'Yeni parça ekleyebilir veya stok adedini düzenleme talebi olarak Patron onayına gönderebilirsiniz.',
      });
    }

    chapters.push({
      id: 'stock-barcode',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Stok, Otomatik Barkod ve Parça Yönetimi',
      subtitle: 'Barkod tarama, kategori/alt bölüm ve toplu stok işlemleri',
      audience: 'permission-based',
      diagram: 'barcode-stock',
      whereToFind: 'Menü → Stok' + (p.scanBarcode ? ' · Parça Ara' : ''),
      steps: stockSteps,
      proTips: [
        ...(isPatron || p.bulkPriceRaise
          ? ['Toplu Zam aracıyla tüm stoklara veya tek bir kategoriye yüzde/TL bazlı fiyat güncellemesi yapabilirsiniz.']
          : []),
        ...(isPatron || p.printForms
          ? ['Parça satırındaki yazdır simgesiyle 50x30 veya seçili boyutta barkod etiketi çıkarabilirsiniz.']
          : []),
      ],
    });
  }

  // 4. Form Yazdırma (Patron veya printForms)
  if (isPatron || p.printForms) {
    chapters.push({
      id: 'forms-print',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Yasal Kabul Formu ve Etiket Yazdırma',
      subtitle: '2 Parça Yarım A4, Tam A4, 80mm Termal ve Barkod Etiket',
      audience: 'permission-based',
      diagram: 'barcode-stock',
      whereToFind: 'İşler → Yazdır · Ayarlar → Yazıcı Seçimi',
      steps: [
        {
          title: '1. Kabul Formu ve Kayıp Formu yazdırma',
          detail:
            'İşler ekranında ilgili kaydın yazdırma butonundan 1. Nüsha Kabul Formunu (Müşteri + Servis 2 parça yarım A4 veya Tam A4) ya da Form Getirmedi Kayıp Beyanı tutanağını yazdırabilirsiniz.',
        },
        {
          title: '2. Etiket baskısı',
          detail:
            'Stok listesinden barkod etiketi bastırırken boyut ayarınıza göre etiketler otomatik ölçeklenir.',
        },
      ],
      proTips: [
        isPatron
          ? 'Ayarlar bölümünden form maddelerini, başlıkları ve barkod etiket üst başlığını dilediğiniz gibi düzenleyebilirsiniz.'
          : 'Yazıcı ayarları Patron tarafından tanımlanır; yazdırma penceresinden doğrudan çıktı alabilirsiniz.',
      ],
    });
  }

  // 5. Patron-Only: Esnaf İskonto & Veresiye
  if (isPatron) {
    chapters.push({
      id: 'esnaf-wholesale',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Esnaf İskonto (Zarar Korumalı) ve Veresiye',
      subtitle: 'Toptancı/usta satışları ve maliyet altı satış engeli',
      audience: 'patron-only',
      diagram: 'esnaf-protection',
      whereToFind: 'Sol Menü → Esnaf',
      steps: [
        {
          title: '1. Esnaf seçimi ve parça satışı',
          detail:
            'Kayıtlı ustayı seçip satılacak parçayı ve adedi belirleyin. İskonto her zaman normal müşteri satış fiyatı üzerinden uygulanır.',
        },
        {
          title: '2. Otomatik zarar koruma kilidi',
          detail:
            'Girilen iskonto oranı parçanın alış maliyetinin altına düşerse sistem kırmızı uyarıyla satışı maliyet sınırında kilitler ve zararına satışı engeller.',
        },
        {
          title: '3. Peşin veya veresiye defteri',
          detail:
            'Satışı Peşin Nakit, Kart/Havale veya Veresiye Borç olarak işleyebilir, tahsilatları aynı ekrandan düşebilirsiniz.',
        },
      ],
      proTips: [
        'Maliyet ve alış fiyatları yalnızca Patron panelinde görünür; teknisyenler hiçbir ekranda alış maliyetini göremez.',
      ],
    });
  }

  // 6. Raporlar (Patron veya viewReports)
  if (isPatron || p.viewReports) {
    chapters.push({
      id: 'reports-analytics',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Renkli Raporlar, PDF ve Excel Çıktısı',
      subtitle: 'Servis cirosu, stok değeri ve dışa aktarım',
      audience: 'permission-based',
      diagram: 'reports-export',
      whereToFind: 'Menü → Raporlar',
      steps: [
        {
          title: '1. Özet kutuları inceleme',
          detail: user.canSeePrices
            ? 'Servis cirosu, stok satış/maliyet özeti ve dönem hareketlerini renkli özet kartlarından tek bakışta görün.'
            : 'İş adetleri ve stok özet tablolarını inceleyin.',
        },
        {
          title: '2. Tek tıkla PDF ve Excel çıktısı alma',
          detail:
            'Üstteki "PDF İndir / Yazdır" veya "Excel İndir (.xlsx)" butonlarıyla çok sayfalı özet ve stok tablolarını bilgisayarınıza ya da telefonunuza kaydedin.',
        },
      ],
      proTips: [
        'PDF çıktısı alırken yazdırma penceresinde "PDF olarak kaydet" seçmeniz yeterlidir.',
      ],
    });
  }

  // 7. Patron-Only: Personel Yetkilendirme, Onaylar & Otomatik WhatsApp Linki
  if (isPatron) {
    chapters.push({
      id: 'staff-permissions',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Personel Yetkilendirme, Onay ve WhatsApp Linki',
      subtitle: 'Sıfır sızıntılı yetki kutucukları ve otomatik giriş daveti',
      audience: 'patron-only',
      diagram: 'permissions-whatsapp',
      whereToFind: 'Menü → Ayarlar → Teknisyen Ekle, Düzenle & Yetkilendir',
      steps: [
        {
          title: '1. Teknisyen ekleme ve yetki kutucukları',
          detail:
            'Ad soyad, kod (örneğin TEK01), telefon numarası ve gizli şifre girip sadece görmesini istediğiniz yetkileri işaretleyin. İşaretlenmeyen bölümler teknisyen ekranından tamamen gizlenir.',
        },
        {
          title: '2. Kayıt sonrası otomatik WhatsApp bağlantı linki',
          detail:
            '"+ Teknisyeni Kaydet" butonuna bastığınız anda teknisyenin kayıtlı telefon numarasına sistem bağlantı adresini, kodunu ve şifresini içeren WhatsApp gönderim penceresi otomatik açılır.',
        },
        {
          title: '3. Bekleyen onaylar, şifre görme ve şifre blokesi',
          detail:
            'Teknisyenlerin yaptığı parça veya müşteri düzeltmeleri Anasayfadaki "Bekleyen Onaylar" kutusuna düşer. Personel izne çıktığında veya ayrıldığında geçmişi silmeden "Şifreyi Bloke Et" ile girişini anında durdurabilirsiniz.',
        },
      ],
      proTips: [
        '"Fiyat Görsün" kutucuğu kırmızı uyarılıdır ve ayrıca Ayarlar altındaki "Patron fiyat görünürlüğünü kontrol eder" anahtarıyla kilitlenebilir.',
      ],
    });
  }

  // 8. Patron-Only: Kurulum, Yedekleme, Kurtarma Anahtarı & ESC
  if (isPatron) {
    chapters.push({
      id: 'setup-security',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'PC Setup Kurulumu, Yedekleme, Şifre Kurtarma & ESC',
      subtitle: 'Sürekli arka plan servisi, tek kullanımlık anahtar ve hızlı kapatma',
      audience: 'patron-only',
      diagram: 'recovery-vault',
      whereToFind: 'Menü → Ayarlar · Sağ Üst → Profilim',
      steps: [
        {
          title: '1. Windows Setup ZIP paketi ile PC kurulumu',
          detail:
            'Ayarlar bölümündeki "Windows Setup Paketi İndir (.zip)" butonuyla kurulum paketini indirin, klasöre çıkarın ve "kurulum\\1-KURULUM-VE-BASLAT.bat" dosyasına sağ tıklayıp Yönetici olarak çalıştırın.',
        },
        {
          title: '2. Tek kullanımlık Kurtarma Anahtarı ve yerel sıfırlama',
          detail:
            'Profilim ekranından tek kullanımlık Kurtarma Anahtarı (EYUP-XXXX-XXXX-XXXX) üretebilirsiniz. Eski şifreyi unutursanız giriş ekranındaki "Patron şifremi unuttum" penceresinden yeni şifre oluşturabilirsiniz.',
        },
        {
          title: '3. Kalıcı JSON yedekleme ve PC ESC kısayolu',
          detail:
            'Ayarlar altından tam JSON yedeği indirip geri yükleyebilirsiniz. PC ekranında herhangi bir pencere açık değilken ESC tuşuna bastığınızda programı güvenli biçimde kapatma penceresi açılır.',
        },
      ],
      proTips: [
        'Ana PC uyku moduna girerse telefonların bağlantısı kesilir; Windows Güç Ayarlarından "Uyku: Hiçbir zaman" seçin.',
      ],
    });
  } else {
    // Teknisyen için: Kişisel Profil & PC ESC / Kısayollar
    chapters.push({
      id: 'tech-profile-esc',
      orderLabel: String(chapters.length + 1).padStart(2, '0'),
      title: 'Profil, Şifre Değiştirme ve PC ESC Kısayolu',
      subtitle: 'Kişisel telefon/şifre güncelleme ve güvenli çıkış',
      audience: 'all',
      diagram: 'esc-shortcuts',
      whereToFind: 'Sağ Üst → Profilim / Çıkış · PC Klavyesi: ESC',
      steps: [
        {
          title: '1. Telefon ve şifre güncelleme',
          detail:
            'Sağ üstteki "Profilim" butonundan kayıtlı telefon numaranızı veya giriş şifrenizi güncelleyebilirsiniz.',
        },
        {
          title: '2. Bilgisayarda ESC ile hızlı kapatma',
          detail:
            'Bilgisayar kullanıyorsanız açık bir pencere yokken ESC tuşuna basarak programı veya oturumunuzu hızlıca kapatabilirsiniz.',
        },
      ],
      proTips: [
        'İşiniz bittiğinde ortak cihazlarda mutlaka "Çıkış" butonunu veya ESC kapatmayı kullanın.',
      ],
    });
  }

  return chapters;
}
