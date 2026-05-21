import { useState, useEffect, useCallback } from 'react'
import type { BoardOptionViewModel, BoardUserViewModel } from '../../view-models/BoardViewModel'
import type { KanbanBoardStatsResponse } from '../../../domain/entities/AiTools'
import type { HttpAlemAiRepository } from '../../../infrastructure/repositories/HttpAlemAiRepository'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import GradientAvatar from '../../../shared/ui/GradientAvatar'
import { formatHours } from './stats/StatUtils'

interface SingleBoardAiStatsSectionProps {
  boards: BoardOptionViewModel[]
  users: BoardUserViewModel[]
  alemAiRepository: HttpAlemAiRepository
}

export default function SingleBoardAiStatsSection({ boards, users, alemAiRepository }: SingleBoardAiStatsSectionProps) {
  const [selectedBoardId, setSelectedBoardId] = useState<string>('')
  const [stats, setStats] = useState<KanbanBoardStatsResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false)

  const resolveUser = useCallback((userId: number, fallbackName: string) => {
    const matched = users.find((u) => u.id === userId)
    if (matched) {
      return {
        fullName: matched.fullName,
        initials: matched.initials,
        avatarUrl: matched.avatarUrl
      }
    }
    
    // Fallback initials calculation
    const parts = fallbackName.trim().split(/\s+/).filter(Boolean)
    let initials = ''
    if (parts.length > 0) {
      initials = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
    } else {
      initials = String(userId).slice(-2)
    }

    return {
      fullName: fallbackName,
      initials: initials || '??',
      avatarUrl: ''
    }
  }, [users])

  // Initialize selectedBoardId to first board if available
  useEffect(() => {
    if (boards.length > 0 && !selectedBoardId) {
      setSelectedBoardId(boards[0].id)
    }
  }, [boards, selectedBoardId])

  const loadStats = useCallback(async (boardId: string) => {
    if (!boardId) return
    setIsLoading(true)
    setError('')
    try {
      const data = await alemAiRepository.getBoardStats(boardId)
      setStats(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Не удалось загрузить аналитику доски'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [alemAiRepository])

  useEffect(() => {
    if (selectedBoardId) {
      void loadStats(selectedBoardId)
    }
  }, [selectedBoardId, loadStats])

  if (boards.length === 0) return null



  // Top 3 performers / Drivers
  const topDrivers = stats?.users 
    ? [...stats.users]
        .sort((a, b) => (b.share_percent ?? 0) - (a.share_percent ?? 0))
        .slice(0, 3)
    : []

  return (
    <section className="mt-8 w-full overflow-hidden rounded-[24px] border border-[#E1E8F2] bg-[#F8FAFF] shadow-sm transition-all duration-500 hover:shadow-md">
      {/* Header */}
      <header className="flex flex-col border-b border-[#E1E7F2] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF4FE] text-[#1E88E5]">
            <MaterialSymbol name="insights" size={24} color="currentColor" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0A1628]">Статистика продуктивности доски</h2>
            <p className="text-xs font-medium text-[#64748B]">
              Детальный анализ эффективности работы, динамики закрытия задач и вклада участников
            </p>
          </div>
        </div>

        {/* Dropdown and Collapse Button */}
        <div className="flex items-center gap-3 self-end sm:self-center">
          <div className="relative">
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              disabled={isLoading}
              className="h-10 cursor-pointer rounded-xl border border-[#DDE3EE] bg-white pl-4 pr-10 text-[13px] font-bold text-[#455A64] shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition hover:border-[#1E88E5] focus:border-[#1E88E5] focus:ring-2 focus:ring-[#B2DFDB]/30 disabled:opacity-50 appearance-none"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]">
              <MaterialSymbol name="arrow_drop_down" size={20} color="currentColor" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectedBoardId && void loadStats(selectedBoardId)}
            disabled={isLoading || !selectedBoardId}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DDE3EE] bg-white text-[#4A5F7A] transition hover:bg-[#F3F7FE] active:scale-95 disabled:opacity-50"
            title="Обновить данные"
          >
            <MaterialSymbol name="refresh" size={20} color="currentColor" className={isLoading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DDE3EE] bg-white text-[#4A5F7A] transition hover:bg-[#F3F7FE] active:scale-95"
            title={isCollapsed ? 'Развернуть' : 'Свернуть'}
          >
            <MaterialSymbol name={isCollapsed ? 'expand_more' : 'expand_less'} size={22} color="currentColor" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {!isCollapsed && (
        <div className="p-6">
          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-600 animate-in fade-in slide-in-from-top-2">
              <MaterialSymbol name="error" size={20} color="currentColor" />
              <div className="font-semibold">{error}</div>
            </div>
          )}

          {isLoading ? (
            /* Premium Shimmer Loading State */
            <div className="space-y-6 animate-pulse">
              <div className="h-64 rounded-3xl bg-slate-200" />
            </div>
          ) : stats ? (
            <div className="space-y-6">


              {/* Row 3: "Люди, которые двигают доску" (Board Drivers) */}
              <div className="space-y-4">
                <div className="border-b border-[#E1E7F2] pb-2">
                  <h3 className="text-sm font-black text-[#0A1628] uppercase tracking-wider flex items-center gap-2">
                    <MaterialSymbol name="rocket_launch" size={18} className="text-[#F59E0B]" />
                    Люди, которые двигают доску
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">Топ участников по доле закрытых задач и эффективности</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {topDrivers.map((user, idx) => {
                    const progressVal = Math.min(100, Math.round(user.share_percent ?? 0))
                    const resolved = resolveUser(user.user_id, user.full_name)
                    
                    return (
                      <div key={user.user_id} className="bg-white rounded-3xl p-5 border border-[#E1E7F2] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 relative">
                        {/* Driver Medal Indicator */}
                        <div className="absolute top-4 right-4 flex h-6 w-6 items-center justify-center rounded-full text-xs font-black select-none">
                          {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}
                        </div>

                        <div className="space-y-3">
                          {/* Driver Identity */}
                          <div className="flex items-center gap-3">
                            <div className="shrink-0 flex items-center justify-center">
                              <GradientAvatar
                                initials={resolved.initials}
                                src={resolved.avatarUrl}
                                size={44}
                                seed={user.user_id}
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-[#0A1628] truncate pr-5" title={resolved.fullName}>
                                {resolved.fullName}
                              </h4>
                              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                                Топ-{idx + 1} Исполнитель
                              </p>
                            </div>
                          </div>

                          {/* Task share progress bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-bold">
                              <span className="text-[#64748B]">Доля в закрытых задачах</span>
                              <span className="text-[#1E88E5]">{progressVal}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#1E88E5] to-[#40C4FF] rounded-full"
                                style={{ width: `${progressVal}%` }}
                              />
                            </div>
                          </div>

                          {/* Quick Stats Grid */}
                          <div className="grid grid-cols-4 gap-2 bg-[#F8FAFF] rounded-2xl p-2.5 border border-[#EEF2F6]">
                            <div className="text-center">
                              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Вып.</div>
                              <div className="text-xs font-extrabold text-[#10B981] mt-0.5">{user.closed_tasks_count}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Раб.</div>
                              <div className="text-xs font-extrabold text-[#F59E0B] mt-0.5">{user.in_progress_tasks_count}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Прос.</div>
                              <div className="text-xs font-extrabold text-[#EF4444] mt-0.5">{user.overdue_tasks_count}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Время</div>
                              <div className="text-[10px] font-bold text-[#64748B] mt-0.5 truncate" title={formatHours(user.total_time_spent_sec)}>
                                {formatHours(user.total_time_spent_sec)}
                              </div>
                            </div>
                          </div>

                          {/* AI Summary Comment bubble */}
                          {user.ai_summary && (
                            <div className="p-3 rounded-2xl bg-[#EEF2F6]/60 border border-[#E1E7F2] text-[11px] text-[#455A64] italic leading-relaxed relative">
                              <div className="flex items-center gap-1.5 mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1E88E5] not-italic">
                                <MaterialSymbol name="auto_awesome" size={13} />
                                <span>Анализ активности</span>
                              </div>
                              "{user.ai_summary}"
                            </div>
                          )}
                        </div>

                        {/* Focus tasks list (Safe parsing) */}
                        {user.tasks && user.tasks.length > 0 && (
                          <div className="border-t border-[#EEF2F6] pt-3">
                            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">Фокус-задачи участника</div>
                            <div className="space-y-1.5">
                              {user.tasks.slice(0, 3).map((task: any, tIdx: number) => {
                                const title = task?.task_title || task?.title || task?.name || (typeof task === 'string' ? task : 'Задача без названия')
                                return (
                                  <div key={tIdx} className="flex items-start gap-2 text-xs">
                                    <div className="mt-0.5 text-[#10B981]">
                                      <MaterialSymbol name="check_box" size={14} color="currentColor" />
                                    </div>
                                    <span className="font-semibold text-slate-600 line-clamp-1 leading-snug" title={title}>
                                      {title}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {topDrivers.length === 0 && (
                    <div className="col-span-3 text-center py-6 text-sm text-slate-400 font-semibold bg-white border border-[#E1E8F2] rounded-3xl">
                      Нет данных о топ-исполнителях
                    </div>
                  )}
                </div>
              </div>

              {/* Row 4: "Пульс команды" (Team Pulse - Detailed comments list) */}
              <div className="space-y-4">
                <div className="border-b border-[#E1E7F2] pb-2">
                  <h3 className="text-sm font-black text-[#0A1628] uppercase tracking-wider flex items-center gap-2">
                    <MaterialSymbol name="analytics" size={18} className="text-[#1E88E5]" />
                    Пульс команды
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">Индивидуальные показатели продуктивности и метрики по каждому участнику</p>
                </div>

                <div className="bg-white rounded-3xl border border-[#E1E7F2] shadow-sm overflow-hidden divide-y divide-[#EEF2F6]">
                  {stats.users && stats.users.length > 0 ? (
                    stats.users.map((user) => {
                      const resolved = resolveUser(user.user_id, user.full_name)
                      return (
                        <div key={user.user_id} className="p-4 sm:p-5 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between hover:bg-[#F8FAFF] transition">
                          {/* Member Identity & stats */}
                          <div className="flex items-center gap-3 min-w-0 max-w-sm">
                            <div className="shrink-0 flex items-center justify-center">
                              <GradientAvatar
                                initials={resolved.initials}
                                src={resolved.avatarUrl}
                                size={40}
                                seed={user.user_id}
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-[#0A1628] truncate" title={resolved.fullName}>
                                {resolved.fullName}
                              </h4>
                              
                              {/* Inline task indicators */}
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-[#E6F4EA] px-1.5 py-0.5 text-[9px] font-bold text-[#10B981]" title="Выполнено">
                                  {user.closed_tasks_count} вып.
                                </span>
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FFF4E5] px-1.5 py-0.5 text-[9px] font-bold text-[#F59E0B]" title="В работе">
                                  {user.in_progress_tasks_count} в раб.
                                </span>
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FCE8E6] px-1.5 py-0.5 text-[9px] font-bold text-[#EF4444]" title="Просрочено">
                                  {user.overdue_tasks_count} проср.
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* AI Commentary Column */}
                          <div className="flex-1 md:ml-6 min-w-0 w-full md:w-auto">
                            {user.commentary ? (
                              <div className="p-3.5 rounded-2xl bg-[#EEF2F6]/55 border border-[#EEF2F6] text-xs text-[#455A64] font-medium leading-relaxed italic relative">
                                <span className="absolute -left-2 top-4 border-[6px] border-transparent border-right-[#EEF2F6] hidden md:block" />
                                {user.commentary}
                              </div>
                            ) : (
                              <div className="text-xs text-slate-400 italic">Комментарий отсутствует</div>
                            )}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="p-8 text-center text-xs text-slate-400 font-semibold">
                      Участники не найдены
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Empty Data State */
            <div className="flex h-64 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-[#E1E8F2] bg-white/50">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF2F6] text-[#64748B]">
                <MaterialSymbol name="data_exploration" size={32} color="currentColor" />
              </div>
              <p className="text-xs font-semibold text-[#64748B]">
                Выберите доску для загрузки аналитики
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
