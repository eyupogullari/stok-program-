import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bike,
  BookOpen,
  ClipboardList,
  History,
  Home,
  LogOut,
  Package,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import type { SessionUser } from '../types/app';

export type AppScreen =
  | 'home'
  | 'jobs'
  | 'new-job'
  | 'moto-photos'
  | 'stock'
  | 'parts-search'
  | 'esnaf'
  | 'customers-forms'
  | 'reports'
  | 'logs'
  | 'guide'
  | 'settings';

export interface NavItem {
  id: AppScreen;
  label: string;
  icon: React.ReactNode;
}

export function getAllowedNavItems(user: SessionUser): NavItem[] {
  if (user.role === 'patron') {
    return [
      { id: 'home', label: 'Anasayfa', icon: <Home className="w-5 h-5" /> },
      { id: 'customers-forms', label: 'İşler', icon: <ClipboardList className="w-5 h-5" /> },
      { id: 'stock', label: 'Stok', icon: <Package className="w-5 h-5" /> },
      { id: 'esnaf', label: 'Esnaf', icon: <Users className="w-5 h-5" /> },
      { id: 'reports', label: 'Raporlar', icon: <BarChart3 className="w-5 h-5" /> },
      { id: 'logs', label: 'Loglar', icon: <History className="w-5 h-5" /> },
      { id: 'guide', label: 'Kütüphane', icon: <BookOpen className="w-5 h-5" /> },
      { id: 'settings', label: 'Ayarlar', icon: <Settings className="w-5 h-5" /> },
    ];
  }

  const items: NavItem[] = [
    { id: 'home', label: 'Ana Sayfa', icon: <Home className="w-5 h-5" /> },
  ];

  if (user.permissions.viewJobs || user.permissions.viewCustomers || user.permissions.printForms) {
    items.push({
      id: 'customers-forms',
      label: 'İşlerim',
      icon: <ClipboardList className="w-5 h-5" />,
    });
  }

  if (user.permissions.scanBarcode || user.permissions.manageStock) {
    items.push({
      id: 'stock',
      label: 'Stok',
      icon: <Package className="w-5 h-5" />,
    });
  }

  if (user.permissions.scanBarcode) {
    items.push({
      id: 'parts-search',
      label: 'Parça Ara',
      icon: <Search className="w-5 h-5" />,
    });
  }

  if (user.permissions.manageSettings || user.permissions.editFees) {
    items.push({
      id: 'settings',
      label: 'Ayarlar',
      icon: <Settings className="w-5 h-5" />,
    });
  }

  items.push({
    id: 'guide',
    label: 'Kütüphane',
    icon: <BookOpen className="w-5 h-5" />,
  });

  return items;
}

interface TopHeaderProps {
  user: SessionUser;
  activeScreen: AppScreen;
  screenTitle: string;
  criticalStockCount: number;
  onBack: () => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  user,
  activeScreen,
  screenTitle,
  criticalStockCount,
  onBack,
  onNavigate,
  onOpenProfile,
  onLogout,
}) => {
  const isHome = activeScreen === 'home';

  if (isHome) {
    return (
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-amber-200/60 text-slate-900 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bike className="w-5 h-5" />
            </div>
            <span className="font-extrabold tracking-wide text-sm sm:text-base text-slate-900 truncate">
              EYÜPOĞULLARI MOTORSİKLET
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {user.role === 'patron' && (
              <button
                type="button"
                onClick={() => onNavigate('stock')}
                aria-label="Kritik stok bildirimleri"
                className="relative min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-amber-50 hover:text-[#1E3A8A] transition-colors"
              >
                <Bell className="w-5 h-5" />
                {criticalStockCount > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('guide')}
              aria-label="Kullanım Kütüphanesi"
              title="Yazılı & Görsel Kullanım Kütüphanesi"
              className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-900 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-amber-700" />
              <span className="hidden sm:inline">Kütüphane</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Profilim"
              title="Giriş & Şifre Bilgilerim"
              className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-800 hover:text-[#1E3A8A] text-xs font-bold transition-colors whitespace-nowrap"
            >
              <User className="w-4 h-4 text-[#1E3A8A]" />
              <span className="hidden sm:inline">Profilim</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Çıkış Yap"
              title="Güvenli Çıkış"
              className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-amber-200/60 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri dön"
            className="min-h-[42px] min-w-[42px] -ml-1.5 flex items-center justify-center rounded-xl text-slate-700 hover:bg-amber-50 hover:text-[#1E3A8A] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
            {screenTitle}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            aria-label="Kullanım Kütüphanesi"
            className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-900 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-amber-700" />
            <span className="hidden sm:inline">Kütüphane</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Profilim"
            className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-800 hover:text-[#1E3A8A] text-xs font-bold transition-colors"
          >
            <User className="w-4 h-4 text-[#1E3A8A]" />
            <span className="hidden sm:inline">
              {user.name} ({user.role === 'patron' ? 'Patron' : 'Teknisyen'})
            </span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Çıkış Yap"
            className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
          >
            <LogOut className="w-4 h-4 text-slate-500" />
            <span className="hidden sm:inline">Çıkış</span>
          </button>
        </div>
      </div>
    </header>
  );
};
