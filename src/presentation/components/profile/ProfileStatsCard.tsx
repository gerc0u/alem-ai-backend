import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import type { ProfileStatsViewModel } from '../../view-models/ProfileViewModel'

interface ProfileStatsCardProps {
  stats: ProfileStatsViewModel
}

const periodMap: Record<string, string> = {
  day: 'День',
  week: 'Неделя',
  month: 'Месяц',
  current_day: 'Сегодня',
  current_week: 'На этой неделе',
  current_month: 'В этом месяце',
  quarter: 'Квартал',
  year: 'Год',
}

export default function ProfileStatsCard({ stats }: ProfileStatsCardProps) {
  const periodLabel = periodMap[stats.period] ?? stats.period

  return (
    <section className="rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#1E293B]">Статистика профиля</h3>
          <p className="mt-0.5 text-xs font-medium text-[#64748B]">Период: <span className="text-[#3B82F6] font-bold">{periodLabel}</span></p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#3B82F6]">
          <MaterialSymbol name="leaderboard" size={20} color="currentColor" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="group relative overflow-hidden rounded-[16px] bg-[#F0FDF4] p-5 ring-1 ring-[#DCFCE7] transition-all hover:shadow-md">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#059669]">Всего оценок</p>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-bold tracking-tighter text-[#065F46]">{stats.reviewCount}</p>
          </div>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#059669] opacity-10 transition-transform group-hover:scale-110">
            <MaterialSymbol name="rate_review" size={48} color="currentColor" />
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-[16px] bg-[#EFF6FF] p-5 ring-1 ring-[#DBEAFE] transition-all hover:shadow-md">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#2563EB]">Средний балл</p>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-bold tracking-tighter text-[#1E40AF]">{stats.overallScore.toFixed(1)}</p>
            <span className="text-xs font-bold text-[#60A5FA]">/ 5.0</span>
          </div>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#2563EB] opacity-10 transition-transform group-hover:scale-110">
            <MaterialSymbol name="star" size={48} color="currentColor" />
          </div>
        </div>
      </div>
    </section>
  )
}
