import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderPlus,
  MinusCircle,
  Pencil,
  Percent,
  Plus,
  PlusCircle,
  Printer,
  RefreshCw,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppDataSnapshot,
  BulkStockImportMode,
  LabelTemplateConfig,
  PartCategory,
  StockImportRowInput,
  StockPart,
} from '../types/app';
import { DEFAULT_LABEL_CONFIG, generateNextPartBarcode } from '../utils/pricing';
import {
  addCategoryApi,
  addPartApi,
  addSubcategoryApi,
  adjustPartStockApi,
  bulkImportPartsApi,
  bulkRaisePartsApi,
  deleteCategoryApi,
  recordPartSearchApi,
  updatePartApi,
  updateSettingsApi,
} from '../utils/api';
import {
  exportBlankStockTemplateFile,
  exportStockToExcelFile,
  readStockExcelFile,
} from '../utils/stockExcel';
import {
  decodeBarcodeFromFile,
  detectCameraCapability,
  mapCameraErrorToTurkish,
  requestBackCameraStream,
  startLiveBarcodeScan,
} from '../utils/barcodeScanner';
import { BarcodeLabel } from './BarcodeLabel';
import { PendingApprovalsPanel } from './PendingApprovalsPanel';
import type { PrintPayload } from './PrintModal';

interface StockBarcodeScreenProps {
  snapshot: AppDataSnapshot;
  initialFocus?: string;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
  onPrint: (payload: PrintPayload) => void;
}

export const StockBarcodeScreen: React.FC<StockBarcodeScreenProps> = ({
  snapshot,
  initialFocus,
  onSnapshotChange,
  onPrint,
}) => {
  const { user, parts, categories, pendingEdits, settings } = snapshot;
  const isPatron = user.role === 'patron';
  const canManageStock = isPatron || user.permissions.manageStock;
  const canBulkRaise = isPatron || user.permissions.bulkPriceRaise;
  const canPrint = isPatron || user.permissions.printForms;
  const canEditLabel = isPatron || user.permissions.manageSettings;

  const categoryList = categories && categories.length > 0 ? categories : [];

  const [barcodeInput, setBarcodeInput] = useState(parts[0]?.barcode || '8691234567890');
  const [selectedPartId, setSelectedPartId] = useState<string>(parts[0]?.id || '');
  const [activeCategory, setActiveCategory] = useState<PartCategory>(
    categoryList[0]?.name || 'MOTOR'
  );
  const [activeSubcategory, setActiveSubcategory] = useState<string>('TÜMÜ');
  const [listSearch, setListSearch] = useState('');

  const [showAddPart, setShowAddPart] = useState(initialFocus === 'add-part');
  const [showBulkRaise, setShowBulkRaise] = useState(initialFocus === 'bulk-raise');
  const [showCategoryManager, setShowCategoryManager] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'lookup' | 'new-part'>('lookup');
  const [scannerMode, setScannerMode] = useState<'live' | 'capture-only'>('live');
  const [scannerMsg, setScannerMsg] = useState<string | null>(null);
  const [scannerHint, setScannerHint] = useState<string | null>(null);
  const [decodingPhoto, setDecodingPhoto] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Part state
  const [barcodeMode, setBarcodeMode] = useState<'auto' | 'manual'>('auto');
  const [newBarcode, setNewBarcode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<PartCategory>(categoryList[0]?.name || 'MOTOR');
  const [newSubcat, setNewSubcat] = useState<string>('');
  const [newQty, setNewQty] = useState('5');
  const [newMinCritical, setNewMinCritical] = useState('3');
  const [newCost, setNewCost] = useState('');
  const [newSale, setNewSale] = useState('');
  const [newModels, setNewModels] = useState('');

  // Category / Subcategory manager state (Patron only)
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryInitialSub, setNewCategoryInitialSub] = useState('');
  const [subTargetCatId, setSubTargetCatId] = useState<string>(categoryList[0]?.id || '');
  const [newSubName, setNewSubName] = useState('');

  // Quick Edit Part Modal state (via Edit icon or Double Click)
  const [editingPart, setEditingPart] = useState<StockPart | null>(null);
  const [editBarcode, setEditBarcode] = useState('');
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState<PartCategory>('MOTOR');
  const [editSubcat, setEditSubcat] = useState('');
  const [editQty, setEditQty] = useState('0');
  const [editMinCritical, setEditMinCritical] = useState('3');
  const [editCost, setEditCost] = useState('0');
  const [editSale, setEditSale] = useState('0');
  const [editModels, setEditModels] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Bulk Raise state
  const [raiseCat, setRaiseCat] = useState<PartCategory | 'TÜMÜ'>('TÜMÜ');
  const [raiseMode, setRaiseMode] = useState<'percent' | 'fixed'>('percent');
  const [raiseValue, setRaiseValue] = useState('10');

  // Etiket Düzenleme Modalı state
  const [showLabelEditor, setShowLabelEditor] = useState(false);
  const [draftLabelConfig, setDraftLabelConfig] = useState<LabelTemplateConfig>({
    ...DEFAULT_LABEL_CONFIG,
    ...(settings.labelConfig || {}),
  });
  const [savingLabelConfig, setSavingLabelConfig] = useState(false);

  // Excel Toplu Stok Yükleme Modalı state
  const [showBulkExcelModal, setShowBulkExcelModal] = useState(false);
  const [excelFileName, setExcelFileName] = useState('');
  const [excelMode, setExcelMode] = useState<BulkStockImportMode>('upsert');
  const [excelParsedRows, setExcelParsedRows] = useState<StockImportRowInput[]>([]);
  const [excelParseErrors, setExcelParseErrors] = useState<string[]>([]);
  const [importingExcel, setImportingExcel] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopScanFnRef = useRef<(() => void) | null>(null);
  const barcodeCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const excelFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialFocus === 'add-part' && canManageStock) setShowAddPart(true);
    if (initialFocus === 'bulk-raise' && canBulkRaise) setShowBulkRaise(true);
  }, [initialFocus, canManageStock, canBulkRaise]);

  useEffect(() => {
    if (showAddPart && barcodeMode === 'auto' && !newBarcode) {
      setNewBarcode(generateNextPartBarcode(parts));
    }
  }, [showAddPart, barcodeMode, newBarcode, parts]);

  useEffect(() => {
    if (!categoryList.some((c) => c.name === activeCategory) && categoryList[0]) {
      setActiveCategory(categoryList[0].name);
      setActiveSubcategory('TÜMÜ');
    }
    if (!categoryList.some((c) => c.id === subTargetCatId) && categoryList[0]) {
      setSubTargetCatId(categoryList[0].id);
    }
  }, [categoryList, activeCategory, subTargetCatId]);

  const stopScanner = () => {
    if (stopScanFnRef.current) {
      try {
        stopScanFnRef.current();
      } catch {
        // ignore
      }
      stopScanFnRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLiveStream(null);
  };

  useEffect(() => () => stopScanner(), []);

  const activeCategoryObj = categoryList.find((c) => c.name === activeCategory);
  const activeSubcategories = activeCategoryObj?.subcategories || [];

  const matchedPart =
    parts.find((p) => p.barcode === barcodeInput.trim()) ||
    parts.find((p) => p.id === selectedPartId) ||
    null;

  const filteredParts = parts.filter((p) => {
    const matchesCat = p.category === activeCategory;
    if (!matchesCat) return false;
    const matchesSub =
      activeSubcategory === 'TÜMÜ' || (p.subcategory || '') === activeSubcategory;
    if (!matchesSub) return false;
    if (!listSearch.trim()) return true;
    const q = listSearch.toLocaleLowerCase('tr-TR');
    return (
      p.name.toLocaleLowerCase('tr-TR').includes(q) ||
      p.barcode.includes(q) ||
      (p.subcategory || '').toLocaleLowerCase('tr-TR').includes(q) ||
      p.compatibleModels.toLocaleLowerCase('tr-TR').includes(q)
    );
  });

  const openEditModal = (part: StockPart) => {
    if (!canManageStock) return;
    setError(null);
    setEditingPart(part);
    setEditBarcode(part.barcode);
    setEditName(part.name);
    setEditCat(part.category);
    setEditSubcat(part.subcategory || '');
    setEditQty(String(part.quantity));
    setEditMinCritical(String(part.minCritical));
    setEditCost(String(part.costPrice ?? 0));
    setEditSale(String(part.salePrice ?? 0));
    setEditModels(part.compatibleModels);
  };

  const handleSavePartEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPart) return;
    setError(null);
    setSavingEdit(true);
    try {
      const result = await updatePartApi(editingPart.id, {
        barcode: editBarcode.trim(),
        name: editName.trim(),
        category: editCat,
        subcategory: editSubcat.trim(),
        quantity: Number(editQty || 0),
        minCritical: Number(editMinCritical || 0),
        ...(isPatron ? { costPrice: Number(editCost || 0) } : {}),
        ...(user.canSeePrices ? { salePrice: Number(editSale || 0) } : {}),
        compatibleModels: editModels.trim(),
      });
      onSnapshotChange(result.snapshot);
      setEditingPart(null);
      setNotice(
        result.mode === 'pending_approval'
          ? 'Parça değişiklik talebiniz Patron onayına gönderildi.'
          : 'Parça bilgileri güncellendi.'
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleBarcodeLookup = async (code: string) => {
    setBarcodeInput(code);
    const found = parts.find(
      (p) =>
        p.barcode === code.trim() ||
        p.name.toLocaleLowerCase('tr-TR').includes(code.trim().toLocaleLowerCase('tr-TR'))
    );
    if (found) {
      setSelectedPartId(found.id);
      setActiveCategory(found.category);
      setActiveSubcategory('TÜMÜ');
    }
    try {
      const updated = await recordPartSearchApi(code.trim());
      onSnapshotChange(updated);
    } catch {
      // non-blocking
    }
  };

  const handleAdjust = async (part: StockPart, delta: 1 | -1) => {
    setError(null);
    try {
      const updated = await adjustPartStockApi(part.id, delta);
      onSnapshotChange(updated);
      setNotice(`${part.name} stoğu ${delta > 0 ? '1 artırıldı' : '1 düşüldü'}.`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const updated = await addCategoryApi({
        name: newCategoryName.trim(),
        initialSubcategory: newCategoryInitialSub.trim() || undefined,
      });
      onSnapshotChange(updated);
      const addedName = newCategoryName.trim().toLocaleUpperCase('tr-TR');
      setActiveCategory(addedName);
      setActiveSubcategory('TÜMÜ');
      setNewCategoryName('');
      setNewCategoryInitialSub('');
      setNotice(`"${addedName}" kategorisi eklendi.`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTargetCatId) return;
    setError(null);
    try {
      const updated = await addSubcategoryApi(subTargetCatId, newSubName.trim());
      onSnapshotChange(updated);
      const cat = updated.categories.find((c) => c.id === subTargetCatId);
      if (cat) {
        setActiveCategory(cat.name);
        setActiveSubcategory(newSubName.trim());
      }
      setNewSubName('');
      setNotice('Yeni alt bölüm eklendi.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    setError(null);
    try {
      const updated = await deleteCategoryApi(catId);
      onSnapshotChange(updated);
      setNotice('Kategori silindi.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddPart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const effectiveBarcode =
      barcodeMode === 'auto'
        ? newBarcode.trim() || generateNextPartBarcode(parts)
        : newBarcode.trim();
    try {
      const updated = await addPartApi({
        barcode: effectiveBarcode,
        autoBarcode: barcodeMode === 'auto',
        name: newName.trim(),
        category: newCat,
        subcategory: newSubcat.trim() || undefined,
        quantity: Number(newQty || 0),
        minCritical: Number(newMinCritical || 3),
        costPrice: Number(newCost || 0),
        salePrice: Number(newSale || 0),
        compatibleModels: newModels.trim(),
      });
      onSnapshotChange(updated);
      setBarcodeInput(effectiveBarcode);
      setActiveCategory(newCat);
      setActiveSubcategory('TÜMÜ');
      setShowAddPart(false);
      setBarcodeMode('auto');
      setNewBarcode('');
      setNewName('');
      setNewSubcat('');
      setNewCost('');
      setNewSale('');
      setNewModels('');
      setNotice('Yeni parça stoka eklendi.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleBulkRaise = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const updated = await bulkRaisePartsApi({
        category: raiseCat,
        mode: raiseMode,
        value: Number(raiseValue || 0),
      });
      onSnapshotChange(updated);
      setShowBulkRaise(false);
      setNotice('Toplu zam başarıyla uygulandı.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openLabelEditorModal = () => {
    setDraftLabelConfig({
      ...DEFAULT_LABEL_CONFIG,
      ...(settings.labelConfig || {}),
    });
    setShowLabelEditor(true);
  };

  const handleSaveLabelConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLabelConfig(true);
    setError(null);
    try {
      const updated = await updateSettingsApi({
        labelConfig: draftLabelConfig,
      });
      onSnapshotChange(updated);
      setShowLabelEditor(false);
      setNotice('Barkod etiket şablonu güncellendi ve kaydedildi.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingLabelConfig(false);
    }
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setExcelFileName(file.name);
    try {
      const parsed = await readStockExcelFile(file);
      setExcelParsedRows(parsed.validRows);
      setExcelParseErrors(parsed.errors);
    } catch (err) {
      setExcelParsedRows([]);
      setExcelParseErrors([
        (err as Error).message || 'Excel dosyası okunamadı. Lütfen şablona uygun .xlsx seçin.',
      ]);
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmExcelImport = async () => {
    if (excelParsedRows.length === 0) return;
    setImportingExcel(true);
    setError(null);
    try {
      const res = await bulkImportPartsApi({
        rows: excelParsedRows,
        mode: excelMode,
      });
      onSnapshotChange(res.snapshot);
      setShowBulkExcelModal(false);
      setExcelParsedRows([]);
      setExcelParseErrors([]);
      setExcelFileName('');
      const newCatText =
        res.createdCategories.length > 0
          ? ` (Yeni kategori: ${res.createdCategories.join(', ')})`
          : '';
      setNotice(
        `Excel stok yüklemesi tamamlandı: ${res.addedCount} yeni parça eklendi, ${res.updatedCount} parça güncellendi${newCatText}.`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setImportingExcel(false);
    }
  };

  const applyScannedBarcode = async (code: string, target: 'lookup' | 'new-part') => {
    if (target === 'new-part') {
      setBarcodeMode('manual');
      setNewBarcode(code);
      setNotice(`Barkod kameradan okundu ve yeni parça alanına aktarıldı: ${code}`);
    } else {
      await handleBarcodeLookup(code);
      const exactMatch = parts.find((p) => p.barcode === code.trim());
      setNotice(
        exactMatch
          ? `Barkod okundu: ${exactMatch.name} (${code})`
          : `Barkod okundu (${code}). Stokta eşleşen parça bulunamadı; yeni parça olarak ekleyebilirsiniz.`
      );
    }
    stopScanner();
    setScannerOpen(false);
  };

  useEffect(() => {
    if (!scannerOpen || scannerMode !== 'live' || !liveStream || !videoRef.current) {
      return;
    }
    const stop = startLiveBarcodeScan(liveStream, videoRef.current, (detectedCode) => {
      void applyScannedBarcode(detectedCode, scannerTarget);
    });
    stopScanFnRef.current = stop;
    return () => {
      stop();
      if (stopScanFnRef.current === stop) {
        stopScanFnRef.current = null;
      }
    };
  }, [scannerOpen, scannerMode, liveStream, scannerTarget]);

  const openCameraScanner = async (target: 'lookup' | 'new-part' = 'lookup') => {
    stopScanner();
    setScannerTarget(target);
    setScannerOpen(true);
    setError(null);

    const capability = detectCameraCapability();
    if (capability.mode === 'capture-only') {
      setScannerMode('capture-only');
      setScannerMsg(capability.headline);
      setScannerHint(capability.description);
      return;
    }

    setScannerMode('live');
    setScannerMsg('Kamera izni isteniyor, barkodu çerçeveye tutun...');
    setScannerHint('Otomatik okumazsa aşağıdaki "Fotoğraf Çek & Barkod Oku" butonunu kullanabilirsiniz.');

    try {
      const stream = await requestBackCameraStream();
      streamRef.current = stream;
      setLiveStream(stream);
      setScannerMsg('Kamerayı barkoda yaklaştırın...');
    } catch (err) {
      const errInfo = err as { name?: string; message?: string };
      setScannerMode('capture-only');
      setScannerMsg('Canlı kamera açılamadı — Fotoğraf ile okutabilirsiniz');
      setScannerHint(
        mapCameraErrorToTurkish(errInfo?.name || errInfo?.message || '', window.isSecureContext)
      );
    }
  };

  const handleBarcodeImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDecodingPhoto(true);
    setScannerMsg('Fotoğraftaki barkod okunuyor...');
    try {
      const decoded = await decodeBarcodeFromFile(file);
      if (!decoded) {
        setScannerMsg('Fotoğrafta barkod okunamadı');
        setScannerHint(
          'Barkodu daha net, gölgesiz ve yatay/yakın kadrajda tekrar çekin veya barkod numarasını kutuya yazın.'
        );
        return;
      }
      await applyScannedBarcode(decoded, scannerTarget);
    } catch {
      setScannerMsg('Fotoğraf işlenemedi');
      setScannerHint('Lütfen daha net bir barkod fotoğrafı seçin veya kodu manuel yazın.');
    } finally {
      setDecodingPhoto(false);
    }
  };

  const newPartSuboptions =
    categoryList.find((c) => c.name === newCat)?.subcategories || [];
  const editPartSuboptions =
    categoryList.find((c) => c.name === editCat)?.subcategories || [];

  return (
    <div className="space-y-4">
      <PendingApprovalsPanel
        pendingEdits={pendingEdits}
        role={user.role}
        filterType="part"
        onSnapshotChange={onSnapshotChange}
      />

      {/* Yeşil Barkod Okut Kartı — Görsel 11 */}
      <div className="bg-[#16A34A] rounded-2xl p-4 sm:p-5 text-white shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ScanBarcode className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold">Barkod Okut</h2>
              <p className="text-xs text-emerald-50">
                Ürün barkodunu okut veya yazarak stok güncelle
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void openCameraScanner('lookup')}
            className="min-h-[42px] px-3.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-4 h-4" />
            Kamera Tara
          </button>
        </div>

        <div className="relative">
          <input
            type="text"
            aria-label="Barkodu okut veya yaz"
            value={barcodeInput}
            onChange={(e) => void handleBarcodeLookup(e.target.value)}
            placeholder="Barkodu okut veya yaz"
            className="w-full min-h-[46px] px-4 pr-11 rounded-xl bg-white text-slate-900 text-sm font-mono-code focus:outline-none focus:ring-2 focus:ring-emerald-200"
          />
          <ScanBarcode className="w-5 h-5 text-slate-500 absolute right-3.5 top-3" />
        </div>
      </div>

      {scannerOpen && (
        <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3 border border-slate-700 shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-extrabold text-emerald-300">
                {scannerMsg || 'Barkod Tarayıcı'}
              </div>
              {scannerHint && (
                <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  {scannerHint}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                stopScanner();
                setScannerOpen(false);
              }}
              className="min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-red-200 hover:text-white text-xs font-bold flex items-center gap-1 shrink-0"
            >
              <X className="w-4 h-4" /> Kapat
            </button>
          </div>

          {scannerMode === 'live' && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full rounded-xl max-h-60 bg-black object-cover"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={decodingPhoto}
              onClick={() => barcodeCaptureInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" />
              {decodingPhoto ? 'Okunuyor...' : 'Telefon Kamerası ile Barkod Çek & Oku'}
            </button>
            <button
              type="button"
              disabled={decodingPhoto}
              onClick={() => barcodeGalleryInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 disabled:opacity-60 text-slate-100 text-xs font-bold flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Galeriden Barkod Resmi Seç
            </button>
          </div>
        </div>
      )}

      <input
        ref={barcodeCaptureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleBarcodeImageUpload(e)}
      />
      <input
        ref={barcodeGalleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleBarcodeImageUpload(e)}
      />

      {/* Bulunan Ürün Kartı + +1 EKLE / -1 DÜŞ */}
      {matchedPart && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                <span className="text-base font-extrabold text-slate-900 truncate">
                  {matchedPart.name} bulundu
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                  {matchedPart.category}
                  {matchedPart.subcategory ? ` · ${matchedPart.subcategory}` : ''}
                </span>
              </div>
              <div className="text-sm text-slate-600 mt-1 tabular-nums">
                Stok: <strong>{matchedPart.quantity} adet</strong> · Barkod:{' '}
                <span className="font-mono-code">{matchedPart.barcode}</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Uyumlu: {matchedPart.compatibleModels}
              </div>
            </div>

            {user.canSeePrices && typeof matchedPart.salePrice === 'number' && (
              <div className="text-right shrink-0">
                <div className="text-xs text-slate-500">Güncel Fiyat</div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {matchedPart.salePrice.toLocaleString('tr-TR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  ₺
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleAdjust(matchedPart, 1)}
              className="min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
            >
              <PlusCircle className="w-4 h-4" /> + 1 EKLE
            </button>
            <button
              type="button"
              onClick={() => void handleAdjust(matchedPart, -1)}
              className="min-h-[46px] rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
            >
              <MinusCircle className="w-4 h-4 text-slate-500" /> 1 DÜŞ
            </button>
          </div>

          {canPrint && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-left">
                <div className="text-sm font-bold text-slate-900">
                  Ürün Barkod Etiketi ({settings.labelSize} mm · {settings.labelPrinter})
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ayarlardan veya &ldquo;Etiketi Düzenle&rdquo; butonundan etiket tasarımını değiştirebilirsiniz.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPrint({ type: 'label', part: matchedPart })}
                    className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    Etiketi Yazdır ({settings.labelSize})
                  </button>
                  {canEditLabel && (
                    <button
                      type="button"
                      onClick={openLabelEditorModal}
                      className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[#1E3A8A]" />
                      Etiketi Düzenle
                    </button>
                  )}
                </div>
              </div>
              <div className="shrink-0">
                <BarcodeLabel
                  partName={matchedPart.name}
                  barcode={matchedPart.barcode}
                  compatibleModels={matchedPart.compatibleModels}
                  labelSize={settings.labelSize}
                  labelConfig={settings.labelConfig}
                  category={matchedPart.category}
                  subcategory={matchedPart.subcategory}
                  salePrice={matchedPart.salePrice}
                  canSeePrices={user.canSeePrices}
                  previewScale={0.95}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {/* Yetkili Yönetim Butonları (Stok Ekle, Kategori/Alt Bölüm Yönet, Toplu Zam, Excel Dışa/İçe Aktar) */}
      {(canManageStock || canBulkRaise || isPatron) && (
        <div className="flex flex-wrap gap-2">
          {canManageStock && (
            <button
              type="button"
              onClick={() => setShowAddPart((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Yeni Parça / Stok Ekle
            </button>
          )}
          {isPatron && (
            <button
              type="button"
              onClick={() => setShowCategoryManager((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" /> Kategori / Alt Bölüm Ekle
            </button>
          )}
          {canBulkRaise && (
            <button
              type="button"
              onClick={() => setShowBulkRaise((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Percent className="w-4 h-4" /> Toplu Zam Uygula
            </button>
          )}
          {canManageStock && (
            <>
              <button
                type="button"
                onClick={() => {
                  exportStockToExcelFile(parts, isPatron, user.canSeePrices);
                  setNotice('Mevcut stok listesi Excel (.xlsx) formatında indirildi.');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Excel&apos;e Aktar
              </button>
              <button
                type="button"
                onClick={() => {
                  setExcelParseErrors([]);
                  setShowBulkExcelModal(true);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-600 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" /> Excel&apos;den Toplu Yükle
              </button>
            </>
          )}
        </div>
      )}

      {/* Patron: Kategori ve Alt Bölüm Yönetimi */}
      {showCategoryManager && isPatron && (
        <section className="bg-white rounded-2xl border border-teal-200 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Kategori ve Alt Bölüm Yönetimi
              </h3>
              <p className="text-xs text-slate-500">
                Motor, Grenaj, Lastik dışında yeni ana kategoriler ve her kategori altına alt bölümler (örn. Silindir Başlığı, Silindir Üst Kapağı) ekleyebilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCategoryManager(false)}
              aria-label="Kategori yönetimini kapat"
              className="min-h-[36px] min-w-[36px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handleAddCategory}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-slate-800">
                1. Yeni Ana Kategori Ekle
              </div>
              <input
                required
                placeholder="Kategori Adı (Örn: FREN, ELEKTRİK, AKSESUAR)"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                placeholder="İlk Alt Bölüm (Opsiyonel, örn: Disk & Kaliper)"
                value={newCategoryInitialSub}
                onChange={(e) => setNewCategoryInitialSub(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] text-white text-xs font-bold"
              >
                Ana Kategori Ekle
              </button>
            </form>

            <form
              onSubmit={handleAddSubcategory}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-slate-800">
                2. Mevcut Kategoriye Alt Bölüm Ekle
              </div>
              <select
                aria-label="Alt bölüm eklenecek ana kategori"
                value={subTargetCatId}
                onChange={(e) => setSubTargetCatId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {categoryList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Alt Bölüm Adı (Örn: Silindir Başlığı, Silindir Üst Kapağı)"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold"
              >
                Alt Bölüm Ekle
              </button>
            </form>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-500 uppercase">Mevcut Kategoriler</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {categoryList.map((cat) => {
                const count = parts.filter((p) => p.category === cat.name).length;
                return (
                  <div
                    key={cat.id}
                    className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        {cat.name} ({count})
                      </span>
                      {count === 0 && categoryList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat.id)}
                          aria-label={`${cat.name} kategorisini sil`}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {cat.subcategories.length === 0 ? (
                        <span className="text-[11px] text-slate-400">Alt bölüm yok</span>
                      ) : (
                        cat.subcategories.map((sub) => (
                          <span
                            key={sub}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold"
                          >
                            {sub}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {showAddPart && canManageStock && (
        <form
          onSubmit={handleAddPart}
          className="bg-white rounded-2xl border border-blue-200 p-4 space-y-3 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">Yeni Parça Ekle</h3>
            <div
              role="group"
              aria-label="Barkod belirleme yöntemi"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                onClick={() => {
                  setBarcodeMode('auto');
                  setNewBarcode(generateNextPartBarcode(parts));
                }}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  barcodeMode === 'auto'
                    ? 'bg-[#1E3A8A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Otomatik Barkod
              </button>
              <button
                type="button"
                onClick={() => {
                  setBarcodeMode('manual');
                  setNewBarcode('');
                }}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  barcodeMode === 'manual'
                    ? 'bg-[#1E3A8A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manuel Barkod
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="flex items-center gap-1.5">
              <input
                required
                aria-label="Yeni parça barkodu"
                placeholder={
                  barcodeMode === 'auto'
                    ? 'Otomatik EAN-13 barkod'
                    : 'Kendi barkodunuzu yazın veya okutun'
                }
                value={newBarcode}
                onChange={(e) => {
                  setNewBarcode(e.target.value);
                  if (barcodeMode === 'auto') setBarcodeMode('manual');
                }}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-code bg-white"
              />
              <button
                type="button"
                title="Yeni otomatik barkod üret"
                aria-label="Yeni otomatik barkod üret"
                onClick={() => {
                  setBarcodeMode('auto');
                  setNewBarcode(generateNextPartBarcode(parts));
                }}
                className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#1E3A8A] flex items-center justify-center shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Kameradan barkod okut"
                aria-label="Yeni parça için kameradan barkod okut"
                onClick={() => void openCameraScanner('new-part')}
                className="min-h-[42px] min-w-[42px] rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#15803D] flex items-center justify-center shrink-0"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              placeholder="Parça Adı"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
            <select
              aria-label="Ana Kategori"
              value={newCat}
              onChange={(e) => {
                setNewCat(e.target.value);
                setNewSubcat('');
              }}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {categoryList.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Alt Bölüm"
              value={newSubcat}
              onChange={(e) => setNewSubcat(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Alt Bölüm Seç (Opsiyonel)</option>
              {newPartSuboptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              required
              placeholder="Adet"
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
            />
            <input
              type="number"
              min={0}
              required
              placeholder="Kritik Stok Sınırı"
              value={newMinCritical}
              onChange={(e) => setNewMinCritical(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
            />
            {user.canSeePrices && (
              <>
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="Alış Fiyatı (TL)"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="Normal Satış Fiyatı (TL)"
                  value={newSale}
                  onChange={(e) => setNewSale(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
              </>
            )}
          </div>
          <input
            placeholder="Uyumlu Modeller (Örn: Honda PCX, Yamaha NMAX)"
            value={newModels}
            onChange={(e) => setNewModels(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-[#16A34A] text-white text-sm font-bold"
          >
            Parçayı Kaydet
          </button>
        </form>
      )}

      {showBulkRaise && canBulkRaise && (
        <form
          onSubmit={handleBulkRaise}
          className="bg-white rounded-2xl border border-amber-300 p-4 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-extrabold text-slate-900">Toplu Zam</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={raiseCat}
              onChange={(e) => setRaiseCat(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="TÜMÜ">Tüm Kategoriler</option>
              {categoryList.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={raiseMode}
              onChange={(e) => setRaiseMode(e.target.value as 'percent' | 'fixed')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="percent">Yüzde (%)</option>
              <option value="fixed">Sabit Tutar (TL)</option>
            </select>
            <input
              type="number"
              min={1}
              step="0.5"
              value={raiseValue}
              onChange={(e) => setRaiseValue(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-[#D97706] text-white text-sm font-bold"
          >
            Zammı Uygula
          </button>
        </form>
      )}

      {/* Stok Listesi */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Stok Listesi</h3>
            {canManageStock && (
              <p className="text-[11px] text-slate-500">
                Düzenlemek için bilgisayarda satıra çift tıklayın veya Düzenle ikonuna dokunun.
              </p>
            )}
          </div>
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Listede ara..."
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              className="w-full min-h-[40px] pl-3 pr-8 rounded-xl border border-slate-200 text-xs"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-3" />
          </div>
        </div>

        {/* Dinamik Ana Kategori Sekmeleri */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50">
          {categoryList.map((cat) => {
            const count = parts.filter((p) => p.category === cat.name).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.name);
                  setActiveSubcategory('TÜMÜ');
                }}
                className={`min-h-[44px] flex-1 min-w-[105px] px-3 text-xs font-extrabold tracking-wide border-b-2 transition-colors whitespace-nowrap ${
                  activeCategory === cat.name
                    ? 'border-[#16A34A] text-[#16A34A] bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Alt Bölüm Filtresi */}
        {activeSubcategories.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-50/60 border-b border-slate-100 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Alt Bölümler:</span>
            <button
              type="button"
              onClick={() => setActiveSubcategory('TÜMÜ')}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                activeSubcategory === 'TÜMÜ'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Tümü
            </button>
            {activeSubcategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setActiveSubcategory(sub)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                  activeSubcategory === sub
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {filteredParts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Bu kategori / alt bölümde eşleşen parça bulunamadı.
            </div>
          ) : (
            filteredParts.map((part) => {
              const hasPending = pendingEdits.some(
                (pe) => pe.targetType === 'part' && pe.targetId === part.id
              );
              return (
                <div
                  key={part.id}
                  data-testid={`stock-row-${part.id}`}
                  onClick={() => {
                    setSelectedPartId(part.id);
                    setBarcodeInput(part.barcode);
                  }}
                  onDoubleClick={() => {
                    if (canManageStock) openEditModal(part);
                  }}
                  title={
                    canManageStock
                      ? 'Seçmek için tıklayın, düzenlemek için çift tıklayın'
                      : undefined
                  }
                  className={`p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition-colors ${
                    matchedPart?.id === part.id ? 'bg-emerald-50/40' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-slate-900">
                        {part.name}
                      </span>
                      {part.subcategory && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                          {part.subcategory}
                        </span>
                      )}
                      {part.quantity <= part.minCritical && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                          Kritik
                        </span>
                      )}
                      {hasPending && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">
                          Patron Onayı Bekliyor
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      Adet: <strong>{part.quantity}</strong> · Barkod:{' '}
                      <span className="font-mono-code">{part.barcode}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      Uyumlu: {part.compatibleModels}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {user.canSeePrices && typeof part.salePrice === 'number' && (
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {part.salePrice.toLocaleString('tr-TR')} ₺
                      </span>
                    )}
                    {canManageStock && (
                      <button
                        type="button"
                        aria-label={`${part.name} düzenle`}
                        title="Parçayı Düzenle"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(part);
                        }}
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-[#1D4ED8]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {canPrint && (
                      <button
                        type="button"
                        aria-label={`${part.name} etiket yazdır`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrint({ type: 'label', part });
                        }}
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Parça Düzenleme Modalı */}
      {editingPart && canManageStock && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Parça Düzenle"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSavePartEdit}
            className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Parça Bilgilerini Düzenle
                </h3>
                {!isPatron && (
                  <p className="text-xs text-amber-700 font-semibold mt-0.5">
                    Değişiklikler Patron onayına gönderilecektir.
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Düzenlemeyi kapat"
                onClick={() => setEditingPart(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Parça Adı
                  </label>
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Barkod
                  </label>
                  <input
                    required
                    value={editBarcode}
                    onChange={(e) => setEditBarcode(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Ana Kategori
                  </label>
                  <select
                    value={editCat}
                    onChange={(e) => {
                      setEditCat(e.target.value);
                      setEditSubcat('');
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {categoryList.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Alt Bölüm
                  </label>
                  <select
                    value={editSubcat}
                    onChange={(e) => setEditSubcat(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Seçilmedi</option>
                    {editPartSuboptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Stok Adedi
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editQty}
                    onChange={(e) => setEditQty(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Kritik Uyarı Sınırı
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editMinCritical}
                    onChange={(e) => setEditMinCritical(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                {isPatron && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Alış Fiyatı (TL)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editCost}
                      onChange={(e) => setEditCost(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                )}
                {user.canSeePrices && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Normal Satış Fiyatı (TL)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editSale}
                      onChange={(e) => setEditSale(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Uyumlu Modeller
                </label>
                <input
                  value={editModels}
                  onChange={(e) => setEditModels(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingPart(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[42px] px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60"
              >
                {savingEdit
                  ? 'Kaydediliyor...'
                  : isPatron
                    ? 'Değişiklikleri Kaydet'
                    : 'Patron Onayına Gönder'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Barkod Etiketi Düzenleme Modalı */}
      {showLabelEditor && canEditLabel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Etiket Tasarımı Düzenle"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveLabelConfig}
            className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Barkod Etiketi Düzenle ({settings.labelSize} mm)
                </h3>
                <p className="text-xs text-slate-500">
                  Başlık, ek not, kategori ve fiyat görünümünü anlık önizleyin
                </p>
              </div>
              <button
                type="button"
                aria-label="Etiket düzenlemeyi kapat"
                onClick={() => setShowLabelEditor(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center">
                <BarcodeLabel
                  partName={matchedPart?.name || 'Fren Balatası'}
                  barcode={matchedPart?.barcode || '8691234567890'}
                  compatibleModels={matchedPart?.compatibleModels || 'Honda PCX 125/150'}
                  labelSize={settings.labelSize}
                  labelConfig={draftLabelConfig}
                  category={matchedPart?.category || 'MOTOR'}
                  subcategory={matchedPart?.subcategory || 'Fren & Balata'}
                  salePrice={matchedPart?.salePrice ?? 460}
                  canSeePrices={user.canSeePrices}
                  previewScale={1.05}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Üst Marka Başlığı
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draftLabelConfig.brandTitle}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({ ...prev, brandTitle: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Uyumlu Model Öneki
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={draftLabelConfig.footerPrefix}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({ ...prev, footerPrefix: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Etiket Alt Ek Notu
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={draftLabelConfig.customNote}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({ ...prev, customNote: e.target.value }))
                    }
                    placeholder="Örn: Raf B-2 · Orjinal"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Yazı Ölçeği ({Math.round(draftLabelConfig.fontScale * 100)}%)
                  </label>
                  <select
                    value={String(draftLabelConfig.fontScale)}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({
                        ...prev,
                        fontScale: Number(e.target.value) || 1,
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="0.85">Küçük (%85)</option>
                    <option value="1">Normal (%100)</option>
                    <option value="1.15">Büyük (%115)</option>
                    <option value="1.25">Çok Büyük (%125)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={draftLabelConfig.showBrandTitle}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({
                        ...prev,
                        showBrandTitle: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  <span>Marka Başlığı</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={draftLabelConfig.showCategory}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({
                        ...prev,
                        showCategory: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  <span>Kategori / Alt Bölüm</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={draftLabelConfig.showCompatibleModels}
                    onChange={(e) =>
                      setDraftLabelConfig((prev) => ({
                        ...prev,
                        showCompatibleModels: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  <span>Uyumlu Modeller</span>
                </label>
                {user.canSeePrices && (
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={draftLabelConfig.showPrice}
                      onChange={(e) =>
                        setDraftLabelConfig((prev) => ({
                          ...prev,
                          showPrice: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    <span>Satış Fiyatı</span>
                  </label>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setDraftLabelConfig({ ...DEFAULT_LABEL_CONFIG })}
                className="text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                Varsayılana Sıfırla
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLabelEditor(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white"
                >
                  Kapat
                </button>
                <button
                  type="submit"
                  disabled={savingLabelConfig}
                  className="min-h-[40px] px-5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold disabled:opacity-60"
                >
                  {savingLabelConfig ? 'Kaydediliyor...' : 'Etiketi Kaydet'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Excel'den Toplu Stok Yükleme Modalı */}
      {showBulkExcelModal && canManageStock && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Excel ile Toplu Stok Yükle"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Excel&apos;den Toplu Stok Yükle
                  </h3>
                  <p className="text-xs text-slate-500">
                    Dışa aktardığınız Excel dosyasını veya şablonu düzenleyip tek tıkla yükleyin
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Excel yükleme penceresini kapat"
                onClick={() => setShowBulkExcelModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-emerald-950">
                  1. Adım: Uyumlu Excel Dosyanızı Hazırlayın
                </div>
                <p className="text-xs text-emerald-900">
                  Mevcut stoğu dışa aktarıp üzerinde değişiklik yapabilir veya boş şablonu indirip doldurabilirsiniz. Yeni parçalarda <strong>Barkod</strong> sütununu boş bırakırsanız sistem otomatik <strong>869...</strong> barkodu üretir.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => exportStockToExcelFile(parts, isPatron, user.canSeePrices)}
                    className="min-h-[36px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Mevcut Stoğu İndir (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => exportBlankStockTemplateFile(isPatron, user.canSeePrices)}
                    className="min-h-[36px] px-3 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Boş Şablon İndir (.xlsx)
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-900">
                  2. Adım: Güncelleme Yöntemi ve Excel Dosyası Seçimi
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`p-3 rounded-xl border text-xs cursor-pointer flex items-start gap-2 ${
                      excelMode === 'upsert'
                        ? 'border-[#1E3A8A] bg-blue-50/60 text-slate-900 font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="excel-import-mode"
                      checked={excelMode === 'upsert'}
                      onChange={() => setExcelMode('upsert')}
                      className="mt-0.5 accent-[#1E3A8A]"
                    />
                    <span>
                      Dosyadaki Adet Geçerli Olsun
                      <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                        Mevcut barkodların stoğu Excel&apos;deki sayı ile eşitlenir, yeniler eklenir.
                      </span>
                    </span>
                  </label>
                  <label
                    className={`p-3 rounded-xl border text-xs cursor-pointer flex items-start gap-2 ${
                      excelMode === 'add_quantity'
                        ? 'border-[#1E3A8A] bg-blue-50/60 text-slate-900 font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="excel-import-mode"
                      checked={excelMode === 'add_quantity'}
                      onChange={() => setExcelMode('add_quantity')}
                      className="mt-0.5 accent-[#1E3A8A]"
                    />
                    <span>
                      Mevcut Stoğun Üzerine Ekle (+)
                      <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                        Excel&apos;deki adetler mevcut stok miktarının üzerine ilave edilir.
                      </span>
                    </span>
                  </label>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <input
                    ref={excelFileInputRef}
                    type="file"
                    aria-label="Excel stok dosyası seç"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => void handleSelectExcelFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => excelFileInputRef.current?.click()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" /> Excel Dosyası Seç (.xlsx)
                  </button>
                  {excelFileName && (
                    <span className="text-xs font-semibold text-slate-700">
                      Seçilen: <span className="font-mono-code">{excelFileName}</span>
                    </span>
                  )}
                </div>
              </div>

              {excelParseErrors.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
                  <div className="font-bold">Bazı satırlarda uyarı tespit edildi:</div>
                  {excelParseErrors.slice(0, 5).map((errText, idx) => (
                    <div key={idx}>• {errText}</div>
                  ))}
                </div>
              )}

              {excelParsedRows.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-800">
                    Yüklenecek Satır Önizlemesi ({excelParsedRows.length} parça hazır)
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-56">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                          <th className="px-2.5 py-2">Barkod</th>
                          <th className="px-2.5 py-2">Parça Adı</th>
                          <th className="px-2.5 py-2">Kategori</th>
                          <th className="px-2.5 py-2 text-right">Adet</th>
                          {user.canSeePrices && (
                            <th className="px-2.5 py-2 text-right">Satış</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {excelParsedRows.slice(0, 15).map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-2.5 py-1.5 font-mono-code text-slate-600">
                              {row.barcode || '(Oto 869...)'}
                            </td>
                            <td className="px-2.5 py-1.5 font-bold text-slate-900">{row.name}</td>
                            <td className="px-2.5 py-1.5 text-slate-700">
                              {row.category}
                              {row.subcategory ? ` / ${row.subcategory}` : ''}
                            </td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums font-bold">
                              {row.quantity}
                            </td>
                            {user.canSeePrices && (
                              <td className="px-2.5 py-1.5 text-right tabular-nums">
                                {typeof row.salePrice === 'number'
                                  ? `${row.salePrice.toLocaleString('tr-TR')} TL`
                                  : '-'}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {excelParsedRows.length > 15 && (
                    <div className="text-[11px] text-slate-500">
                      ... ve {excelParsedRows.length - 15} satır daha.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowBulkExcelModal(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={excelParsedRows.length === 0 || importingExcel}
                onClick={() => void handleConfirmExcelImport()}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50"
              >
                {importingExcel
                  ? 'Yükleniyor...'
                  : `Sisteme Yükle (${excelParsedRows.length} Satır)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
