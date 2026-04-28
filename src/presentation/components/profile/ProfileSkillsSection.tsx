import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import type { ProfileStatsViewModel } from '../../view-models/ProfileViewModel'

interface ProfileSkillsSectionProps {
  stats: ProfileStatsViewModel
}

export default function ProfileSkillsSection({ stats }: ProfileSkillsSectionProps) {
  return (
    <section className="rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-lg font-bold tracking-tight text-[#1E293B]">Мой рейтинг</h3>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#10B981]">
          <MaterialSymbol name="military_tech" size={20} color="currentColor" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
        {stats.skills.map((skill) => {
          const normalized = Math.max(0, Math.min(5, skill.score))
          const percentage = (normalized / 5) * 100

          return (
            <div key={skill.key} className="group">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-[#475569] group-hover:text-[#3B82F6] transition-colors">{skill.label}</p>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-extrabold text-[#1E293B]">{normalized.toFixed(1)}</span>
                  <span className="text-[9px] font-bold text-[#94A3B8]">/ 5.0</span>
                </div>
              </div>
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] transition-all duration-700 ease-out"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
