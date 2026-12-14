import React, { useEffect, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Power,
  ShieldAlert,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import heroSunrise from '../assets/images/hero_sunrise_showroom_1797210091069.jpg';
import type { AppDataSnapshot } from '../types/app';
import {
  claimPatronAccount,
  loginAccount,
  oneTimeBootstrapPatronApi,
  resetPatronWithRecoveryApi,
  setAuthToken,
} from '../utils/api';

interface LoginScreenProps {
  patronClaimed: boolean;
  oneTimeBootstrapAllowed: boolean;
  onAuthenticated: (snapshot: AppDataSnapshot, recoveryKey?: string) => void;
}

/**
 * Aydınlık Gün Doğumu & İnci Teras Birleşik Giriş Ekranı:
 * - Tek giriş ekranında Patron/Teknisyen ayrımı yoktur; yetkiye göre otomatik yönlenir.
 * - Telefon, Tablet ve Masaüstü (PC) ekranlarına otomatik ölçeklenir.
 */
export const LoginScreen: React.FC<LoginScreenProps> = ({
  patronClaimed,
  oneTimeBootstrapAllowed,
  onAuthenticated,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [patronName, setPatronName] = useState('Patron');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetRecoveryKey, setResetRecoveryKey] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  const [bootstrapIdentifier, setBootstrapIdentifier] = useState('');
  const [bootstrapNewPassword, setBootstrapNewPassword] = useState('');
  const [bootstrapConfirmPassword, setBootstrapConfirmPassword] = useState('');
  const [showBootstrapPassword, setShowBootstrapPassword] = useState(false);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const [closedView, setClosedView] = useState(false);

  const isFirstRunSetup = !patronClaimed;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (bootstrapOpen) {
        e.preventDefault();
        setBootstrapOpen(false);
        return;
      }
      if (resetOpen) {
        e.preventDefault();
        setResetOpen(false);
        return;
      }
      if (closedView) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      try {
        window.close();
      } catch {
        // Sekme tarayıcı politikası gereği kapatılamazsa güvenli kapanış görünümüne geçer
      }
      setClosedView(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bootstrapOpen, resetOpen, closedView]);

  if (closedView) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#FFFDF7] via-[#F2F6FC] to-[#FEF4E4] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border border-amber-200/80 shadow-xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-[#1E3A8A] flex items-center justify-center">
            <Power className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Program Güvenle Kapatıldı
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Giriş ekranı kapatıldı. Masaüstü kısayolu kullanıyorsanız pencere otomatik kapanır; dilerseniz yeniden açabilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => setClosedView(false)}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white text-sm font-extrabold hover:brightness-110 cursor-pointer"
          >
            Giriş Ekranına Dön
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isFirstRunSetup) {
        const result = await claimPatronAccount({
          code: identifier,
          name: patronName,
          password,
        });
        setAuthToken(result.token);
        onAuthenticated(result.snapshot, result.recoveryKey);
      } else {
        const result = await loginAccount({ identifier, password });
        setAuthToken(result.token);
        onAuthenticated(result.snapshot);
      }
    } catch (err) {
      setError((err as Error).message || 'Giriş yapılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const openResetModal = () => {
    setResetIdentifier(identifier.trim());
    setResetRecoveryKey('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setResetError(null);
    setResetOpen(true);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);

    if (!resetIdentifier.trim()) {
      setResetError('Patron kodu veya adını girin.');
      return;
    }
    if (!resetRecoveryKey.trim()) {
      setResetError('Tek kullanımlık Kurtarma Anahtarını girin.');
      return;
    }
    if (resetNewPassword.length < 4) {
      setResetError('Yeni Patron şifresi en az 4 karakter olmalıdır.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('Yeni şifre ve tekrar alanı birebir eşleşmiyor.');
      return;
    }

    setResetLoading(true);
    try {
      const result = await resetPatronWithRecoveryApi({
        identifier: resetIdentifier.trim(),
        recoveryKey: resetRecoveryKey.trim(),
        newPassword: resetNewPassword,
      });
      setAuthToken(result.token);
      setResetOpen(false);
      onAuthenticated(result.snapshot, result.nextRecoveryKey);
    } catch (err) {
      setResetError((err as Error).message || 'Şifre sıfırlama başarısız oldu.');
    } finally {
      setResetLoading(false);
    }
  };

  const openBootstrapModal = () => {
    setBootstrapIdentifier(identifier.trim());
    setBootstrapNewPassword('');
    setBootstrapConfirmPassword('');
    setBootstrapError(null);
    setBootstrapOpen(true);
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBootstrapError(null);

    if (!bootstrapIdentifier.trim()) {
      setBootstrapError('Mevcut Patron kodunuzu veya adınızı girin.');
      return;
    }
    if (bootstrapNewPassword.length < 4) {
      setBootstrapError('Yeni Patron şifresi en az 4 karakter olmalıdır.');
      return;
    }
    if (bootstrapNewPassword !== bootstrapConfirmPassword) {
      setBootstrapError('Yeni şifre ve tekrar alanı birebir eşleşmiyor.');
      return;
    }

    setBootstrapLoading(true);
    try {
      const result = await oneTimeBootstrapPatronApi({
        identifier: bootstrapIdentifier.trim(),
        newPassword: bootstrapNewPassword,
      });
      setAuthToken(result.token);
      setBootstrapOpen(false);
      onAuthenticated(result.snapshot, result.recoveryKey);
    } catch (err) {
      setBootstrapError((err as Error).message || 'Kurulum tamamlama işlemi başarısız oldu.');
    } finally {
      setBootstrapLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFDF7] via-[#F2F6FC] to-[#FEF4E4] flex flex-col">
      {/* Üst Ferah İnci Teras Marka Barı */}
      <header className="w-full px-4 sm:px-8 pt-5 pb-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/95 border border-amber-200/70 shadow-xs flex items-center justify-center shrink-0">
              <Bike className="w-6 h-6 text-[#1E3A8A]" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-extrabold tracking-wide text-slate-900 leading-tight">
                EYÜPOĞULLARI MOTORSİKLET
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                Servis, Stok, Esnaf ve Form Yönetim Sistemi
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-amber-900/80">
            <Sun className="w-4 h-4 text-amber-600" />
            <span>İnci Teras Servis Merkezi</span>
          </div>
        </div>
      </header>

      {/* Ana İçerik: PC ve Tablette İki Sütunlu Showroom + Kart, Telefonda Üst Görsel + Alt Form */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-6xl bg-white/90 backdrop-blur-xl rounded-3xl border border-amber-200/70 shadow-xl shadow-slate-900/8 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Sol: Aydınlık Gün Doğumu & İnci Teras Showroom Görseli */}
          <div className="lg:col-span-7 relative min-h-[210px] sm:min-h-[280px] lg:min-h-[540px] overflow-hidden bg-[#F5EFE6]">
            <img
              src={heroSunrise}
              alt="Gün doğumu aydınlık motosiklet showroom terası"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/20 to-transparent lg:bg-gradient-to-tr lg:from-slate-950/75 lg:via-slate-900/15 lg:to-transparent" />

            <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-8 text-white">
              <div className="space-y-3 max-w-lg">
                <p className="text-xs font-bold tracking-wide text-amber-200">
                  İnci Teras · Aydınlık Atölye
                </p>
                <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight drop-shadow-sm">
                  Atölye & Servis Kontrol Merkezi
                </h2>
                <div className="hidden sm:grid grid-cols-1 gap-2 text-xs sm:text-sm text-white/95 font-medium">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>Tek girişten Patron veya Teknisyen paneline otomatik geçiş</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>Otomatik barkod üretimi, stok, esnaf iskonto ve yasal teslim formu</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>Telefon, tablet ve bilgisayara otomatik tam uyum</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sağ: Sade ve Yüksek Kontrastlı Giriş Kartı */}
          <div className="lg:col-span-5 bg-white p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <div className="flex items-start gap-3.5 pb-5 border-b border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-[#B45309] border border-amber-200/80 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {isFirstRunSetup ? 'İlk Kurulum • Patron' : 'Hoş Geldiniz'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  {isFirstRunSetup
                    ? 'Kalıcı veritabanını güvenceye almak için Patron kodunuzu ve gizli şifrenizi belirleyin.'
                    : 'Kullanıcı kodunuzu (veya adınızı) ve gizli şifrenizi girin; yetkinize göre paneliniz otomatik açılır.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="pt-6 space-y-4">
              {isFirstRunSetup && (
                <div>
                  <label
                    htmlFor="patron-name"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Patron Adı
                  </label>
                  <div className="relative">
                    <input
                      id="patron-name"
                      type="text"
                      required
                      value={patronName}
                      onChange={(e) => setPatronName(e.target.value)}
                      placeholder="Örn: Eyüp Bey"
                      className="w-full min-h-[46px] px-4 pr-10 rounded-xl border border-slate-300 bg-slate-50/50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                    />
                    <UserCheck className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  {isFirstRunSetup ? 'Patron Kodu' : 'Kullanıcı Kodu veya Ad Soyad'}
                </label>
                <div className="relative">
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      isFirstRunSetup
                        ? 'Örn: PATRON01'
                        : 'Örn: PATRON01 / TEK01 veya Ad Soyad'
                    }
                    className="w-full min-h-[46px] px-4 pr-10 rounded-xl border border-slate-300 bg-slate-50/50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  Gizli Şifre
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] px-4 pr-12 rounded-xl border border-slate-300 bg-slate-50/50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute right-1 top-0.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-xl"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-semibold"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[50px] rounded-xl text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0284C7] hover:brightness-110 shadow-lg shadow-blue-900/20"
              >
                <Lock className="w-4 h-4" />
                {loading
                  ? 'Doğrulanıyor...'
                  : isFirstRunSetup
                    ? 'Patron Hesabını Oluştur ve Gir'
                    : 'Güvenli Giriş Yap'}
              </button>

              {!isFirstRunSetup && (
                <div className="pt-1 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={openResetModal}
                    className="min-h-[40px] px-3 text-xs font-bold text-[#1E3A8A] hover:text-[#1D4ED8] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Patron şifremi unuttum / Kurtarma Anahtarı ile Sıfırla
                  </button>

                  {oneTimeBootstrapAllowed && (
                    <button
                      type="button"
                      onClick={openBootstrapModal}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Tek Seferlik İlk Kurulum: Yeni Şifre & Kurtarma Anahtarı Oluştur
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="hidden lg:flex items-center justify-center pt-1 text-[11px] font-medium text-slate-400">
                PC kısayolu: ESC tuşu ile pencereyi güvenle kapatabilirsiniz
              </div>
            </form>
          </div>
        </div>
      </main>

      {resetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Patron Şifre Sıfırlama"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Patron Şifresini Sıfırla
                  </h3>
                  <p className="text-xs text-slate-500">
                    Eski şifre gösterilmez; tek kullanımlık Kurtarma Anahtarı gerekir
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                aria-label="Sıfırlama penceresini kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="p-5 space-y-3.5">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                <strong>Güvenlik Notu:</strong> Teknisyenler veya yetkisiz kişiler bu ekranı
                kullanamaz. Kurtarma anahtarınız yoksa yalnızca ana bilgisayardaki{' '}
                <span className="font-mono-code font-bold">
                  kurulum\Patron-Sifre-Sifirla.bat
                </span>{' '}
                aracıyla fiziksel sıfırlama yapılabilir.
              </div>

              <div>
                <label
                  htmlFor="reset-identifier"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Patron Kodu veya Adı
                </label>
                <input
                  id="reset-identifier"
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="Örn: PATRON01"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-recovery-key"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Patron Kurtarma Anahtarı
                </label>
                <input
                  id="reset-recovery-key"
                  type="text"
                  required
                  value={resetRecoveryKey}
                  onChange={(e) => setResetRecoveryKey(e.target.value.toUpperCase())}
                  placeholder="EYUP-XXXX-XXXX-XXXX"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono-code tracking-wider uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Yeni Gizli Şifre (En az 4 karakter)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                  >
                    {showResetPassword ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Gizle
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Göster
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="reset-new-password"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Yeni şifrenizi yazın"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Yeni Şifre Tekrar
                </label>
                <input
                  id="reset-confirm-password"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Yeni şifreyi tekrar yazın"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {resetError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                >
                  {resetError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {resetLoading ? 'Sıfırlanıyor...' : 'Yeni Şifreyi Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bootstrapOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tek Seferlik Patron Şifre ve Kurtarma Anahtarı Oluştur"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-amber-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-amber-200/80 flex items-center justify-between bg-amber-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Tek Seferlik İlk Kurulum Tamamlama
                  </h3>
                  <p className="text-xs text-slate-600">
                    Yeni Patron şifrenizi ve ilk Kurtarma Anahtarınızı 1 kez oluşturun
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBootstrapOpen(false)}
                aria-label="Kurulum tamamlama penceresini kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBootstrapSubmit} className="p-5 space-y-3.5">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                <strong>Tek Kullanımlık Güvenlik Hakkı:</strong> Kurtarma anahtarı henüz oluşturulmadığı ve program setup kurulumu henüz kilitlenmediği için bu pencere <strong>yalnızca 1 kez</strong> açılır. İşlemi tamamladığınız anda veya Windows kurulumundan sonra bu seçenek kalıcı olarak kapanır; bundan sonra yalnızca siz şifrenizi yönetebilirsiniz.
              </div>

              <div>
                <label
                  htmlFor="bootstrap-identifier"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Patron Kodu veya Adı
                </label>
                <input
                  id="bootstrap-identifier"
                  type="text"
                  required
                  value={bootstrapIdentifier}
                  onChange={(e) => setBootstrapIdentifier(e.target.value)}
                  placeholder="Örn: PATRON01 veya Eyüp Bey"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="bootstrap-new-password"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Yeni Patron Şifresi (En az 4 karakter)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowBootstrapPassword((v) => !v)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                  >
                    {showBootstrapPassword ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Gizle
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Göster
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="bootstrap-new-password"
                  type={showBootstrapPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={bootstrapNewPassword}
                  onChange={(e) => setBootstrapNewPassword(e.target.value)}
                  placeholder="Yeni gizli şifrenizi belirleyin"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="bootstrap-confirm-password"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Yeni Patron Şifresi Tekrar
                </label>
                <input
                  id="bootstrap-confirm-password"
                  type={showBootstrapPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={bootstrapConfirmPassword}
                  onChange={(e) => setBootstrapConfirmPassword(e.target.value)}
                  placeholder="Yeni şifrenizi tekrar yazın"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {bootstrapError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                >
                  {bootstrapError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBootstrapOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={bootstrapLoading}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {bootstrapLoading ? 'Oluşturuluyor...' : 'Şifreyi & Anahtarı Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
