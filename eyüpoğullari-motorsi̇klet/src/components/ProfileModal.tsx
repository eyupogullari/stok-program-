import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { AppDataSnapshot, SessionUser } from '../types/app';
import { generatePatronRecoveryKeyApi, updateMyProfileApi } from '../utils/api';

interface ProfileModalProps {
  user: SessionUser;
  patronHasRecoveryKey?: boolean;
  patronRecoveryKeyCreatedAt?: string | null;
  onClose: () => void;
  onUpdated: (snapshot: AppDataSnapshot) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  patronHasRecoveryKey,
  patronRecoveryKeyCreatedAt,
  onClose,
  onUpdated,
}) => {
  const [phone, setPhone] = useState(user.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [recoveryVerifyPassword, setRecoveryVerifyPassword] = useState('');
  const [generatingRecovery, setGeneratingRecovery] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const updated = await updateMyProfileApi({
        ...(user.role === 'technician' ? { phone: phone.trim() } : {}),
        ...(newPassword.trim()
          ? { currentPassword, newPassword: newPassword.trim() }
          : {}),
      });
      onUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Giriş ve iletişim bilgileriniz güncellendi.');
    } catch (err) {
      setError((err as Error).message || 'Bilgiler güncellenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateRecoveryKey = async () => {
    setRecoveryError(null);
    setCopiedKey(false);
    if (!recoveryVerifyPassword.trim()) {
      setRecoveryError('Güvenlik doğrulaması için mevcut Patron şifrenizi girin.');
      return;
    }
    setGeneratingRecovery(true);
    try {
      const res = await generatePatronRecoveryKeyApi(recoveryVerifyPassword);
      setGeneratedRecoveryKey(res.recoveryKey);
      setRecoveryVerifyPassword('');
      onUpdated(res.snapshot);
    } catch (err) {
      setRecoveryError((err as Error).message || 'Kurtarma anahtarı oluşturulamadı.');
    } finally {
      setGeneratingRecovery(false);
    }
  };

  const handleCopyKey = async () => {
    if (!generatedRecoveryKey) return;
    try {
      await navigator.clipboard.writeText(generatedRecoveryKey);
      setCopiedKey(true);
    } catch {
      setCopiedKey(false);
    }
  };

  const formattedCreatedDate = patronRecoveryKeyCreatedAt
    ? new Date(patronRecoveryKeyCreatedAt).toLocaleString('tr-TR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profil ve Giriş Bilgilerim"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Profil ve Giriş Bilgilerim</h3>
              <p className="text-xs text-slate-500">
                {user.name} · <span className="font-mono-code">{user.code}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {user.role === 'technician' && (
            <div>
              <label htmlFor="profile-phone" className="block text-xs font-bold text-slate-700 mb-1">
                Telefon Numaram
              </label>
              <div className="relative">
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05__ ___ __ __"
                  className="w-full min-h-[42px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#1E3A8A]" />
                Şifre Değiştir (İsteğe Bağlı)
              </span>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPasswords ? 'Gizle' : 'Göster'}
              </button>
            </div>

            <div>
              <label htmlFor="profile-curr-pass" className="block text-xs font-semibold text-slate-600 mb-1">
                Mevcut Şifre
              </label>
              <input
                id="profile-curr-pass"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Mevcut şifreniz"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="profile-new-pass" className="block text-xs font-semibold text-slate-600 mb-1">
                Yeni Şifre (En az 4 karakter)
              </label>
              <input
                id="profile-new-pass"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Yeni şifreniz"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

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

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Kapat
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Kaydediliyor...' : 'Bilgileri Güncelle'}
            </button>
          </div>
        </form>

        {user.role === 'patron' && (
          <div className="mx-5 mb-5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">
                    Patron Kurtarma Anahtarı (Şifre Unutma Güvencesi)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {patronHasRecoveryKey
                      ? `Tanımlı${formattedCreatedDate ? ` (${formattedCreatedDate})` : ''} — Eski şifrenizi unutursanız yenisini oluşturmanızı sağlar.`
                      : 'Henüz oluşturulmadı — Şifre unutma ihtimaline karşı hemen üretip saklayın.'}
                  </p>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
                  patronHasRecoveryKey
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-200/80 text-amber-900'
                }`}
              >
                {patronHasRecoveryKey ? 'Tanımlı' : 'Eksik'}
              </span>
            </div>

            {generatedRecoveryKey && (
              <div className="p-3 rounded-xl bg-white border-2 border-emerald-400 space-y-2">
                <div className="text-[11px] font-bold text-emerald-800">
                  Yeni Kurtarma Anahtarınız (Yalnızca bu ekranda görünür, kopyalayıp güvenli yere kaydedin):
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-900 text-amber-300 px-3 py-2 rounded-lg">
                  <span
                    data-testid="profile-recovery-key-value"
                    className="font-mono-code text-sm font-extrabold tracking-wider select-all"
                  >
                    {generatedRecoveryKey}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyKey()}
                    className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-600">
                  Bu anahtar tek kullanımlıktır ve sunucuda şifreli saklanır. Kullanıldığında yenisi verilir.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="recovery-verify-pass"
                className="block text-xs font-semibold text-slate-700"
              >
                Mevcut Patron Şifreniz (Onay İçin)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="recovery-verify-pass"
                  type="password"
                  value={recoveryVerifyPassword}
                  onChange={(e) => setRecoveryVerifyPassword(e.target.value)}
                  placeholder="Mevcut şifrenizi girin"
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-amber-300 bg-white text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleGenerateRecoveryKey()}
                  disabled={generatingRecovery}
                  className="min-h-[40px] px-3.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {generatingRecovery
                    ? 'Üretiliyor...'
                    : patronHasRecoveryKey
                      ? 'Anahtarı Yenile'
                      : 'Kurtarma Anahtarı Oluştur'}
                </button>
              </div>
              {recoveryError && (
                <div role="alert" className="text-xs font-semibold text-red-700">
                  {recoveryError}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
