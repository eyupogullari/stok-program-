import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  HardDrive,
  KeyRound,
  Laptop,
  Lock,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import type {
  AppDataSnapshot,
  FormPrintMode,
  FormPrinterType,
  LabelPrinterType,
  LabelSizeType,
  LabelTemplateConfig,
  Technician,
  TechnicianPermissions,
} from '../types/app';
import {
  addTechnicianApi,
  createBackupApi,
  downloadBackupBlob,
  downloadWindowsSetupZipBlob,
  restoreBackupByFilenameApi,
  restoreBackupByJsonApi,
  revealTechnicianPasswordApi,
  updateSettingsApi,
  updateTechnicianApi,
} from '../utils/api';
import {
  buildTechnicianInviteMessage,
  resolveShareableAppUrl,
} from '../utils/connectionUrl';
import {
  buildWhatsAppUrl,
  DEFAULT_KABUL_FORM_CLAUSES,
  DEFAULT_KABUL_FORM_TITLE,
  DEFAULT_KAYIP_FORM_CLAUSES,
  DEFAULT_KAYIP_FORM_TITLE,
  DEFAULT_LABEL_CONFIG,
  DEFAULT_WHATSAPP_TEMPLATE,
} from '../utils/pricing';
import { BarcodeLabel } from './BarcodeLabel';

interface SettingsScreenProps {
  snapshot: AppDataSnapshot;
  initialFocus?: string;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
}

const DEFAULT_TECH_PERMISSIONS: TechnicianPermissions = {
  viewJobs: true,
  editJobs: true,
  createInvoice: false,
  manageStock: false,
  viewCustomers: true,
  editFees: false,
  viewReports: false,
  manageSettings: false,
  addCustomer: true,
  viewPrices: false,
  bulkPriceRaise: false,
  scanBarcode: true,
  printForms: true,
};

const PERMISSION_ITEMS: Array<{
  key: keyof TechnicianPermissions;
  label: string;
  highlightRed?: boolean;
}> = [
  { key: 'viewJobs', label: 'İş Emri Görüntüle' },
  { key: 'editJobs', label: 'İş Emri Düzenle' },
  { key: 'viewCustomers', label: 'Müşteri Görsün' },
  { key: 'addCustomer', label: 'Müşteri Eklesin' },
  { key: 'scanBarcode', label: 'Barkod Okutsun' },
  { key: 'manageStock', label: 'Stok Eklesin / Yönetsin' },
  { key: 'viewPrices', label: 'Fiyat Görsün', highlightRed: true },
  { key: 'bulkPriceRaise', label: 'Toplu Zam Yapsın' },
  { key: 'printForms', label: 'Form Yazdırsın' },
  { key: 'createInvoice', label: 'Fatura Oluştur' },
  { key: 'editFees', label: 'Ücret Düzenle' },
  { key: 'viewReports', label: 'Raporları Görüntüle' },
  { key: 'manageSettings', label: 'Ayarları Yönet' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  snapshot,
  initialFocus,
  onSnapshotChange,
}) => {
  const { user, settings, technicians, backups, networkInfo } = snapshot;
  const isPatron = user.role === 'patron';
  const canEditFees = isPatron || user.permissions.editFees;

  const techSectionRef = useRef<HTMLDivElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  // Yazıcı Ayarları
  const [labelPrinter, setLabelPrinter] = useState<LabelPrinterType>(settings.labelPrinter);
  const [labelPrinterName, setLabelPrinterName] = useState(settings.labelPrinterName || '');
  const [formPrinter, setFormPrinter] = useState<FormPrinterType>(settings.formPrinter);
  const [formPrinterName, setFormPrinterName] = useState(settings.formPrinterName || '');
  const [formPrintMode, setFormPrintMode] = useState<FormPrintMode>(
    settings.formPrintMode || 'two-part-a4'
  );
  const [labelSize, setLabelSize] = useState<LabelSizeType>(settings.labelSize);
  const [labelConfig, setLabelConfig] = useState<LabelTemplateConfig>({
    ...DEFAULT_LABEL_CONFIG,
    ...(settings.labelConfig || {}),
  });

  // Ücretler & Güvenlik Kilitleri
  const [dailyWaitingFee, setDailyWaitingFee] = useState(String(settings.dailyWaitingFee));
  const [faultDetectionFee, setFaultDetectionFee] = useState(String(settings.faultDetectionFee));
  const [patronPriceLock, setPatronPriceLock] = useState(settings.patronControlsPriceVisibility);
  const [remotePatronOnlyLock, setRemotePatronOnlyLock] = useState(
    Boolean(settings.remotePatronOnlyLock)
  );

  // Düzenlenebilir Yasal Form Maddeleri ve WhatsApp Şablonu
  const [whatsappTemplate, setWhatsappTemplate] = useState(
    settings.whatsappTemplate || DEFAULT_WHATSAPP_TEMPLATE
  );
  const [kabulFormTitle, setKabulFormTitle] = useState(
    settings.kabulFormTitle || DEFAULT_KABUL_FORM_TITLE
  );
  const [kabulFormClauses, setKabulFormClauses] = useState<string[]>(
    settings.kabulFormClauses?.length > 0
      ? settings.kabulFormClauses
      : DEFAULT_KABUL_FORM_CLAUSES
  );
  const [kayipFormTitle, setKayipFormTitle] = useState(
    settings.kayipFormTitle || DEFAULT_KAYIP_FORM_TITLE
  );
  const [kayipFormClauses, setKayipFormClauses] = useState<string[]>(
    settings.kayipFormClauses?.length > 0
      ? settings.kayipFormClauses
      : DEFAULT_KAYIP_FORM_CLAUSES
  );

  // Yedekleme Anahtarları
  const [backupPhoneAuto, setBackupPhoneAuto] = useState(settings.backupPhoneAuto);
  const [backupPcAuto, setBackupPcAuto] = useState(settings.backupPcAuto);
  const [backupCloudAuto, setBackupCloudAuto] = useState(settings.backupCloudAuto);

  // Yeni Teknisyen Ekle Formu
  const [techName, setTechName] = useState('');
  const [techCode, setTechCode] = useState('');
  const [techPhone, setTechPhone] = useState('');
  const [techPassword, setTechPassword] = useState('');
  const [showTechPass, setShowTechPass] = useState(false);
  const [techPerms, setTechPerms] = useState<TechnicianPermissions>(DEFAULT_TECH_PERMISSIONS);

  // Kayıtlı Teknisyen Düzenleme & Şifre Görme
  const [editingTechId, setEditingTechId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editBlocked, setEditBlocked] = useState(false);
  const [editActive, setEditActive] = useState(true);
  const [editPerms, setEditPerms] = useState<TechnicianPermissions>(DEFAULT_TECH_PERMISSIONS);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, string>>({});

  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [downloadingSetupZip, setDownloadingSetupZip] = useState(false);
  const [customShareUrl, setCustomShareUrl] = useState(() =>
    resolveShareableAppUrl(
      typeof window !== 'undefined' ? window.location.origin : '',
      networkInfo
    )
  );
  const [whatsappInviteTarget, setWhatsappInviteTarget] = useState<{
    name: string;
    code: string;
    phone: string;
    password?: string;
    message: string;
  } | null>(null);
  const [copiedInviteMsg, setCopiedInviteMsg] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialFocus === 'technicians' && techSectionRef.current) {
      techSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [initialFocus]);

  const handleAutoDetectPrinters = async () => {
    setError(null);
    setNotice(null);
    const hasNarrowScreen =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;
    const detectedLabelPrinter: LabelPrinterType = 'Termal';
    const detectedLabelName = hasNarrowScreen
      ? 'Otomatik Tanımlı Bluetooth Termal Etiket Yazıcısı'
      : 'Otomatik Tanımlı Termal Barkod Yazıcısı';
    const detectedFormPrinter: FormPrinterType = 'Normal A4';
    const detectedFormName = 'Otomatik Tanımlı A4 Belge / PDF Yazıcısı';
    const detectedMode: FormPrintMode = 'two-part-a4';

    setLabelPrinter(detectedLabelPrinter);
    setLabelPrinterName(detectedLabelName);
    setFormPrinter(detectedFormPrinter);
    setFormPrinterName(detectedFormName);
    setFormPrintMode(detectedMode);

    try {
      const updated = await updateSettingsApi({
        labelPrinter: detectedLabelPrinter,
        labelPrinterName: detectedLabelName,
        formPrinter: detectedFormPrinter,
        formPrinterName: detectedFormName,
        formPrintMode: detectedMode,
      });
      onSnapshotChange(updated);
      setNotice(
        'Yazıcılar cihazınıza göre otomatik tanımlandı ve kaydedildi (Etiket: Termal · Belge: 2 Parça / Yarım A4).'
      );
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSettingsApi({
        labelPrinter,
        labelPrinterName: labelPrinterName.trim(),
        formPrinter,
        formPrinterName: formPrinterName.trim(),
        formPrintMode,
        labelSize,
        labelConfig,
        ...(canEditFees
          ? {
              dailyWaitingFee: Number(dailyWaitingFee || 0),
              faultDetectionFee: Number(faultDetectionFee || 0),
            }
          : {}),
        ...(isPatron
          ? {
              patronControlsPriceVisibility: patronPriceLock,
              remotePatronOnlyLock,
              whatsappTemplate: whatsappTemplate.trim() || DEFAULT_WHATSAPP_TEMPLATE,
              kabulFormTitle: kabulFormTitle.trim() || DEFAULT_KABUL_FORM_TITLE,
              kabulFormClauses: kabulFormClauses.map((c) => c.trim()).filter(Boolean),
              kayipFormTitle: kayipFormTitle.trim() || DEFAULT_KAYIP_FORM_TITLE,
              kayipFormClauses: kayipFormClauses.map((c) => c.trim()).filter(Boolean),
              backupPhoneAuto,
              backupPcAuto,
              backupCloudAuto,
            }
          : {}),
      });
      onSnapshotChange(updated);
      setNotice('Tüm ayarlar, formlar ve mesaj şablonları kalıcı olarak kaydedildi.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const getEffectiveShareUrl = () => {
    const trimmed = customShareUrl.trim().replace(/\/+$/, '');
    if (trimmed) return trimmed;
    return resolveShareableAppUrl(
      typeof window !== 'undefined' ? window.location.origin : '',
      networkInfo
    );
  };

  const openTechnicianWhatsAppInvite = (techInfo: {
    name: string;
    code: string;
    phone: string;
    password?: string;
  }) => {
    const appUrl = getEffectiveShareUrl();
    const message = buildTechnicianInviteMessage({
      name: techInfo.name,
      code: techInfo.code,
      password: techInfo.password,
      appUrl,
    });
    setCopiedInviteMsg(false);
    setWhatsappInviteTarget({ ...techInfo, message });
  };

  const handleAddTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const createdName = techName.trim();
    const createdCode = techCode.trim().toUpperCase();
    const createdPhone = techPhone.trim();
    const createdPassword = techPassword;
    try {
      const updated = await addTechnicianApi({
        name: createdName,
        code: createdCode,
        phone: createdPhone,
        password: createdPassword,
        permissions: techPerms,
      });
      onSnapshotChange(updated);
      setTechName('');
      setTechCode('');
      setTechPhone('');
      setTechPassword('');
      setTechPerms(DEFAULT_TECH_PERMISSIONS);
      setNotice(
        createdPhone
          ? 'Yeni teknisyen kaydedildi ve WhatsApp bağlantı linki gönderim penceresi hazırlandı.'
          : 'Yeni teknisyen ve yetkileri kaydedildi.'
      );
      openTechnicianWhatsAppInvite({
        name: createdName,
        code: createdCode,
        phone: createdPhone,
        password: createdPassword,
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const startEditingTechnician = (tech: Technician) => {
    if (editingTechId === tech.id) {
      setEditingTechId(null);
      return;
    }
    setEditingTechId(tech.id);
    setEditName(tech.name);
    setEditCode(tech.code);
    setEditPhone(tech.phone || '');
    setEditNewPassword('');
    setEditBlocked(Boolean(tech.blocked));
    setEditActive(tech.active);
    setEditPerms({ ...tech.permissions });
  };

  const handleSaveTechnicianEdit = async (techId: string) => {
    setError(null);
    setNotice(null);
    try {
      const updated = await updateTechnicianApi(techId, {
        name: editName.trim(),
        code: editCode.trim().toUpperCase(),
        phone: editPhone.trim(),
        ...(editNewPassword.trim() ? { password: editNewPassword.trim() } : {}),
        permissions: editPerms,
        active: editActive,
        blocked: editBlocked,
      });
      onSnapshotChange(updated);
      if (editNewPassword.trim()) {
        setRevealedPasswords((prev) => ({ ...prev, [techId]: editNewPassword.trim() }));
      }
      setEditNewPassword('');
      setEditingTechId(null);
      setNotice('Teknisyen bilgileri, şifresi ve yetkileri güncellendi.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRevealTechPassword = async (techId: string) => {
    setError(null);
    try {
      const res = await revealTechnicianPasswordApi(techId);
      onSnapshotChange(res.snapshot);
      setRevealedPasswords((prev) => ({ ...prev, [techId]: res.password }));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateAndDownloadBackup = async (target: 'local' | 'pc' | 'cloud') => {
    setError(null);
    setNotice(null);
    try {
      const res = await createBackupApi(target);
      onSnapshotChange(res.snapshot);
      const blob = await downloadBackupBlob(res.entry.filename);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.entry.filename;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Yedek dosyası oluşturuldu ve indirildi: ${res.entry.filename}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRestoreFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const updated = await restoreBackupByJsonApi(parsed);
      onSnapshotChange(updated);
      setNotice('Yedek dosyası başarıyla geri yüklendi.');
    } catch (err) {
      setError((err as Error).message || 'Yedek geri yüklenemedi.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRestoreServerBackup = async (filename: string) => {
    setError(null);
    setNotice(null);
    try {
      const updated = await restoreBackupByFilenameApi(filename);
      onSnapshotChange(updated);
      setNotice(`Kayıtlı yedek geri yüklendi: ${filename}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const handleDownloadSetupZip = async () => {
    setError(null);
    setNotice(null);
    setDownloadingSetupZip(true);
    try {
      const blob = await downloadWindowsSetupZipBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Eyupogullari-Motorsiklet-Kurulum.zip';
      a.click();
      URL.revokeObjectURL(url);
      setNotice(
        'Windows Kurulum Paketi (.zip) indirildi. Klasöre çıkarıp "kurulum\\1-KURULUM-VE-BASLAT.bat" dosyasını Yönetici olarak çalıştırın.'
      );
    } catch (err) {
      setError((err as Error).message || 'Kurulum paketi indirilemedi.');
    } finally {
      setDownloadingSetupZip(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <form onSubmit={handleSaveSettings} className="space-y-4">
        {/* 1. Yazıcı Seçimi + Otomatik Tanımla */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Yazıcı Seçimi (Etiket ve A4 Belge Ayrı)
                </h3>
                <p className="text-xs text-slate-500">
                  Barkod etiket yazıcısı ile A4/Termal belge yazıcısını ayrı ayrı tanımlayın
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleAutoDetectPrinters()}
              className="min-h-[40px] px-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              Yazıcıları Otomatik Tanımla
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label htmlFor="label-printer" className="block text-xs font-extrabold text-slate-800">
                  1) Etiket Barkod Yazıcısı
                </label>
                <select
                  id="label-printer"
                  value={labelPrinter}
                  onChange={(e) => setLabelPrinter(e.target.value as LabelPrinterType)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Otomatik Algıla">Otomatik Algıla</option>
                  <option value="Termal">Termal</option>
                  <option value="Lazer">Lazer</option>
                  <option value="Mürekkep Püskürtmeli">Mürekkep Püskürtmeli</option>
                </select>
                <input
                  type="text"
                  aria-label="Etiket yazıcı cihaz adı"
                  value={labelPrinterName}
                  onChange={(e) => setLabelPrinterName(e.target.value)}
                  placeholder="Yazıcı adı (Örn: Xprinter XP-365B)"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs bg-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label htmlFor="form-printer" className="block text-xs font-extrabold text-slate-800">
                  2) Belge / Servis Formu Yazıcısı (A4 veya 80mm)
                </label>
                <select
                  id="form-printer"
                  value={formPrinter}
                  onChange={(e) => setFormPrinter(e.target.value as FormPrinterType)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Otomatik Algıla">Otomatik Algıla</option>
                  <option value="Normal A4">Normal A4</option>
                  <option value="Termal 80mm">Termal 80mm</option>
                </select>
                <input
                  type="text"
                  aria-label="Form yazıcı cihaz adı"
                  value={formPrinterName}
                  onChange={(e) => setFormPrinterName(e.target.value)}
                  placeholder="Yazıcı adı (Örn: HP LaserJet A4)"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs bg-white"
                />

                <div>
                  <label htmlFor="form-print-mode" className="block text-[11px] font-bold text-slate-700 mb-1">
                    Varsayılan Kabul Formu Düzeni
                  </label>
                  <select
                    id="form-print-mode"
                    value={formPrintMode}
                    onChange={(e) => setFormPrintMode(e.target.value as FormPrintMode)}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="two-part-a4">2 Parça / Yarım A4 (Müşteri + Servis)</option>
                    <option value="full-a4">Tek Tam A4</option>
                    <option value="thermal-80mm">Termal 80mm Rulo</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="label-size" className="block text-xs font-bold text-slate-800 mb-1">
                  Etiket Boyutu (Otomatik Uyarlama)
                </label>
                <select
                  id="label-size"
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value as LabelSizeType)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="50x30">50x30 mm (Standart)</option>
                  <option value="40x20">40x20 mm (Küçük)</option>
                  <option value="60x40">60x40 mm (Orta)</option>
                  <option value="80x50">80x50 mm (Geniş)</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-4">
              <div className="text-center">
                <div className="text-xs font-bold text-slate-600 mb-2">
                  Canlı Etiket Önizleme ({labelSize} mm)
                </div>
                <BarcodeLabel
                  partName="Fren Balatası"
                  barcode="8691234567890"
                  compatibleModels="Honda PCX 125/150, Activa 125, NMAX 155."
                  labelSize={labelSize}
                  labelConfig={labelConfig}
                  category="MOTOR"
                  subcategory="Fren & Balata"
                  salePrice={460}
                  canSeePrices={user.canSeePrices}
                  previewScale={0.95}
                />
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800">
                    Etiket İçeriğini Düzenle
                  </span>
                  <button
                    type="button"
                    onClick={() => setLabelConfig({ ...DEFAULT_LABEL_CONFIG })}
                    className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                  >
                    Varsayılana Sıfırla
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="label-brand-title"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Üst Marka Başlığı
                    </label>
                    <input
                      id="label-brand-title"
                      type="text"
                      maxLength={40}
                      value={labelConfig.brandTitle}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({ ...prev, brandTitle: e.target.value }))
                      }
                      placeholder="EYÜPOĞULLARI"
                      className="w-full min-h-[36px] px-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="label-footer-prefix"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Uyumlu Model Öneki
                    </label>
                    <input
                      id="label-footer-prefix"
                      type="text"
                      maxLength={24}
                      value={labelConfig.footerPrefix}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({ ...prev, footerPrefix: e.target.value }))
                      }
                      placeholder="Uyumlu:"
                      className="w-full min-h-[36px] px-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="label-custom-note"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Etiket Alt Ek Notu (Opsiyonel)
                    </label>
                    <input
                      id="label-custom-note"
                      type="text"
                      maxLength={60}
                      value={labelConfig.customNote}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({ ...prev, customNote: e.target.value }))
                      }
                      placeholder="Örn: Raf A-3 · Orjinal Yedek Parça"
                      className="w-full min-h-[36px] px-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="label-font-scale"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Yazı Boyutu Ölçeği ({Math.round(labelConfig.fontScale * 100)}%)
                    </label>
                    <select
                      id="label-font-scale"
                      value={String(labelConfig.fontScale)}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({
                          ...prev,
                          fontScale: Number(e.target.value) || 1,
                        }))
                      }
                      className="w-full min-h-[36px] px-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="0.85">Küçük (%85)</option>
                      <option value="1">Normal (%100)</option>
                      <option value="1.15">Büyük (%115)</option>
                      <option value="1.25">Çok Büyük (%125)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={labelConfig.showBrandTitle}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({ ...prev, showBrandTitle: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    <span>Marka Başlığı</span>
                  </label>
                  <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={labelConfig.showCategory}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({ ...prev, showCategory: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    <span>Kategori / Alt Bölüm</span>
                  </label>
                  <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={labelConfig.showCompatibleModels}
                      onChange={(e) =>
                        setLabelConfig((prev) => ({
                          ...prev,
                          showCompatibleModels: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    <span>Uyumlu Modeller</span>
                  </label>
                  {user.canSeePrices && (
                    <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 cursor-pointer font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={labelConfig.showPrice}
                        onChange={(e) =>
                          setLabelConfig((prev) => ({ ...prev, showPrice: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#1D4ED8]"
                      />
                      <span>Satış Fiyatı</span>
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Ücretler — Görsel 9 */}
        {canEditFees && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Ücretler</h3>
                <p className="text-xs text-slate-500">Servis ücretlerini tanımlayın</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="daily-waiting-fee" className="block text-xs font-bold text-slate-800 mb-1">
                  Günlük Bekleme Ücreti (Yer İşgal Bedeli)
                </label>
                <div className="relative">
                  <input
                    id="daily-waiting-fee"
                    type="number"
                    min={0}
                    step="0.01"
                    value={dailyWaitingFee}
                    onChange={(e) => setDailyWaitingFee(e.target.value)}
                    className="w-full min-h-[42px] px-3 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-500">
                    TL
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Bildirim sonrası teslim alınmayan her gün için uygulanan ücret
                </p>
              </div>

              <div>
                <label htmlFor="fault-detection-fee" className="block text-xs font-bold text-slate-800 mb-1">
                  Arıza Tespit Ücreti
                </label>
                <div className="relative">
                  <input
                    id="fault-detection-fee"
                    type="number"
                    min={0}
                    step="0.01"
                    value={faultDetectionFee}
                    onChange={(e) => setFaultDetectionFee(e.target.value)}
                    className="w-full min-h-[42px] px-3 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-500">
                    TL
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Arıza tespit işlemi için alınan sabit ücret
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 3. Patron WhatsApp & Yasal Form Maddeleri Düzenleyici */}
        {isPatron && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  WhatsApp Mesaj Şablonu & Yasal Form Maddeleri
                </h3>
                <p className="text-xs text-slate-500">
                  Müşteriye gönderilecek WhatsApp mesajını ve 1. / 2. form maddelerini serbestçe düzenleyin
                </p>
              </div>
            </div>

            {/* WhatsApp Şablonu */}
            <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="wa-template" className="text-xs font-extrabold text-slate-900">
                  WhatsApp Araç Tamamlandı Şablonu
                </label>
                <button
                  type="button"
                  onClick={() => setWhatsappTemplate(DEFAULT_WHATSAPP_TEMPLATE)}
                  className="text-[11px] font-bold text-emerald-700 hover:underline"
                >
                  Varsayılana Sıfırla
                </button>
              </div>
              <textarea
                id="wa-template"
                rows={3}
                value={whatsappTemplate}
                onChange={(e) => setWhatsappTemplate(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs bg-white"
              />
              <div className="text-[11px] text-slate-600">
                Kullanılabilir alanlar: <code className="font-mono-code">{'{MUSTERI_ADI}'}</code>,{' '}
                <code className="font-mono-code">{'{PLAKA}'}</code>,{' '}
                <code className="font-mono-code">{'{MODEL}'}</code>,{' '}
                <code className="font-mono-code">{'{TUTAR}'}</code>,{' '}
                <code className="font-mono-code">{'{TARIH}'}</code>
              </div>
            </div>

            {/* 1. Kabul Formu Maddeleri */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                  <FileText className="w-4 h-4 text-[#1D4ED8]" />
                  <span>1. Kabul Formu Başlığı ve Maddeleri</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setKabulFormTitle(DEFAULT_KABUL_FORM_TITLE);
                    setKabulFormClauses(DEFAULT_KABUL_FORM_CLAUSES);
                  }}
                  className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                >
                  Varsayılana Sıfırla
                </button>
              </div>
              <input
                type="text"
                aria-label="1. Kabul formu başlığı"
                value={kabulFormTitle}
                onChange={(e) => setKabulFormTitle(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              />
              <div className="space-y-2">
                {kabulFormClauses.map((clause, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={clause}
                      onChange={(e) =>
                        setKabulFormClauses((prev) =>
                          prev.map((c, i) => (i === idx ? e.target.value : c))
                        )
                      }
                      className="flex-1 p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      aria-label={`Madde ${idx + 1} sil`}
                      onClick={() =>
                        setKabulFormClauses((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="min-h-[36px] min-w-[36px] rounded-xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setKabulFormClauses((prev) => [...prev, `${prev.length + 1}. Yeni madde: `])
                }
                className="min-h-[36px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Kabul Formuna Madde Ekle
              </button>
            </div>

            {/* 2. Form Getirmedi Maddeleri */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                  <FileText className="w-4 h-4 text-slate-700" />
                  <span>2. Form Getirmedi (Kayıp Beyanı) Başlığı ve Maddeleri</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setKayipFormTitle(DEFAULT_KAYIP_FORM_TITLE);
                    setKayipFormClauses(DEFAULT_KAYIP_FORM_CLAUSES);
                  }}
                  className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                >
                  Varsayılana Sıfırla
                </button>
              </div>
              <input
                type="text"
                aria-label="2. Kayıp formu başlığı"
                value={kayipFormTitle}
                onChange={(e) => setKayipFormTitle(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              />
              <div className="space-y-2">
                {kayipFormClauses.map((clause, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={clause}
                      onChange={(e) =>
                        setKayipFormClauses((prev) =>
                          prev.map((c, i) => (i === idx ? e.target.value : c))
                        )
                      }
                      className="flex-1 p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      aria-label={`Kayıp maddesi ${idx + 1} sil`}
                      onClick={() =>
                        setKayipFormClauses((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="min-h-[36px] min-w-[36px] rounded-xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setKayipFormClauses((prev) => [...prev, `${prev.length + 1}. Yeni beyan maddesi: `])
                }
                className="min-h-[36px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Kayıp Formuna Madde Ekle
              </button>
            </div>
          </section>
        )}

        {/* Patron Fiyat Görünürlük Kilidi + Uzaktan Erişim Kilidi */}
        {isPatron && (
          <div className="space-y-3">
            <section className="bg-slate-200/75 rounded-2xl p-4 flex items-center justify-between gap-4 border border-slate-300">
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  Patron fiyat görünürlüğünü kontrol eder
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Açık: Fiyatları yalnızca patron görebilir. Kapalıysa yalnızca &ldquo;Fiyat Görsün&rdquo; yetkili teknisyenler satış fiyatını görebilir.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={patronPriceLock}
                aria-label="Patron fiyat görünürlüğünü kontrol eder"
                onClick={() => setPatronPriceLock((v) => !v)}
                className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
                  patronPriceLock ? 'bg-[#1D4ED8]' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                    patronPriceLock ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </section>

            <section className="bg-white rounded-2xl p-4 flex items-center justify-between gap-4 border border-slate-200">
              <div>
                <div className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#B91C1C]" />
                  Dükkan Dışı Erişimde Yalnızca Patron Kilidi
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Açık: Dükkan Wi-Fi ağı dışından (uzaktan) bağlanıldığında yalnızca Patron girişi kabul edilir; teknisyenler sadece dükkan içinden girebilir.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={remotePatronOnlyLock}
                aria-label="Dükkan dışı yalnızca patron erişimi"
                onClick={() => setRemotePatronOnlyLock((v) => !v)}
                className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
                  remotePatronOnlyLock ? 'bg-[#B91C1C]' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                    remotePatronOnlyLock ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </section>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Kaydediliyor...' : 'Ayarları, Formları ve Şablonu Kaydet'}
        </button>
      </form>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* 4. Teknisyen Ekle + Düzenle + Şifre Gör / Değiştir + Şifre Blokesi */}
      {isPatron && (
        <section
          ref={techSectionRef}
          className="bg-white rounded-2xl border-2 border-[#1D4ED8] p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Teknisyen Ekle, Düzenle & Yetkilendir
              </h3>
              <p className="text-xs text-slate-500">
                Teknisyen ekleyin, unutulan şifresini görün/değiştirin veya geçmişi silmeden şifre blokesi koyun
              </p>
            </div>
          </div>

          <form onSubmit={handleAddTechnician} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tech-name" className="block text-xs font-bold text-slate-800 mb-1">
                  Ad Soyad
                </label>
                <input
                  id="tech-name"
                  type="text"
                  required
                  value={techName}
                  onChange={(e) => setTechName(e.target.value)}
                  placeholder="Örn. Ahmet Yılmaz"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="tech-code" className="block text-xs font-bold text-slate-800 mb-1">
                  Teknisyen / Personel Kodu
                </label>
                <input
                  id="tech-code"
                  type="text"
                  required
                  value={techCode}
                  onChange={(e) => setTechCode(e.target.value.toUpperCase())}
                  placeholder="Örn. TEK01"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-code uppercase"
                />
              </div>

              <div>
                <label htmlFor="tech-phone" className="block text-xs font-bold text-slate-800 mb-1">
                  Telefon
                </label>
                <input
                  id="tech-phone"
                  type="tel"
                  value={techPhone}
                  onChange={(e) => setTechPhone(e.target.value)}
                  placeholder="+90 5__ ___ __ __"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="tech-password" className="block text-xs font-bold text-slate-800 mb-1">
                  Gizli Şifre
                </label>
                <div className="relative">
                  <input
                    id="tech-password"
                    type={showTechPass ? 'text' : 'password'}
                    required
                    value={techPassword}
                    onChange={(e) => setTechPassword(e.target.value)}
                    placeholder="En az 4 karakter"
                    className="w-full min-h-[42px] px-3 pr-10 rounded-xl border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    aria-label={showTechPass ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    onClick={() => setShowTechPass((v) => !v)}
                    className="absolute right-2 top-1.5 min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-500"
                  >
                    {showTechPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="text-sm font-extrabold text-slate-900">Yetkiler</div>
              <p className="text-xs text-slate-500 mb-2.5">
                Yetki verilmeyen özellikler teknisyen ekranında hiç yokmuş gibi tamamen gizlenir
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PERMISSION_ITEMS.map(({ key, label, highlightRed }) => (
                  <label
                    key={key}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer text-sm ${
                      highlightRed
                        ? 'border-red-300 bg-red-50/40 text-[#B91C1C] font-bold'
                        : 'border-slate-200 text-slate-800 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={techPerms[key]}
                        onChange={(e) =>
                          setTechPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#1D4ED8] rounded"
                      />
                      <span>{label}</span>
                    </div>
                    {highlightRed && <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm"
            >
              + Teknisyeni Kaydet
            </button>
          </form>

          {/* Kayıtlı Teknisyenler Listesi: Düzenle + Şifre Gör + Bloke Et */}
          {technicians.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h4 className="text-sm font-extrabold text-slate-900">
                Kayıtlı Teknisyenler ({technicians.length})
              </h4>
              <div className="space-y-3">
                {technicians.map((tech) => {
                  const isEditing = editingTechId === tech.id;
                  const revealedPass = revealedPasswords[tech.id];

                  return (
                    <div
                      key={tech.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{tech.name}</span>
                          <span className="font-mono-code text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                            {tech.code}
                          </span>
                          {tech.phone && (
                            <span className="text-xs text-slate-500 font-mono-code">
                              {tech.phone}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              tech.active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {tech.active ? 'Aktif' : 'Pasif'}
                          </span>
                          {tech.blocked && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-100 text-red-800">
                              Şifre Bloke
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              openTechnicianWhatsAppInvite({
                                name: tech.name,
                                code: tech.code,
                                phone: tech.phone || '',
                                password: revealedPass,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp Linki
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleRevealTechPassword(tech.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Şifreyi Gör
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void updateTechnicianApi(tech.id, {
                                blocked: !tech.blocked,
                              }).then(onSnapshotChange)
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                              tech.blocked
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            }`}
                          >
                            {tech.blocked ? 'Blokeyi Kaldır' : 'Şifreyi Bloke Et'}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEditingTechnician(tech)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold hover:bg-[#1E40AF] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            {isEditing ? 'Kapat' : 'Düzenle'}
                          </button>
                        </div>
                      </div>

                      {revealedPass && (
                        <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2">
                          <span>
                            Kayıtlı Şifre: <strong className="font-mono-code text-sm">{revealedPass}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPasswords((prev) => {
                                const next = { ...prev };
                                delete next[tech.id];
                                return next;
                              })
                            }
                            className="text-[11px] font-bold text-amber-800 hover:underline"
                          >
                            Gizle
                          </button>
                        </div>
                      )}

                      {isEditing && (
                        <div className="p-3.5 rounded-xl bg-white border border-blue-200 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Ad Soyad
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Teknisyen Kodu
                              </label>
                              <input
                                type="text"
                                value={editCode}
                                onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs font-mono-code uppercase"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Telefon
                              </label>
                              <input
                                type="tel"
                                value={editPhone}
                                onChange={(e) => setEditPhone(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Yeni Şifre (Boş bırakılırsa değişmez)
                              </label>
                              <input
                                type="text"
                                value={editNewPassword}
                                onChange={(e) => setEditNewPassword(e.target.value)}
                                placeholder="En az 4 karakter"
                                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3 text-xs">
                            <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editActive}
                                onChange={(e) => setEditActive(e.target.checked)}
                                className="accent-[#16A34A]"
                              />
                              Hesap Aktif (Pasif yapılırsa geçmiş silinmeden kapanır)
                            </label>
                            <label className="inline-flex items-center gap-1.5 font-bold text-red-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editBlocked}
                                onChange={(e) => setEditBlocked(e.target.checked)}
                                className="accent-[#B91C1C]"
                              />
                              Şifre Blokesi (Ara verdi / giriş engelli)
                            </label>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {PERMISSION_ITEMS.map(({ key, label }) => (
                              <label
                                key={key}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={editPerms[key]}
                                  onChange={(e) =>
                                    setEditPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                                  }
                                  className="accent-[#1D4ED8]"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTechId(null)}
                              className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-bold text-slate-700"
                            >
                              İptal
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveTechnicianEdit(tech.id)}
                              className="min-h-[36px] px-4 rounded-lg bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D]"
                            >
                              Değişiklikleri Kaydet
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. Windows Setup Paketi + Wi-Fi Dükkan Ağı Çoklu Cihaz Bağlantısı */}
      {isPatron && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  PC Kurulum Paketi (Setup) · Telefon / Tablet Bağlantısı
                </h3>
                <p className="text-xs text-slate-500">
                  Programı kendi bilgisayarınıza kalıcı kurun veya dükkandaki telefon/tabletlere bağlantı adresi gönderin
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={downloadingSetupZip}
              onClick={() => void handleDownloadSetupZip()}
              className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60 shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloadingSetupZip
                ? 'Paket Hazırlanıyor...'
                : 'Windows Setup Paketi İndir (.zip)'}
            </button>
          </div>

          {/* Teknisyenlere Gönderilecek Aktif Bağlantı Adresi */}
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
            <label
              htmlFor="share-app-url"
              className="block text-xs font-extrabold text-emerald-950"
            >
              Telefon ve Tabletlerin Bağlanacağı Aktif Adres (WhatsApp Linkine Otomatik Eklenir)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="share-app-url"
                type="url"
                value={customShareUrl}
                onChange={(e) => setCustomShareUrl(e.target.value)}
                placeholder="http://192.168.1.45:3000"
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-emerald-300 bg-white font-mono-code text-xs font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => void handleCopyUrl(getEffectiveShareUrl())}
                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedUrl === getEffectiveShareUrl() ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Bağlantıyı Kopyala
                  </>
                )}
              </button>
            </div>
          </div>

          {networkInfo && networkInfo.localUrls.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600">
                Algılanan Dükkan İçi Wi-Fi Ağ Adresleri:
              </div>
              {networkInfo.localUrls.map((url) => (
                <div
                  key={url}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <span className="font-mono-code text-xs font-bold text-slate-900 truncate">
                    {url}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCustomShareUrl(url)}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-bold text-[#1E3A8A] hover:bg-blue-100"
                    >
                      Paylaşım Adresi Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(url)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                    >
                      {copiedUrl === url ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Kopyala
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs text-slate-800 space-y-1.5">
            <div className="font-extrabold text-[#1E3A8A]">
              Ana Bilgisayara Kurulum Adımları (Tek Seferlik)
            </div>
            <p>
              1) Yukarıdaki <strong>Windows Setup Paketi İndir (.zip)</strong> butonuyla arşivi indirin ve kalıcı bir klasöre çıkarın (ör. <code className="font-mono-code">C:\EyupogullariServis</code>).
            </p>
            <p>
              2) Klasör içindeki <strong>kurulum\1-KURULUM-VE-BASLAT.bat</strong> dosyasına sağ tıklayıp{' '}
              <strong>Yönetici olarak çalıştır</strong> seçin. Masaüstü uygulama kısayolu, güvenlik duvarı (Port 3000) ve{' '}
              Windows açılışında siyah pencere açmadan <strong>7/24 arka plan servisi</strong> otomatik kurulur.
            </p>
            <p className="text-[11px] text-slate-600">
              İpucu: Telefonların bağlantısı kesilmemesi için ana bilgisayarda Windows Güç Ayarlarından{' '}
              <strong>Bilgisayarı uyku moduna geçir: Hiçbir zaman</strong> seçin. PC&apos;de{' '}
              <strong>ESC</strong> tuşu programı güvenle kapatır.
            </p>
          </div>
        </section>
      )}

      {/* 6. YEDEKLEME & KALICI DOSYA GÜVENCESİ — Görsel 5 Alt Panel */}
      {isPatron && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-[#1D4ED8]" />
              <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wide">
                Yedekleme & Kalıcı Dosya
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Son yedek:{' '}
              {settings.lastBackupAt
                ? new Date(settings.lastBackupAt).toLocaleString('tr-TR')
                : 'Henüz yok'}
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-[#1D4ED8]" />
                <div>
                  <div className="text-sm font-bold text-slate-900">Telefon Yedekle</div>
                  <div className="text-xs text-slate-500">Cihazda yerel yedek dosyası oluştur</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCreateAndDownloadBackup('local')}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] text-xs font-bold hover:bg-blue-100"
                >
                  Yedek Al
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={backupPhoneAuto}
                  aria-label="Telefon otomatik yedek"
                  onClick={() => setBackupPhoneAuto((v) => !v)}
                  className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                    backupPhoneAuto ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                      backupPhoneAuto ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Laptop className="w-5 h-5 text-[#1D4ED8]" />
                <div>
                  <div className="text-sm font-bold text-slate-900">Ana Bilgisayar Yedekle</div>
                  <div className="text-xs text-slate-500">Kalıcı veritabanı dosyasına ve bilgisayara yedekle</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCreateAndDownloadBackup('pc')}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] text-xs font-bold hover:bg-blue-100"
                >
                  Yedek Al
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={backupPcAuto}
                  aria-label="Ana bilgisayar otomatik yedek"
                  onClick={() => setBackupPcAuto((v) => !v)}
                  className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                    backupPcAuto ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                      backupPcAuto ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Cloud className="w-5 h-5 text-[#1D4ED8]" />
                <div>
                  <div className="text-sm font-bold text-slate-900">Bulut Otomatik Yedekle</div>
                  <div className="text-xs text-slate-500">Günde 1 kez otomatik yedek güvencesi</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCreateAndDownloadBackup('cloud')}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] text-xs font-bold hover:bg-blue-100"
                >
                  Yedek Al
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={backupCloudAuto}
                  aria-label="Bulut otomatik yedek"
                  onClick={() => setBackupCloudAuto((v) => !v)}
                  className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                    backupCloudAuto ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                      backupCloudAuto ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleCreateAndDownloadBackup('pc')}
              className="min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Tam Yedek Dosyası İndir (.json)
            </button>

            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="min-h-[44px] rounded-xl border-2 border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 text-xs font-bold flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Yedek Dosyasından Geri Yükle
            </button>
          </div>

          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleRestoreFromFile}
          />

          {/* Sunucudaki Otomatik Kalıcı Yedek Geçmişi */}
          {backups.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4" />
                <span>Otomatik Kalıcı Yedek Kayıtları ({backups.length})</span>
              </div>
              <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {backups.slice(0, 8).map((b) => (
                  <div
                    key={b.filename}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-code font-semibold text-slate-800 truncate">
                        {b.filename}
                      </div>
                      <div className="text-slate-500">
                        {new Date(b.createdAt).toLocaleString('tr-TR')} ·{' '}
                        {Math.max(1, Math.round(b.sizeBytes / 1024))} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRestoreServerBackup(b.filename)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200 inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Geri Yükle
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {whatsappInviteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Teknisyen WhatsApp Bağlantı Linki"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-emerald-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-emerald-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Teknisyene Otomatik Bağlantı Linki Gönder
                  </h3>
                  <p className="text-xs text-slate-600">
                    {whatsappInviteTarget.name} ({whatsappInviteTarget.code}) ·{' '}
                    <span className="font-mono-code">
                      {whatsappInviteTarget.phone || 'Telefon kayıtlı değil'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappInviteTarget(null)}
                aria-label="Bağlantı gönderim penceresini kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {!whatsappInviteTarget.phone && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                  Bu teknisyende kayıtlı telefon numarası yok. WhatsApp&apos;ta alıcıyı kendiniz seçebilir veya teknisyeni düzenleyip telefon numarası ekleyebilirsiniz.
                </div>
              )}

              <div>
                <label
                  htmlFor="tech-wa-invite-msg"
                  className="block text-xs font-extrabold text-slate-800 mb-1.5"
                >
                  WhatsApp Bağlantı &amp; Giriş Mesajı (Düzenleyebilirsiniz)
                </label>
                <textarea
                  id="tech-wa-invite-msg"
                  rows={7}
                  value={whatsappInviteTarget.message}
                  onChange={(e) =>
                    setWhatsappInviteTarget((prev) =>
                      prev ? { ...prev, message: e.target.value } : null
                    )
                  }
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono-code leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWhatsappInviteTarget(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Kapat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(whatsappInviteTarget.message)
                      .then(() => setCopiedInviteMsg(true))
                      .catch(() => setCopiedInviteMsg(false));
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedInviteMsg ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedInviteMsg ? 'Mesaj Kopyalandı' : 'Mesajı Kopyala'}
                </button>
                <a
                  href={buildWhatsAppUrl(
                    whatsappInviteTarget.phone,
                    whatsappInviteTarget.message
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp&apos;tan Gönder
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
