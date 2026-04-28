import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CardShell from '../../../shared/ui/CardShell'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import AppToast from '../../../shared/ui/AppToast'
import { getErrorMessage } from '../../../shared/utils/getErrorMessage'
import cardBg from '../../../assets/cardbg.png'
import WorkspaceAppCard from '../../components/workspace/WorkspaceAppCard'
import WorkspaceSkeletons from '../../components/workspace/WorkspaceSkeletons'
import { createHomeDashboardController } from '../../dashboard/createHomeDashboardController'
import { createWorkspaceFavoritesController } from '../../workspace/createWorkspaceFavoritesController'
import type { WorkspaceFavoriteAppViewModel } from '../../view-models/WorkspaceFavoritesViewModel'
import { getDefaultHomeDashboardViewModel, type HomeDashboardViewModel } from '../../view-models/HomeDashboardViewModel'

const moveItem = <T,>(items: T[], fromIndex: number, toIndex: number): T[] => {
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
    return items
  }

  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

const normalizePositions = (apps: WorkspaceFavoriteAppViewModel[]): WorkspaceFavoriteAppViewModel[] =>
  apps.map((app, index) => ({ ...app, position: index + 1 }))
const HUB_WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export default function WorkspacePage() {
  const navigate = useNavigate()
  const [apps, setApps] = useState<WorkspaceFavoriteAppViewModel[]>([])
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [draggedAppId, setDraggedAppId] = useState<number | null>(null)
  const [dragOverAppId, setDragOverAppId] = useState<number | null>(null)
  const [isReordering, setIsReordering] = useState(false)
  const [removingId, setRemovingId] = useState<number | null>(null)
  const [pendingRatingId, setPendingRatingId] = useState<number | null>(null)
  const [hubData, setHubData] = useState<HomeDashboardViewModel>(getDefaultHomeDashboardViewModel())
  const [removedIds, setRemovedIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('workspace_removed_ids')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('workspace_removed_ids', JSON.stringify(removedIds))
  }, [removedIds])

  const { workspaceFavoritesController } = useMemo(() => createWorkspaceFavoritesController(), [])
  const { homeDashboardController } = useMemo(() => createHomeDashboardController(), [])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 2500)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const loadFavorites = useCallback(
    async (options?: { force?: boolean }) => {
      setIsLoading(true)
      setError('')
      try {
        const [workspaceViewModel, homeViewModel] = await Promise.all([
          workspaceFavoritesController.load(options),
          homeDashboardController.load(options),
        ])

        // Filter out apps that were explicitly removed by user but might still be returned by server (e.g. global apps)
        const visibleApps = workspaceViewModel.apps.filter((app) => !removedIds.includes(app.id))

        setApps(visibleApps)
        setHubData(homeViewModel)
      } catch (error) {
        setError(getErrorMessage(error, 'Не удалось загрузить список приложений. Попробуйте еще раз.'))
      } finally {
        setIsLoading(false)
      }
    },
    [workspaceFavoritesController, homeDashboardController, removedIds],
  )

  useEffect(() => {
    void loadFavorites()
  }, [loadFavorites])

  const filteredApps = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return apps.filter((app) => {
      if (!normalizedQuery) {
        return true
      }

      return app.appName.toLowerCase().includes(normalizedQuery)
    })
  }, [apps, query])
  const sideApp = filteredApps[0] ?? null
  const remainingApps = filteredApps.slice(1)

  const reorderAllowed = query.trim().length === 0
  const currentDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
      }).format(new Date()),
    [],
  )
  const currentDayOfMonth = useMemo(() => new Date().getDate(), [])
  const monthGrid = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const startOffset = (firstDay.getDay() + 6) % 7

    const cells: Array<number | null> = []
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null)
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day)
    }
    while (cells.length < 35) {
      cells.push(null)
    }

    return cells
  }, [])

  const handleDrop = async (targetAppId: number) => {
    if (!reorderAllowed || isReordering || draggedAppId === null || draggedAppId === targetAppId) {
      return
    }

    const fromIndex = apps.findIndex((app) => app.id === draggedAppId)
    const toIndex = apps.findIndex((app) => app.id === targetAppId)
    if (fromIndex === -1 || toIndex === -1) {
      return
    }

    const previous = apps
    const reordered = normalizePositions(moveItem(apps, fromIndex, toIndex))
    setApps(reordered)
    setIsReordering(true)
    setDraggedAppId(null)
    setDragOverAppId(null)

    try {
      await workspaceFavoritesController.reorder(draggedAppId, toIndex + 1)
      setToast('Порядок приложений обновлен')
    } catch (error) {
      setApps(previous)
      setError(getErrorMessage(error, 'Не удалось сохранить новый порядок. Изменения отменены.'))
    } finally {
      setIsReordering(false)
    }
  }

  const handleRemove = async (appId: number) => {
    if (removingId !== null || isReordering) {
      return
    }

    const previous = apps
    const next = normalizePositions(apps.filter((item) => item.id !== appId))
    setApps(next)
    setRemovingId(appId)
    setError('')

    try {
      await workspaceFavoritesController.remove(appId)
      setRemovedIds((prev) => [...new Set([...prev, appId])])
      await loadFavorites({ force: true })
      setToast('Приложение удалено из избранного')
    } catch (error) {
      setApps(previous)
      setError(getErrorMessage(error, 'Не удалось удалить приложение. Возможно, оно является глобальным.'))
    } finally {
      setRemovingId(null)
    }
  }

  const handleOpen = (targetApp: WorkspaceFavoriteAppViewModel) => {
    if (targetApp.id === 36) {
      navigate('/calendar')
      return
    }

    if (targetApp.id === 42) {
      navigate('/alemai')
      return
    }

    if (targetApp.id === 38) {
      navigate('/board')
      return
    }

    if (!targetApp.link) {
      return
    }

    window.open(targetApp.link, '_blank', 'noopener,noreferrer')
  }

  const handleRate = async (targetApp: WorkspaceFavoriteAppViewModel, rating: number) => {
    if (pendingRatingId !== null) {
      return
    }

    const previous = apps
    const optimistic = apps.map((app) =>
      app.id === targetApp.id
        ? {
            ...app,
            myRating: rating,
          }
        : app,
    )

    setPendingRatingId(targetApp.id)
    setApps(optimistic)
    setError('')

    try {
      const updated = await workspaceFavoritesController.rate(targetApp.id, rating)
      setApps((current) => current.map((app) => (app.id === updated.id ? updated : app)))
      setToast('Оценка сохранена')
    } catch (error) {
      setApps(previous)
      setError(getErrorMessage(error, 'Не удалось сохранить оценку. Попробуйте снова.'))
    } finally {
      setPendingRatingId(null)
    }
  }

  const handleClearRating = async (targetApp: WorkspaceFavoriteAppViewModel) => {
    if (pendingRatingId !== null) {
      return
    }

    const previous = apps
    setPendingRatingId(targetApp.id)
    setApps((current) => current.map((app) => (app.id === targetApp.id ? { ...app, myRating: null } : app)))
    setError('')

    try {
      const updated = await workspaceFavoritesController.clearRating(targetApp.id)
      setApps((current) => current.map((app) => (app.id === updated.id ? updated : app)))
      setToast('Оценка удалена')
    } catch (error) {
      setApps(previous)
      setError(getErrorMessage(error, 'Не удалось удалить оценку. Попробуйте снова.'))
    } finally {
      setPendingRatingId(null)
    }
  }

  return (
    <main
      className="custom-scrollbar min-h-0 flex-1 overflow-y-auto bg-[#F2F5FA]"
      style={{
        backgroundImage:
          'linear-gradient(180deg, #FFFFFF 0%, #F2F5FA 22%, #F2F5FA 100%), radial-gradient(ellipse 120% 80% at 50% -20%, rgba(99,132,232,0.12), transparent 55%)',
      }}
    >
      {error ? <AppToast variant="error" message={error} onClose={() => setError('')} /> : null}
      {toast ? <AppToast variant="success" message={toast} onClose={() => setToast('')} /> : null}

      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-6 lg:px-8 lg:py-8">
        <header className="pb-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.03em] text-[#0A1628] sm:text-[38px]">
                  Workspace
                </h1>
                <span className="inline-flex items-center rounded-full border border-[#D4E1F5] bg-white px-3 py-1 text-[13px] font-bold text-[#2C61C7] shadow-sm">
                  {filteredApps.length} приложений
                </span>
              </div>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#5A6F8E]">
                Персональный набор инструментов, задач и встреч для рабочего дня.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <label className="relative w-full sm:w-[320px]">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Поиск инструментов..."
                  className="h-11 w-full rounded-full border border-[#D8E1EF] bg-white pl-10 pr-3 text-[14px] font-semibold text-[#294869] shadow-sm outline-none transition placeholder:text-[#8CA0BE] focus:border-[#9EC2F8] focus:ring-2 focus:ring-[#D9E8FF]"
                />
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8CA0BE]">
                  <MaterialSymbol name="search" size={17} color="currentColor" />
                </span>
              </label>

              <button
                type="button"
                onClick={() => navigate('/alemstore')}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2E63D6] px-5 text-[14px] font-bold text-white shadow-[0_8px_18px_rgba(46,99,214,0.22)] transition hover:bg-[#2457C9]"
              >
                <MaterialSymbol name="add" size={18} color="#fff" />
                Добавить приложение
              </button>
            </div>
          </div>
        </header>

        {isLoading ? <div className="mt-8"><WorkspaceSkeletons /></div> : null}

        {!isLoading && apps.length === 0 ? (
          <CardShell className="mt-6 p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF4FE]">
              <MaterialSymbol name="apps" size={24} color="#1E88E5" />
            </div>
            <h2 className="text-lg font-bold text-[#0A1628]">У вас пока нет избранных приложений</h2>
            <p className="mt-2 text-sm text-[#8497B4]">После добавления в избранное приложения появятся здесь.</p>
          </CardShell>
        ) : null}

        {!isLoading && apps.length > 0 && filteredApps.length === 0 ? (
          <CardShell className="mt-6 p-10 text-center">
            <h2 className="text-lg font-bold text-[#0A1628]">Ничего не найдено</h2>
            <p className="mt-2 text-sm text-[#8497B4]">Измените поисковый запрос.</p>
          </CardShell>
        ) : null}

        {!isLoading && filteredApps.length > 0 ? (
          <section className="mt-8 space-y-10">
            <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12 lg:gap-5">
              <article className="relative isolate overflow-hidden rounded-[24px] border border-[#C8D8F0] p-5 shadow-[0_20px_50px_rgba(30,60,120,0.10)] sm:p-6 lg:col-span-8">
                <div className="pointer-events-none absolute inset-0 z-0">
                  <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${cardBg})` }} />
                  {/* <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(232,239,255,0.92)_0%,rgba(244,247,255,0.86)_46%,rgba(238,246,255,0.90)_100%)]" /> */}
                </div>

                <div className="relative z-10 mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <span className="inline-flex rounded-full border border-[#C5D4EF] bg-white/70 px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#3B5C87]">
                      Рабочий день
                    </span>
                    <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-[#0A1628] sm:text-[30px]">
                      Единое пространство
                    </h2>
                    <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#4A5F7A]">
                      Быстрый доступ к календарю, задачам и закрепленным сервисам.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#D4DFF0]/80 bg-white/60 px-4 py-3 text-right shadow-sm backdrop-blur-sm">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7A8EAA]">Сегодня</p>
                    <p className="mt-1 text-[16px] font-extrabold text-[#12243D]">{currentDateLabel}</p>
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <section className="rounded-2xl border border-white/55 bg-white/48 p-4 shadow-[0_4px_16px_rgba(15,31,58,0.04)] backdrop-blur-[2px]">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#334B70]">Календарь</h3>
                      <MaterialSymbol name="calendar_today" size={17} color="#2E60B8" />
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold text-[#4F6790]">
                      {HUB_WEEK_DAYS.map((day) => (
                        <span key={day}>{day}</span>
                      ))}
                    </div>
                    <div className="mt-1 grid grid-cols-7 gap-1 text-center text-[12px]">
                      {monthGrid.map((day, index) => (
                        <span
                          key={`${day ?? 'empty'}-${index}`}
                          className={[
                            'inline-flex h-7 items-center justify-center rounded-md font-bold',
                            day === null ? 'opacity-0' : 'text-[#3F5A82]',
                            day === currentDayOfMonth ? 'bg-[#1E88E5] text-white shadow-sm' : '',
                          ].join(' ')}
                        >
                          {day ?? '•'}
                        </span>
                      ))}
                    </div>
                  </section>
                  <section
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate('/calendar')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        navigate('/calendar')
                      }
                    }}
                    className="cursor-pointer rounded-2xl border border-white/55 bg-white/48 p-4 shadow-[0_4px_16px_rgba(15,31,58,0.04)] backdrop-blur-[2px] transition hover:border-white/80 hover:bg-white/60 active:scale-[0.995]"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#334B70]">Встречи</h3>
                      <MaterialSymbol name="event" size={17} color="#2E60B8" />
                    </div>
                    <div className="mt-3 space-y-3">
                      {hubData.events.slice(0, 3).map((event) => (
                        <div key={event.id} className="flex items-start gap-3 rounded-xl bg-[#F4F8FF] px-3 py-2">
                          <span className="w-12 text-[13px] font-bold text-[#2E60B8]">{event.time}</span>
                          <span className="h-6 w-0.5 rounded bg-[#68D6B6]" />
                          <span className="truncate text-[14px] font-bold text-[#0F1F36]">{event.title}</span>
                        </div>
                      ))}
                      {hubData.events.length === 0 ? (
                        <p className="text-[13px] font-semibold text-[#3F5A82]">На сегодня встреч нет</p>
                      ) : null}
                    </div>
                  </section>
                  <section
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate('/board')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        navigate('/board')
                      }
                    }}
                    className="cursor-pointer rounded-2xl border border-white/55 bg-white/48 p-4 shadow-[0_4px_16px_rgba(15,31,58,0.04)] backdrop-blur-[2px] transition hover:border-white/80 hover:bg-white/60 active:scale-[0.995]"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#334B70]">Задачи</h3>
                      <MaterialSymbol name="view_kanban" size={17} color="#2E60B8" />
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {hubData.tasks.slice(0, 3).map((task) => (
                        <div key={task.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F8FF] px-3 py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#1E88E5]" />
                            <span className="truncate text-[14px] font-bold text-[#0F1F36]">{task.title}</span>
                          </div>
                          <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#5A6F8E]">
                            {task.status}
                          </span>
                        </div>
                      ))}
                      {hubData.tasks.length === 0 ? (
                        <p className="text-[13px] font-semibold text-[#3F5A82]">Активных задач нет</p>
                      ) : null}
                    </div>
                  </section>
                </div>
              </article>

              {sideApp ? (
                <div
                  className={[
                    dragOverAppId === sideApp.id ? 'rounded-2xl ring-2 ring-[#1E88E5]/35 ring-offset-2 ring-offset-[#F2F5FA]' : '',
                    'lg:col-span-4',
                  ].join(' ')}
                >
                  <WorkspaceAppCard
                    app={sideApp}
                    variant="rail"
                    draggable={reorderAllowed && !isReordering && removingId === null}
                    isRemoving={removingId === sideApp.id}
                    isRatingPending={pendingRatingId === sideApp.id}
                    onOpen={handleOpen}
                    onRate={(target, rating) => {
                      void handleRate(target, rating)
                    }}
                    onClearRating={(target) => {
                      void handleClearRating(target)
                    }}
                    onDragStart={setDraggedAppId}
                    onDragOver={setDragOverAppId}
                    onDrop={(targetId) => {
                      void handleDrop(targetId)
                    }}
                    onDragEnd={() => {
                      setDraggedAppId(null)
                      setDragOverAppId(null)
                    }}
                    onRemove={(appId) => {
                      void handleRemove(appId)
                    }}
                  />
                </div>
              ) : null}
            </div>

            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#12243D] sm:text-[22px]">
                  Закрепленные приложения
                </h2>
                {!reorderAllowed ? (
                  <p className="text-[13px] font-medium text-[#6B7F9A]">Перетаскивание доступно без поиска</p>
                ) : null}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {remainingApps.map((app) => (
                  <div key={app.id} className={dragOverAppId === app.id ? 'rounded-2xl ring-2 ring-[#1E88E5]/35 ring-offset-2 ring-offset-[#F2F5FA]' : ''}>
                    <WorkspaceAppCard
                      app={app}
                      variant="compact"
                      draggable={reorderAllowed && !isReordering && removingId === null}
                      isRemoving={removingId === app.id}
                      isRatingPending={pendingRatingId === app.id}
                      onOpen={handleOpen}
                      onRate={(target, rating) => {
                        void handleRate(target, rating)
                      }}
                      onClearRating={(target) => {
                        void handleClearRating(target)
                      }}
                      onDragStart={setDraggedAppId}
                      onDragOver={setDragOverAppId}
                      onDrop={(targetId) => {
                        void handleDrop(targetId)
                      }}
                      onDragEnd={() => {
                        setDraggedAppId(null)
                        setDragOverAppId(null)
                      }}
                      onRemove={(appId) => {
                        void handleRemove(appId)
                      }}
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => navigate('/alemstore')}
                  className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#CEDAEA] bg-white text-center shadow-[0_1px_6px_rgba(15,31,58,0.04)] transition hover:border-[#9DB7DF] hover:bg-[#F9FBFF]"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#D8E2F0] bg-[#FBFDFF] text-[#7B90AF]">
                    <MaterialSymbol name="add" size={20} color="currentColor" />
                  </span>
                  <h3 className="text-[22px] font-bold text-[#1A2B46] sm:text-[20px]">Добавить приложение</h3>
                  <p className="max-w-[220px] text-[14px] text-[#6F84A4]">Откройте каталог, чтобы закрепить новые инструменты.</p>
                </button>
              </div>
            </section>
          </section>
        ) : null}
      </div>
    </main>
  )
}
