import type { BoardStatsViewModel } from '../../view-models/BoardViewModel'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'

interface BoardStatsDashboardProps {
  stats: BoardStatsViewModel
  onClose: () => void
}

const COLORS = ['#1E88E5', '#10B981', '#F59E0B', '#EF4444', '#7C3AED', '#64748B']

export default function BoardStatsDashboard({ stats, onClose }: BoardStatsDashboardProps) {
  const { summary, byStatus, byPriority, employees, activity } = stats

  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-[#091728]/55 p-3 sm:p-6 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#DCE4F1] bg-[#F3F6FB] shadow-[0_24px_70px_rgba(10,22,40,0.35)]">
        <header className="flex items-center justify-between border-b border-[#E1E7F2] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <MaterialSymbol name="analytics" size={24} color="#1E88E5" />
            <h2 className="text-lg font-bold text-[#0A1628]">Статистика доски</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE3EE] bg-white text-[#4D6486] transition hover:bg-[#F3F7FE]"
            aria-label="Закрыть"
          >
            <MaterialSymbol name="close" size={18} color="currentColor" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 mb-6">
            <StatCard label="Всего задач" value={summary.totalTasks} icon="task" color="#1E88E5" />
            <StatCard label="Выполнено" value={summary.completedTasks} subValue={`${summary.completionPercent}%`} icon="check_circle" color="#10B981" />
            <StatCard label="В работе" value={summary.activeTasks} icon="engineering" color="#F59E0B" />
            <StatCard label="Просрочено" value={summary.overdueTasks} icon="event_busy" color="#EF4444" />
            <StatCard label="Затрачено" value={summary.totalSpentLabel} icon="timer" color="#7C3AED" />
            <StatCard label="Оценка" value={summary.totalEstimateLabel} icon="schedule" color="#64748B" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Distribution */}
            <ChartCard title="Задачи по статусам">
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="count"
                    >
                      {byStatus.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* Priority Distribution */}
            <ChartCard title="Распределение по приоритетам">
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byPriority} layout="vertical" margin={{ left: 20, right: 30, top: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#F1F5F9' }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {byPriority.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.name === 'critical' ? '#EF4444' : entry.name === 'high' ? '#F97316' : entry.name === 'medium' ? '#F59E0B' : '#10B981'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* Employee Performance */}
            <ChartCard title="Эффективность сотрудников" className="lg:col-span-2">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]">
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">Сотрудник</th>
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">В работе</th>
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">Выполнено</th>
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">Просрочено</th>
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">Логи</th>
                      <th className="py-3 px-4 text-xs font-bold text-[#64748B] uppercase">Продуктивность</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr key={emp.userId} className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC] transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF4FE] text-[11px] font-bold text-[#1E88E5]">
                              {emp.fullName.slice(0, 2).toUpperCase()}
                            </div>
                            <span className="text-sm font-semibold text-[#0A1628]">{emp.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm text-[#0A1628]">{emp.assignedTasks}</td>
                        <td className="py-3 px-4 text-sm text-[#10B981] font-bold">{emp.completedTasks}</td>
                        <td className="py-3 px-4 text-sm text-[#EF4444]">{emp.overdueTasks}</td>
                        <td className="py-3 px-4 text-sm text-[#64748B]">{emp.worklogLabel}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                              <div 
                                className="h-full bg-[#1E88E5]" 
                                style={{ width: `${Math.min(100, emp.productivityScore)}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-[#1E88E5]">{emp.productivityScore}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChartCard>

            {/* Activity Summary */}
            <ChartCard title="Активность (события)" className="lg:col-span-2">
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activity} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="action" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1E88E5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        </main>
      </div>
    </div>
  )
}

function StatCard({ label, value, subValue, icon, color }: { label: string; value: string | number; subValue?: string; icon: string; color: string }) {
  return (
    <div className="flex flex-col rounded-xl border border-[#DDE3EE] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <MaterialSymbol name={icon} size={16} color={color} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">{label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-xl font-extrabold text-[#0A1628]">{value}</span>
        {subValue && <span className="text-xs font-bold text-[#10B981]">{subValue}</span>}
      </div>
    </div>
  )
}

function ChartCard({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col rounded-2xl border border-[#DDE3EE] bg-white p-5 shadow-sm ${className}`}>
      <h3 className="mb-4 text-sm font-bold text-[#0A1628] uppercase tracking-tight">{title}</h3>
      <div className="flex-1">
        {children}
      </div>
    </div>
  )
}
