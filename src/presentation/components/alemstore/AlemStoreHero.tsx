import { useState, type MouseEvent } from 'react'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import type { AlemStoreAppViewModel } from '../../view-models/AlemStoreViewModel'

interface AlemStoreHeroProps {
  apps: AlemStoreAppViewModel[]
  pendingId: number | null
  pendingRatingId: number | null
  onOpen: (app: AlemStoreAppViewModel) => void
  onToggleFavorite: (app: AlemStoreAppViewModel) => void
  onRate: (app: AlemStoreAppViewModel, rating: number) => void
  onClearRating: (app: AlemStoreAppViewModel) => void
}

function HeroRatingStrip({
  app,
  isPending,
  onRate,
  onClearRating,
}: {
  app: AlemStoreAppViewModel
  isPending: boolean
  onRate: (app: AlemStoreAppViewModel, rating: number) => void
  onClearRating: (app: AlemStoreAppViewModel) => void
}) {
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const previewRating = hoverRating ?? app.myRating

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#D4DFF0]/80 bg-white/50 px-2.5 py-2 backdrop-blur-sm">
      <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#5A6F8E]">Ваша оценка</span>
      <div className="flex items-center gap-0.5" onMouseLeave={() => setHoverRating(null)}>
        {Array.from({ length: 5 }).map((_, index) => {
          const value = index + 1
          const isActive = (previewRating ?? 0) >= value
          return (
            <button
              key={value}
              type="button"
              disabled={isPending}
              onMouseEnter={() => setHoverRating(value)}
              onFocus={() => setHoverRating(value)}
              onBlur={() => setHoverRating(null)}
              onClick={() => onRate(app, value)}
              className={[
                'h-6 w-6 text-[17px] leading-none transition active:scale-95',
                isPending ? 'cursor-not-allowed opacity-50' : 'hover:scale-110',
                isActive ? 'text-[#F59E0B]' : 'text-[#B8C5D8]',
              ].join(' ')}
              aria-label={`Оценить на ${value}`}
            >
              ★
            </button>
          )
        })}
      </div>
      {app.myRating !== null ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => onClearRating(app)}
          className="text-[11px] font-semibold text-[#4A6080] underline decoration-dotted underline-offset-2 hover:text-[#12243D] disabled:opacity-50"
        >
          Сбросить
        </button>
      ) : null}
    </div>
  )
}

function AppIcon({ app, size = 'large' }: { app: AlemStoreAppViewModel; size?: 'large' | 'small' }) {
  const hasPhoto = Boolean(app.appPhoto)
  const box =
    size === 'large'
      ? 'h-[88px] w-[88px] sm:h-[104px] sm:w-[104px] rounded-[22px] p-2.5'
      : 'h-14 w-14 rounded-xl p-1.5'

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-white/40 bg-white/90 shadow-[0_8px_32px_rgba(15,40,90,0.12)] backdrop-blur-sm ${box}`}
    >
      {hasPhoto ? (
        <img src={app.appPhoto as string} alt="" className="h-full w-full object-contain" />
      ) : (
        <MaterialSymbol name="apps" size={size === 'large' ? 40 : 24} color="#2A5DB0" />
      )}
    </div>
  )
}

function SideTile({
  app,
  isPending,
  isPendingRating,
  onOpen,
  onToggleFavorite,
  onRate,
  onClearRating,
}: {
  app: AlemStoreAppViewModel
  isPending: boolean
  isPendingRating: boolean
  onOpen: (app: AlemStoreAppViewModel) => void
  onToggleFavorite: (app: AlemStoreAppViewModel) => void
  onRate: (app: AlemStoreAppViewModel, rating: number) => void
  onClearRating: (app: AlemStoreAppViewModel) => void
}) {
  const canOpen = Boolean(app.link) || app.id === 38
  const rating =
    app.ratingCount > 0 ? `${app.averageRating.toFixed(1)} ★ (${app.ratingCount})` : 'Нет оценок'

  const handleTileClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canOpen) return
    if ((event.target as HTMLElement).closest('button')) return
    onOpen(app)
  }

  return (
    <div
      role="presentation"
      onClick={handleTileClick}
      className={[
        'flex items-center gap-3 rounded-2xl border border-[#E2EAF5] bg-white/95 p-3 shadow-[0_4px_16px_rgba(15,31,58,0.04)] transition hover:border-[#CED9EC]',
        canOpen ? 'cursor-pointer hover:shadow-[0_8px_24px_rgba(15,31,58,0.08)]' : '',
      ].join(' ')}
    >
      <AppIcon app={app} size="small" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-bold text-[#12243D]">{app.appName}</p>
        <p className="mt-0.5 text-[12px] font-medium text-[#6B7F9A]">{rating}</p>
        <HeroRatingStrip app={app} isPending={isPendingRating} onRate={onRate} onClearRating={onClearRating} />
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <button
          type="button"
          disabled={isPending}
          onClick={() => onToggleFavorite(app)}
          aria-label={app.isFavorite ? 'Убрать из избранного' : 'В избранное'}
          className={[
            'inline-flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:opacity-50',
            app.isFavorite
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]'
              : 'border-[#E3EAF5] bg-[#F8FAFF] text-[#8CA0BE]',
          ].join(' ')}
        >
          <MaterialSymbol name={isPending ? 'hourglass_top' : 'star'} size={18} color="currentColor" />
        </button>
        {canOpen ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpen(app)
            }}
            className="sr-only"
          >
            Открыть {app.appName}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default function AlemStoreHero({
  apps,
  pendingId,
  pendingRatingId,
  onOpen,
  onToggleFavorite,
  onRate,
  onClearRating,
}: AlemStoreHeroProps) {
  if (apps.length === 0) {
    return null
  }

  const primary = apps[0]
  const side = apps.slice(1, 4)
  const canOpenPrimary = Boolean(primary.link) || primary.id === 38
  const primaryRating =
    primary.ratingCount > 0
      ? `${primary.averageRating.toFixed(1)} из 5 · ${primary.ratingCount} оценок`
      : 'Пока без оценок'
  const primaryTag = primary.tags.find((t) => t.trim())?.trim()

  const handlePrimaryCardClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canOpenPrimary) return
    if ((event.target as HTMLElement).closest('button')) return
    onOpen(primary)
  }

  return (
    <section className="mb-10" aria-label="Рекомендуемые приложения">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#12243D] sm:text-[22px]">Рекомендуем</h2>
        <p className="text-[13px] font-medium text-[#6B7F9A]">Подборка по порядку каталога и вашим фильтрам</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <div
          onClick={handlePrimaryCardClick}
          className={[
            'relative overflow-hidden rounded-[24px] border border-[#C8D8F0] bg-[linear-gradient(135deg,#E8EFFF_0%,#F4F7FF_42%,#EEF6FF_100%)] p-6 shadow-[0_20px_50px_rgba(30,60,120,0.12)] lg:col-span-7 lg:min-h-[300px] lg:p-8',
            canOpenPrimary ? 'cursor-pointer transition hover:border-[#A8BFE8] hover:shadow-[0_24px_56px_rgba(30,60,120,0.16)]' : '',
          ].join(' ')}
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, rgba(99,132,232,0.18), transparent 45%), radial-gradient(circle at 10% 80%, rgba(56,189,248,0.12), transparent 40%)',
          }}
        >
          <div className="relative flex h-full flex-col gap-6 sm:flex-row sm:items-center">
            <AppIcon app={primary} size="large" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start gap-2">
                {primaryTag ? (
                  <span className="rounded-full border border-[#C5D4EF] bg-white/70 px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#3B5C87]">
                    {primaryTag}
                  </span>
                ) : null}
                {primary.isFavorite ? (
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                    В избранном
                  </span>
                ) : null}
              </div>
              <h3 className="mt-3 text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#0A1628] sm:text-[30px]">
                {primary.appName}
              </h3>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#4A5F7A]">{primaryRating}</p>
              <HeroRatingStrip
                app={primary}
                isPending={pendingRatingId === primary.id}
                onRate={onRate}
                onClearRating={onClearRating}
              />
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={pendingId === primary.id}
                  onClick={() => onToggleFavorite(primary)}
                  className={[
                    'inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 px-6 text-[14px] font-bold backdrop-blur-sm transition disabled:opacity-50',
                    primary.isFavorite
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]'
                      : 'border-[#12243D]/15 bg-white/80 text-[#12243D] hover:bg-white',
                  ].join(' ')}
                >
                  <MaterialSymbol
                    name={pendingId === primary.id ? 'hourglass_top' : primary.isFavorite ? 'star' : 'star_outline'}
                    size={20}
                    color="currentColor"
                  />
                  {primary.isFavorite ? 'В избранном' : 'В избранное'}
                </button>
                {canOpenPrimary ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpen(primary)
                    }}
                    className="sr-only"
                  >
                    Открыть {primary.appName}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {side.length > 0 ? (
          <div className="flex flex-col gap-3 lg:col-span-5 lg:justify-between">
            {side.map((app) => (
              <SideTile
                key={app.id}
                app={app}
                isPending={pendingId === app.id}
                isPendingRating={pendingRatingId === app.id}
                onOpen={onOpen}
                onToggleFavorite={onToggleFavorite}
                onRate={onRate}
                onClearRating={onClearRating}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
