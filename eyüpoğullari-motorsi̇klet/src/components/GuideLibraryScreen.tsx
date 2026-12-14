import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Laptop,
  Monitor,
  Search,
  Smartphone,
  Tablet,
  Wifi,
} from 'lucide-react';
import type { AppDataSnapshot } from '../types/app';
import { resolveShareableAppUrl } from '../utils/connectionUrl';
import {
  getGuideChaptersForUser,
  type GuideChapter,
  type GuideDiagramKind,
} from '../utils/guideContent';
import type { AppScreen } from './HeaderAndNav';

interface GuideLibraryScreenProps {
  snapshot: AppDataSnapshot;
  onNavigate: (screen: AppScreen, options?: { focusSection?: string }) => void;
  onOpenProfile?: () => void;
}

const CHAPTER_TARGET_SCREEN: Partial<
  Record<string, { screen: AppScreen; label: string; focusSection?: string }>
> = {
  'device-connection': { screen: 'settings', label: 'Ayarlar ve Kuruluma Git' },
  'service-jobs': { screen: 'customers-forms', label: 'İşler Ekranına Git' },
  'stock-barcode': { screen: 'stock', label: 'Stok & Barkoda Git' },
  'forms-print': { screen: 'customers-forms', label: 'Formlara Git' },
  'esnaf-wholesale': { screen: 'esnaf', label: 'Esnaf Defterine Git' },
  'reports-analytics': { screen: 'reports', label: 'Raporlara Git' },
  'staff-permissions': {
    screen: 'settings',
    label: 'Personel Yetkilerine Git',
    focusSection: 'technicians',
  },
  'setup-security': { screen: 'settings', label: 'Kurulum ve Yedeklemeye Git' },
};

const GuideVisualDiagram: React.FC<{
  kind: GuideDiagramKind;
  shareableUrl: string;
  isPatron: boolean;
}> = ({ kind, shareableUrl, isPatron }) => {
  if (kind === 'device-network') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-900">
            Görsel Bağlantı Şeması · Aynı Dükkan Wi-Fi Ağı
          </div>
          <span className="font-mono-code text-[11px] font-bold text-[#1E3A8A]">
            {shareableUrl}
          </span>
        </div>

        <svg
          viewBox="0 0 760 220"
          role="img"
          aria-label="Ana bilgisayar üzerinden telefon, tablet ve PC bağlantı şeması"
          className="w-full h-auto max-h-56"
        >
          {/* Bağlantı Hatları */}
          <line x1="160" y1="110" x2="310" y2="110" stroke="#1D4ED8" strokeWidth="2.5" strokeDasharray="6 4" />
          <line x1="430" y1="90" x2="545" y2="48" stroke="#0F766E" strokeWidth="2.5" />
          <line x1="430" y1="110" x2="545" y2="110" stroke="#1D4ED8" strokeWidth="2.5" />
          <line x1="430" y1="130" x2="545" y2="172" stroke="#D97706" strokeWidth="2.5" />

          {/* Ana Bilgisayar (Server) */}
          <rect x="20" y="54" width="145" height="112" rx="14" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2" />
          <rect x="34" y="68" width="117" height="52" rx="6" fill="#EFF6FF" stroke="#BFDBFE" />
          <text x="92" y="92" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1E3A8A">ANA PC</text>
          <text x="92" y="109" textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">Port 3000 (7/24)</text>
          <text x="92" y="140" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A">Veritabanı &amp; Sunucu</text>
          <text x="92" y="155" textAnchor="middle" fontSize="9.5" fill="#64748B">ESC: Pencere Kapat</text>

          {/* Wi-Fi Modem / Router */}
          <rect x="310" y="66" width="120" height="88" rx="14" fill="#0F172A" />
          <text x="370" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">Dükkan Wi-Fi</text>
          <text x="370" y="120" textAnchor="middle" fontSize="10" fontWeight="600" fill="#93C5FD">Aynı Ağ Bağlantısı</text>
          <text x="370" y="137" textAnchor="middle" fontSize="9.5" fill="#CBD5E1">Otomatik IP Paylaşımı</text>

          {/* Telefon */}
          <rect x="545" y="20" width="195" height="52" rx="12" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
          <text x="565" y="42" fontSize="11.5" fontWeight="700" fill="#0F172A">Teknisyen Telefonu</text>
          <text x="565" y="58" fontSize="10" fill="#475569">Oto Mobil Düzen · Alt Menü</text>

          {/* Tablet */}
          <rect x="545" y="84" width="195" height="52" rx="12" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
          <text x="565" y="106" fontSize="11.5" fontWeight="700" fill="#0F172A">Atölye Tableti</text>
          <text x="565" y="122" fontSize="10" fill="#475569">Dokunmatik Orta Ölçek · Foto</text>

          {/* Diğer PC */}
          <rect x="545" y="148" width="195" height="52" rx="12" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.8" />
          <text x="565" y="170" fontSize="11.5" fontWeight="700" fill="#0F172A">{isPatron ? 'Patron / Yedek PC' : 'Masaüstü PC'}</text>
          <text x="565" y="186" fontSize="10" fill="#475569">Geniş Ekran · Klavye &amp; ESC</text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[#0F766E]" />
              Telefon
            </div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Tarayıcıdan adresi açın, menüden <strong>Ana Ekrana Ekle</strong> seçin. Ekran boyutu telefona otomatik uyar.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Tablet className="w-4 h-4 text-[#1D4ED8]" />
              Tablet
            </div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Dikey veya yatay kullanımda ızgaralar otomatik genişler; servis fotoğrafı çekmek için idealdir.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Laptop className="w-4 h-4 text-[#D97706]" />
              Bilgisayar (PC)
            </div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Sol menü sabit kalır, Excel ve etiket yazdırma kolaydır. <strong>ESC</strong> tuşu ile programı kapatabilirsiniz.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'intake-photos') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel İş Akışı · Kayıt → Zorunlu 4 Açı Fotoğraf → WhatsApp Teslim
        </div>
        <svg viewBox="0 0 760 130" role="img" aria-label="Motor kabul ve 4 açı fotoğraf akışı" className="w-full h-auto max-h-36">
          <rect x="10" y="20" width="160" height="90" rx="12" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
          <text x="90" y="54" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1E3A8A">1. Motor Kabul</text>
          <text x="90" y="74" textAnchor="middle" fontSize="10" fill="#475569">Müşteri + Plaka + Şase</text>
          <text x="90" y="90" textAnchor="middle" fontSize="10" fill="#64748B">Mükerrer Uyarı Koruması</text>

          <line x1="170" y1="65" x2="205" y2="65" stroke="#64748B" strokeWidth="2" />

          <rect x="205" y="14" width="290" height="102" rx="12" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
          <text x="350" y="38" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F766E">2. Zorunlu 4 Açı Teslim Fotoğrafı</text>
          <rect x="220" y="50" width="58" height="48" rx="8" fill="#F0FDFA" stroke="#5EEAD4" />
          <text x="249" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">Ön</text>
          <rect x="288" y="50" width="58" height="48" rx="8" fill="#F0FDFA" stroke="#5EEAD4" />
          <text x="317" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">Sol</text>
          <rect x="356" y="50" width="58" height="48" rx="8" fill="#F0FDFA" stroke="#5EEAD4" />
          <text x="385" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">Sağ</text>
          <rect x="424" y="50" width="58" height="48" rx="8" fill="#F0FDFA" stroke="#5EEAD4" />
          <text x="453" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">Arka</text>

          <line x1="495" y1="65" x2="530" y2="65" stroke="#64748B" strokeWidth="2" />

          <rect x="530" y="20" width="220" height="90" rx="12" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.8" />
          <text x="640" y="54" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#15803D">3. Tamamla &amp; WhatsApp</text>
          <text x="640" y="74" textAnchor="middle" fontSize="10" fill="#475569">Bildirim Tarihi Kayıtlı</text>
          <text x="640" y="90" textAnchor="middle" fontSize="10" fill="#64748B">Yer İşgal / Teslim İspatı</text>
        </svg>
      </div>
    );
  }

  if (kind === 'barcode-stock') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel Akış · Kategori / Alt Bölüm → Oto EAN-13 Barkod → Etiket &amp; Excel
        </div>
        <svg viewBox="0 0 760 120" role="img" aria-label="Stok barkod ve etiket akışı" className="w-full h-auto max-h-32">
          <rect x="12" y="16" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.8" />
          <text x="122" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1E3A8A">Kategori &amp; Alt Bölüm</text>
          <text x="122" y="66" textAnchor="middle" fontSize="10" fill="#475569">MOTOR → Silindir Üst Kapağı</text>
          <text x="122" y="84" textAnchor="middle" fontSize="10" fill="#64748B">Çift Tıkla / Simgeyle Düzenle</text>

          <line x1="232" y1="60" x2="268" y2="60" stroke="#64748B" strokeWidth="2" />

          <rect x="268" y="16" width="224" height="88" rx="12" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
          <text x="380" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1D4ED8">Oto veya Manuel Barkod</text>
          <text x="380" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">869 123456 789 0</text>
          <text x="380" y="84" textAnchor="middle" fontSize="10" fill="#64748B">Boş Bırakılırsa Oto EAN-13</text>

          <line x1="492" y1="60" x2="528" y2="60" stroke="#64748B" strokeWidth="2" />

          <rect x="528" y="16" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
          <text x="638" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F766E">Etiket &amp; Excel Toplu Stok</text>
          <text x="638" y="66" textAnchor="middle" fontSize="10" fill="#475569">50x30 Termal Etiket Baskısı</text>
          <text x="638" y="84" textAnchor="middle" fontSize="10" fill="#64748B">Excel İndir → Doldur → Yükle</text>
        </svg>
      </div>
    );
  }

  if (kind === 'esnaf-protection') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel Kural · Zarar Korumalı Esnaf İskonto Hesabı (Örnek Senaryo)
        </div>
        <svg viewBox="0 0 760 124" role="img" aria-label="Zarar korumalı esnaf iskonto kuralı" className="w-full h-auto max-h-36">
          <rect x="12" y="18" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
          <text x="122" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">Alış: 400 TL · Satış: 460 TL</text>
          <text x="122" y="66" textAnchor="middle" fontSize="10.5" fill="#1D4ED8">%10 Esnaf İskontosu</text>
          <text x="122" y="85" textAnchor="middle" fontSize="10" fill="#16A34A">Sonuç: 414 TL (+14 TL Kâr)</text>

          <rect x="260" y="18" width="240" height="88" rx="12" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.8" />
          <text x="380" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#991B1B">Yüksek İskonto Koruması</text>
          <text x="380" y="66" textAnchor="middle" fontSize="10" fill="#7F1D1D">Alış 400 TL / Satış 410 TL / %10</text>
          <text x="380" y="85" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#DC2626">369 TL Yerine 400 TL Kilit!</text>

          <rect x="528" y="18" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.8" />
          <text x="638" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#15803D">Esnaf Cari Defteri</text>
          <text x="638" y="66" textAnchor="middle" fontSize="10" fill="#475569">Peşin / Kart / Veresiye Borç</text>
          <text x="638" y="85" textAnchor="middle" fontSize="10" fill="#64748B">Gecikme Günü &amp; Tahsilat</text>
        </svg>
      </div>
    );
  }

  if (kind === 'permissions-whatsapp') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel Akış · Yetki Seçimi → Teknisyen Kaydı → Otomatik WhatsApp Linki
        </div>
        <svg viewBox="0 0 760 120" role="img" aria-label="Teknisyen yetkilendirme ve WhatsApp bağlantı gönderimi" className="w-full h-auto max-h-32">
          <rect x="12" y="16" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.8" />
          <text x="122" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1E3A8A">1. Kod, Telefon &amp; Yetkiler</text>
          <text x="122" y="66" textAnchor="middle" fontSize="10" fill="#475569">Yetkisiz Alanlar Tam Gizli</text>
          <text x="122" y="84" textAnchor="middle" fontSize="10" fill="#B91C1C">Fiyat Koruması &amp; Onay Kilidi</text>

          <line x1="232" y1="60" x2="268" y2="60" stroke="#64748B" strokeWidth="2" />

          <rect x="268" y="16" width="224" height="88" rx="12" fill="#F0FDF4" stroke="#16A34A" strokeWidth="1.8" />
          <text x="380" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#15803D">2. Otomatik WhatsApp Linki</text>
          <text x="380" y="66" textAnchor="middle" fontSize="10" fill="#166534">Kayıtlı Numaraya Hazır Mesaj</text>
          <text x="380" y="84" textAnchor="middle" fontSize="10" fill="#475569">Bağlantı Adresi + Kod + Şifre</text>

          <line x1="492" y1="60" x2="528" y2="60" stroke="#64748B" strokeWidth="2" />

          <rect x="528" y="16" width="220" height="88" rx="12" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.8" />
          <text x="638" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#B45309">3. Teknisyen Girişi</text>
          <text x="638" y="66" textAnchor="middle" fontSize="10" fill="#475569">Telefondan Linke Tıklar</text>
          <text x="638" y="84" textAnchor="middle" fontSize="10" fill="#64748B">Patron İsterse Anında Bloke Eder</text>
        </svg>
      </div>
    );
  }

  if (kind === 'recovery-vault') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel Rehber · Setup ZIP → Şifre Kurtarma → PC ESC Kısayolu
        </div>
        <svg viewBox="0 0 760 120" role="img" aria-label="Setup kurulum, şifre kurtarma ve ESC kısayolu" className="w-full h-auto max-h-32">
          <rect x="12" y="16" width="225" height="88" rx="12" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.8" />
          <text x="124" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1E3A8A">Setup ZIP Kurulumu</text>
          <text x="124" y="66" textAnchor="middle" fontSize="10" fill="#475569">ZIP İndir → Ayıkla</text>
          <text x="124" y="84" textAnchor="middle" fontSize="10" fill="#64748B">1-KURULUM-VE-BASLAT.bat</text>

          <rect x="267" y="16" width="225" height="88" rx="12" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
          <text x="379" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#B45309">Tek Kullanımlık Anahtar</text>
          <text x="379" y="66" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0F172A">EYUP-XXXX-XXXX-XXXX</text>
          <text x="379" y="84" textAnchor="middle" fontSize="10" fill="#475569">Kullanılınca Oto Yenilenir</text>

          <rect x="522" y="16" width="226" height="88" rx="12" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
          <text x="635" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">PC Klavye: ESC Tuşu</text>
          <text x="635" y="66" textAnchor="middle" fontSize="10" fill="#475569">Açık Pencere Yoksa</text>
          <text x="635" y="84" textAnchor="middle" fontSize="10" fill="#64748B">Programı Güvenle Kapatır</text>
        </svg>
      </div>
    );
  }

  if (kind === 'reports-export') {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="text-xs font-extrabold text-slate-900 mb-3">
          Görsel Çıktı · Renkli Raporlar → PDF ve Çok Sayfalı Excel (.xlsx)
        </div>
        <svg viewBox="0 0 760 112" role="img" aria-label="Renkli raporlar PDF ve Excel çıktısı" className="w-full h-auto max-h-28">
          <rect x="12" y="14" width="230" height="84" rx="12" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
          <text x="127" y="44" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1D4ED8">Görsel Özet Kutuları</text>
          <text x="127" y="64" textAnchor="middle" fontSize="10" fill="#475569">Servis &amp; Stok Durumu</text>
          <text x="127" y="81" textAnchor="middle" fontSize="10" fill="#64748B">Anlık Güncel Veriler</text>

          <rect x="266" y="14" width="230" height="84" rx="12" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.8" />
          <text x="381" y="44" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#B91C1C">PDF Rapor / Yazdır</text>
          <text x="381" y="64" textAnchor="middle" fontSize="10" fill="#475569">Temiz A4 Sayfa Düzeni</text>
          <text x="381" y="81" textAnchor="middle" fontSize="10" fill="#64748B">Tek Tıkla PDF Kaydet</text>

          <rect x="520" y="14" width="228" height="84" rx="12" fill="#F0FDF4" stroke="#16A34A" strokeWidth="1.8" />
          <text x="634" y="44" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#15803D">Excel Dosyası (.xlsx)</text>
          <text x="634" y="64" textAnchor="middle" fontSize="10" fill="#475569">Özet + İşler + Stok Sekmeleri</text>
          <text x="634" y="81" textAnchor="middle" fontSize="10" fill="#64748B">Muhasebe &amp; Arşive Hazır</text>
        </svg>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="text-xs font-extrabold text-slate-900 mb-3">
        Görsel Kısayol · PC ESC ile Kapatma ve Cihaz Uyumluluğu
      </div>
      <svg viewBox="0 0 760 110" role="img" aria-label="PC ESC kapatma ve cihaz uyumu" className="w-full h-auto max-h-28">
        <rect x="12" y="14" width="356" height="82" rx="12" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
        <text x="190" y="44" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">Bilgisayarda ESC Tuşu</text>
        <text x="190" y="64" textAnchor="middle" fontSize="10" fill="#475569">1. Basış: Açık pencereyi veya çıkış onayını açar</text>
        <text x="190" y="81" textAnchor="middle" fontSize="10" fill="#64748B">2. Basış: Oturumu güvenle kapatır / çıkar</text>

        <rect x="392" y="14" width="356" height="82" rx="12" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
        <text x="570" y="44" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1E3A8A">Telefon &amp; Tablet Oto Boyut</text>
        <text x="570" y="64" textAnchor="middle" fontSize="10" fill="#475569">Her cihaz kendi ekranına göre otomatik şekillenir</text>
        <text x="570" y="81" textAnchor="middle" fontSize="10" fill="#64748B">Dokunmatik hedef ve alt gezinme hazır</text>
      </svg>
    </div>
  );
};

export const GuideLibraryScreen: React.FC<GuideLibraryScreenProps> = ({
  snapshot,
  onNavigate,
  onOpenProfile,
}) => {
  const { user, networkInfo } = snapshot;
  const isPatron = user.role === 'patron';

  const chapters = useMemo(() => getGuideChaptersForUser(user), [user]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => chapters[0]?.id || '');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return chapters;
    return chapters.filter((ch) => {
      const hay = [
        ch.title,
        ch.subtitle,
        ch.whereToFind,
        ...ch.steps.map((s) => `${s.title} ${s.detail}`),
        ...ch.proTips,
      ]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [chapters, searchQuery]);

  const activeChapter: GuideChapter | undefined =
    filteredChapters.find((c) => c.id === selectedId) || filteredChapters[0] || chapters[0];

  const shareableUrl = resolveShareableAppUrl(
    typeof window !== 'undefined' ? window.location.origin : '',
    networkInfo
  );

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const rawTargetAction = activeChapter ? CHAPTER_TARGET_SCREEN[activeChapter.id] : undefined;
  const targetAction =
    rawTargetAction &&
    (isPatron ||
      (rawTargetAction.screen === 'settings' &&
        (user.permissions.manageSettings || user.permissions.editFees)) ||
      (rawTargetAction.screen === 'customers-forms' &&
        (user.permissions.viewJobs ||
          user.permissions.viewCustomers ||
          user.permissions.printForms)) ||
      (rawTargetAction.screen === 'stock' &&
        (user.permissions.scanBarcode || user.permissions.manageStock)) ||
      (rawTargetAction.screen === 'reports' && user.permissions.viewReports))
      ? rawTargetAction
      : undefined;

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Üst Başlık ve Arama */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {isPatron
                ? 'Patron Kullanım Kitabı ve Cihaz Bağlantı Kütüphanesi'
                : 'Personel Kullanım Kütüphanesi'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isPatron
                ? `Tüm modüllerin nereden ve nasıl kullanılacağını yazılı ve görsel şemalarla inceleyin · ${chapters.length} Bölüm`
                : `Yalnızca size tanımlanan yetkiler için adım adım yazılı ve görsel rehber · ${chapters.length} Bölüm`}
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Kütüphanede ara"
            placeholder="Konu ara (ör. barkod, whatsapp, telefon)..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 bg-slate-50/70 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
        </div>
      </div>

      {/* Canlı Bağlantı Adresi Özeti */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Wifi className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900">
              Telefon / Tablet / PC Bağlantı Adresi
            </div>
            <div className="font-mono-code text-xs text-[#1E3A8A] font-bold truncate">
              {shareableUrl}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy(shareableUrl)}
            className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedUrl === shareableUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedUrl === shareableUrl ? 'Adres Kopyalandı' : 'Bağlantı Adresini Kopyala'}
          </button>
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            <Monitor className="w-3.5 h-3.5" />
            PC: ESC ile Kapat
          </span>
        </div>
      </div>

      {/* İki Sütunlu Kütüphane Düzeni */}
      {filteredChapters.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <div className="text-sm font-bold text-slate-800">
            Aramanızla eşleşen rehber bölümü bulunamadı.
          </div>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            Tüm bölümleri göster
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sol Bölüm Listesi */}
          <nav
            aria-label="Kütüphane Bölümleri"
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-2.5 space-y-1"
          >
            {filteredChapters.map((chapter) => {
              const isSelected = activeChapter?.id === chapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setSelectedId(chapter.id)}
                  className={`w-full px-3.5 py-3 rounded-xl text-left transition-colors flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`font-mono-code text-xs font-bold mt-0.5 shrink-0 ${
                      isSelected ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {chapter.orderLabel}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold leading-snug">{chapter.title}</div>
                    <div
                      className={`text-xs mt-0.5 line-clamp-1 ${
                        isSelected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {chapter.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Sağ Seçili Bölüm İçeriği (Görsel Şema + Yazılı Adımlar) */}
          {activeChapter && (
            <article className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    Bölüm {activeChapter.orderLabel} · {activeChapter.whereToFind}
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                    {activeChapter.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">{activeChapter.subtitle}</p>
                </div>

                {targetAction ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(targetAction.screen, {
                        focusSection: targetAction.focusSection,
                      })
                    }
                    className="min-h-[40px] px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                  >
                    <span>{targetAction.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  activeChapter.id === 'tech-profile-esc' &&
                  onOpenProfile && (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      <span>Profilimi Aç</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>

              {/* Görsel Diyagram */}
              <GuideVisualDiagram
                kind={activeChapter.diagram}
                shareableUrl={shareableUrl}
                isPatron={isPatron}
              />

              {/* Yazılı Adım Adım Anlatım */}
              <div className="space-y-3">
                <h4 className="text-sm font-extrabold text-slate-900">
                  Adım Adım Nasıl Kullanılır?
                </h4>
                <div className="space-y-2.5">
                  {activeChapter.steps.map((step) => (
                    <div
                      key={step.title}
                      className="rounded-xl border border-slate-200 p-3.5 bg-white"
                    >
                      <div className="text-sm font-bold text-slate-900">{step.title}</div>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Önemli İpuçları */}
              {activeChapter.proTips.length > 0 && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-2">
                  <div className="text-xs font-extrabold text-amber-950">Pratik İpuçları</div>
                  <ul className="space-y-1.5">
                    {activeChapter.proTips.map((tip) => (
                      <li
                        key={tip}
                        className="text-xs text-amber-900 flex items-start gap-2 leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
};
