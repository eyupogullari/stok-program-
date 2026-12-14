import React, { useMemo, useState } from 'react';
import { History, Search, ShieldCheck, Wrench } from 'lucide-react';
import type { AppDataSnapshot, Role } from '../types/app';

interface LogsScreenProps {
  snapshot: AppDataSnapshot;
}

export const LogsScreen: React.FC<LogsScreenProps> = ({ snapshot }) => {
  const [roleFilter, setRoleFilter] = useState<'TÜMÜ' | Role>('TÜMÜ');
  const [search, setSearch] = useState('');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return snapshot.logs.filter((entry) => {
      if (roleFilter !== 'TÜMÜ' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLocaleLowerCase('tr-TR').includes(q) ||
        entry.summary.toLocaleLowerCase('tr-TR').includes(q) ||
        entry.actionType.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [snapshot.logs, roleFilter, search]);

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-[#1E3A8A]" />
            İşlem Geçmişi ve Denetim Kayıtları ({snapshot.logs.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sistemde yapılan tüm kayıt, durum, stok, fiyat, yazdırma, yetki ve giriş hareketleri kalıcı olarak kaydedilir.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            aria-label="Kayıtlarda ara"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kişi adı, işlem türü veya açıklama ara..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>

        <div className="flex items-center gap-2">
          {([
            { id: 'TÜMÜ', label: `TÜMÜ (${snapshot.logs.length})` },
            {
              id: 'patron',
              label: `PATRON (${snapshot.logs.filter((l) => l.actorRole === 'patron').length})`,
            },
            {
              id: 'technician',
              label: `TEKNİSYEN (${snapshot.logs.filter((l) => l.actorRole === 'technician').length})`,
            },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold transition-colors ${
                roleFilter === tab.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden divide-y divide-slate-100">
        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Seçilen filtreye uygun işlem kaydı bulunamadı.
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    log.actorRole === 'patron'
                      ? 'bg-blue-50 text-[#1E3A8A]'
                      : 'bg-teal-50 text-[#0F766E]'
                  }`}
                >
                  {log.actorRole === 'patron' ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <Wrench className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900">
                      {log.actorName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                        log.actorRole === 'patron'
                          ? 'bg-[#1E3A8A] text-white'
                          : 'bg-[#0F766E] text-white'
                      }`}
                    >
                      {log.actorRole === 'patron' ? 'Patron' : 'Teknisyen'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-mono-code font-bold">
                      {log.actionType}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 mt-1 break-words">
                    {log.summary}
                  </p>
                </div>
              </div>

              <div className="text-xs font-mono-code text-slate-500 shrink-0 sm:text-right">
                {new Date(log.timestamp).toLocaleString('tr-TR')}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
