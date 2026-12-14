import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  Lock,
  Upload,
  X,
} from 'lucide-react';
import type { AppDataSnapshot, MotoPhotos, ServiceJob } from '../types/app';
import { saveJobPhotosApi } from '../utils/api';
import {
  detectCameraCapability,
  mapCameraErrorToTurkish,
  requestBackCameraStream,
  resizeImageFileToDataUrl,
} from '../utils/barcodeScanner';
import { areRequiredMotoPhotosComplete, countRequiredMotoPhotos } from '../utils/pricing';

interface MotoIntakePhotosModalProps {
  job: ServiceJob;
  onClose: () => void;
  onSaved: (snapshot: AppDataSnapshot) => void;
}

type PhotoSlotKey = keyof MotoPhotos;

const REQUIRED_SLOTS: Array<{ key: 'front' | 'left' | 'right' | 'back'; label: string }> = [
  { key: 'front', label: 'Ön • Zorunlu *' },
  { key: 'left', label: 'Sol' },
  { key: 'right', label: 'Sağ' },
  { key: 'back', label: 'Arka' },
];

/**
 * Görsel 4: Motor Teslim Alma Foto Ekranı
 * - Ön, Sol, Sağ, Arka olmak üzere 4 açı fotoğrafı zorunlu
 * - Eski Parça Fotoğrafı opsiyonel
 * - Telefon/bilgisayar kamerasından direkt çekim (getUserMedia) + manuel dosya yükleme
 * - 4 zorunlu fotoğraf tamamlanmadan Kaydet butonu kilitli/pasif ("Fotoğrafsız Kaydet")
 */
export const MotoIntakePhotosModal: React.FC<MotoIntakePhotosModalProps> = ({
  job,
  onClose,
  onSaved,
}) => {
  const [photos, setPhotos] = useState<MotoPhotos>({ ...job.photos });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraSlot, setCameraSlot] = useState<PhotoSlotKey | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<PhotoSlotKey>('front');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLiveStream(null);
  };

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    if (!cameraSlot || !liveStream || !videoRef.current) return;
    videoRef.current.srcObject = liveStream;
    void videoRef.current.play().catch(() => {
      // muted + playsInline fallback
    });
  }, [cameraSlot, liveStream]);

  const triggerNativeCameraCapture = (slot: PhotoSlotKey) => {
    uploadTargetSlotRef.current = slot;
    nativeCameraInputRef.current?.click();
  };

  const openCameraForSlot = async (slot: PhotoSlotKey) => {
    setCameraError(null);
    const capability = detectCameraCapability();
    if (capability.mode === 'capture-only') {
      stopCamera();
      setCameraSlot(null);
      triggerNativeCameraCapture(slot);
      return;
    }

    setCameraSlot(slot);
    try {
      const stream = await requestBackCameraStream();
      streamRef.current = stream;
      setLiveStream(stream);
    } catch (err) {
      const info = err as { name?: string; message?: string };
      setCameraError(
        mapCameraErrorToTurkish(info?.name || info?.message || '', window.isSecureContext)
      );
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current || !cameraSlot) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = vw > maxW ? maxW / vw : 1;
    canvas.width = Math.max(320, Math.round(vw * scale));
    canvas.height = Math.max(240, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPhotos((prev) => ({ ...prev, [cameraSlot]: dataUrl }));
    stopCamera();
    setCameraSlot(null);
  };

  const triggerManualUpload = (slot: PhotoSlotKey) => {
    uploadTargetSlotRef.current = slot;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const slot = uploadTargetSlotRef.current;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 1280);
      setPhotos((prev) => ({ ...prev, [slot]: dataUrl }));
      stopCamera();
      setCameraSlot(null);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => ({ ...prev, [slot]: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const completeCount = countRequiredMotoPhotos(photos);
  const isReadyToSave = areRequiredMotoPhotosComplete(photos);

  const handleSave = async () => {
    if (!isReadyToSave) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await saveJobPhotosApi(job.id, photos);
      onSaved(updated);
    } catch (err) {
      setError((err as Error).message || 'Fotoğraflar kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
    >
      <div className="bg-[#F3F4F6] rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-4">
        {/* Üst Başlık — Görsel 4 */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Motor Teslim Alma Foto</h2>
            <p className="text-xs text-slate-500">
              {job.customerName} · {job.motorModel} ({job.plate})
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Kapat"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Mavi Bilgi Bandı — Görsel 4 */}
          <div className="bg-gradient-to-r from-[#DBEAFE] to-[#BFDBFE] rounded-2xl p-3.5 flex items-center justify-between gap-3 border border-blue-200">
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                Zorunlu · 4 fotoğraf gerekli ({completeCount}/4)
              </div>
              <div className="text-xs text-slate-700 mt-0.5">
                Teslim alma sırasında motosikletin 4 açısından fotoğrafını ekleyin
              </div>
            </div>
            <Info className="w-5 h-5 text-blue-700 shrink-0" />
          </div>

          {/* Motosiklet Fotoğrafları (2x2 Grid) — Görsel 4 */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-base font-extrabold text-slate-900">Motosiklet Fotoğrafları</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-white text-xs font-bold">
                Zorunlu
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {REQUIRED_SLOTS.map(({ key, label }) => {
                const img = photos[key];
                return (
                  <div
                    key={key}
                    className={`bg-white rounded-2xl border p-2.5 flex flex-col justify-between ${
                      img ? 'border-emerald-500' : 'border-slate-200'
                    }`}
                  >
                    {img ? (
                      <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-[4/3]">
                        <img
                          src={img}
                          alt={label}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                          <CheckCircle2 className="w-4 h-4" />
                        </span>
                        <div className="absolute inset-x-0 bottom-0 bg-slate-900/75 px-2.5 py-1.5 text-white text-xs font-bold flex items-center justify-between">
                          <span>{label}</span>
                          <button
                            type="button"
                            onClick={() => setPhotos((prev) => ({ ...prev, [key]: null }))}
                            className="text-red-300 hover:text-white text-[11px]"
                          >
                            Sil
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-2 border-dashed border-slate-300 rounded-xl aspect-[4/3] flex flex-col items-center justify-center p-2 text-center bg-slate-50">
                        <Camera className="w-6 h-6 text-slate-500 mb-1" />
                        <div className="text-xs font-bold text-slate-800">{label}</div>
                        <div className="text-[11px] text-slate-500 mb-2">Fotoğraf ekle</div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openCameraForSlot(key)}
                            className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white text-[11px] font-bold hover:bg-[#1E40AF]"
                          >
                            Kamera
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerManualUpload(key)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold hover:bg-slate-100"
                          >
                            Dosya
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Eski Parça Fotoğrafı — Görsel 4 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Eski Parça Fotoğrafı</h3>
              <p className="text-xs text-slate-500">Değiştirilen parçanın fotoğrafını yükleyin</p>
            </div>

            {photos.oldPart && (
              <div className="relative rounded-xl overflow-hidden bg-slate-100 max-h-44">
                <img
                  src={photos.oldPart}
                  alt="Eski Parça Fotoğrafı"
                  className="w-full h-40 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => ({ ...prev, oldPart: null }))}
                  className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-bold"
                >
                  Kaldır
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void openCameraForSlot('oldPart')}
                className="min-h-[44px] rounded-xl border-2 border-[#1D4ED8] text-[#1D4ED8] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-blue-50"
              >
                <Camera className="w-4 h-4" />
                Eski Parça Fotoğrafı Çek
              </button>
              <button
                type="button"
                onClick={() => triggerManualUpload('oldPart')}
                className="min-h-[44px] rounded-xl border border-slate-300 text-slate-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-50"
              >
                <Upload className="w-4 h-4" />
                Dosyadan Yükle
              </button>
            </div>
          </div>

          {/* Canlı Kamera Alanı */}
          {cameraSlot && (
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Canlı Kamera ({cameraSlot.toUpperCase()})</span>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setCameraSlot(null);
                  }}
                  className="text-red-300 hover:text-white"
                >
                  Kapat
                </button>
              </div>
              {cameraError ? (
                <div className="text-xs text-amber-200 bg-slate-800 p-3 rounded-xl space-y-2.5">
                  <p>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => triggerNativeCameraCapture(cameraSlot)}
                    className="w-full min-h-[42px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Camera className="w-4 h-4" />
                    Cihaz Kamerası ile Fotoğraf Çek
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full rounded-xl max-h-60 bg-black object-cover"
                  />
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
                  >
                    Fotoğrafı Çek ve Ekle
                  </button>
                </>
              )}
            </div>
          )}

          {/* Sarı Uyarı + Kilitli Kaydet Butonu — Görsel 4 */}
          {!isReadyToSave && (
            <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-2xl p-3.5 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div className="text-xs text-amber-950">
                <div className="font-bold">Fotoğrafsız Kaydet butonu pasif</div>
                <div>Kaydetmek için tüm zorunlu fotoğrafları eklemeniz gerekir</div>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!isReadyToSave || saving}
            onClick={handleSave}
            className={`w-full min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
              isReadyToSave
                ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-sm'
                : 'bg-[#9CA3AF] text-white cursor-not-allowed'
            }`}
          >
            {!isReadyToSave && <Lock className="w-4 h-4" />}
            {saving
              ? 'Kaydediliyor...'
              : isReadyToSave
                ? '4 Zorunlu Fotoğrafı Kaydet'
                : 'Fotoğrafsız Kaydet'}
          </button>

          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
        </div>
      </div>
    </div>
  );
};
