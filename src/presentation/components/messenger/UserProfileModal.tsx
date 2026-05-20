import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type {
  CreateUserReviewInput,
  UserDirectoryEducationItem,
  UserDirectoryLicenseCertificationItem,
  UserDirectoryReviewStats,
  UserDirectoryUserDetails,
} from '../../../infrastructure/repositories/HttpUserDirectoryRepository'
import MS from '../../../shared/ui/MaterialSymbol'
import { getErrorMessage } from '../../../shared/utils/getErrorMessage'
import { C } from '../../pages/dashboard/model/constants'
import MessengerAvatar from './MessengerAvatar'
import { getInitials, getSeed } from './utils'
import AvatarLightbox from './AvatarLightbox'
import { MESSENGER_VIDEO_CALLS_ENABLED } from './featureFlags'

interface UserProfileModalProps {
  isOpen: boolean
  user: UserDirectoryUserDetails | null
  currentUserId: number | null
  isOnline: boolean
  isLoading: boolean
  error: string
  onRetry: () => void
  onClose: () => void
  onOpenChat: () => void
  onOpenUserProfile: (userId: number) => void
  onSubmitReview: (input: CreateUserReviewInput) => Promise<void>
  onCall?: () => void
  /** Р•СЃР»Рё РµСЃС‚СЊ Р»РёС‡РЅС‹Р№ С‡Р°С‚ СЃ РїРѕР»СЊР·РѕРІР°С‚РµР»РµРј вЂ” РїРѕРєР°Р·Р°С‚СЊ РїРµСЂРµРєР»СЋС‡Р°С‚РµР»СЊ push (mute API). */
  personalChatMute?: { isMuted: boolean; busy: boolean; onToggle: () => void } | null
}

type ReviewNoticeTone = 'success' | 'error'
type ReviewDraft = Omit<CreateUserReviewInput, 'targetUserId'>
type ReviewDraftKey = keyof ReviewDraft
type ReviewStatKey =
  | 'avgDataFluency'
  | 'avgProjectManagement'
  | 'avgDigitalProficiency'
  | 'avgCrisisCommunication'
  | 'avgServiceDesignThinking'

interface ReviewCriterion {
  key: ReviewDraftKey
  statKey: ReviewStatKey
  label: string
  description: string
  icon: string
  accent: string
  tint: string
}



const REVIEW_CRITERIA: ReviewCriterion[] = [
  {
    key: 'dataFluency',
    statKey: 'avgDataFluency',
    label: 'Р Р°Р±РѕС‚Р° СЃ РґР°РЅРЅС‹РјРё',
    description: 'РќР°СЃРєРѕР»СЊРєРѕ СѓРІРµСЂРµРЅРЅРѕ С‡РµР»РѕРІРµРє Р°РЅР°Р»РёР·РёСЂСѓРµС‚ Рё РёСЃРїРѕР»СЊР·СѓРµС‚ РґР°РЅРЅС‹Рµ РІ СЂР°Р±РѕС‚Рµ.',
    icon: 'analytics',
    accent: '#0F766E',
    tint: '#ECFDF5',
  },
  {
    key: 'projectManagement',
    statKey: 'avgProjectManagement',
    label: 'РЈРїСЂР°РІР»РµРЅРёРµ РїСЂРѕРµРєС‚Р°РјРё',
    description: 'РћСЂРіР°РЅРёР·Р°С†РёСЏ Р·Р°РґР°С‡, СЃСЂРѕРєРѕРІ, РїСЂРёРѕСЂРёС‚РµС‚РѕРІ Рё РґРѕРІРµРґРµРЅРёРµ СЂР°Р±РѕС‚С‹ РґРѕ СЂРµР·СѓР»СЊС‚Р°С‚Р°.',
    icon: 'leaderboard',
    accent: '#2563EB',
    tint: '#EFF6FF',
  },
  {
    key: 'digitalProficiency',
    statKey: 'avgDigitalProficiency',
    label: 'Р¦РёС„СЂРѕРІР°СЏ РіСЂР°РјРѕС‚РЅРѕСЃС‚СЊ',
    description: 'РЈРјРµРЅРёРµ Р±С‹СЃС‚СЂРѕ СЂР°Р±РѕС‚Р°С‚СЊ СЃ С†РёС„СЂРѕРІС‹РјРё РёРЅСЃС‚СЂСѓРјРµРЅС‚Р°РјРё Рё СЃРµСЂРІРёСЃР°РјРё.',
    icon: 'videocam',
    accent: '#7C3AED',
    tint: '#F5F3FF',
  },
  {
    key: 'crisisCommunication',
    statKey: 'avgCrisisCommunication',
    label: 'РљРѕРјРјСѓРЅРёРєР°С†РёСЏ РІ СЃР»РѕР¶РЅС‹С… СЃРёС‚СѓР°С†РёСЏС…',
    description: 'РЎРїРѕРєРѕР№СЃС‚РІРёРµ, СЏСЃРЅРѕСЃС‚СЊ Рё РєРѕРЅСЃС‚СЂСѓРєС‚РёРІРЅРѕСЃС‚СЊ РІ РЅР°РїСЂСЏР¶РµРЅРЅС‹С… СЂР°Р±РѕС‡РёС… РјРѕРјРµРЅС‚Р°С….',
    icon: 'warning',
    accent: '#C2410C',
    tint: '#FFF7ED',
  },
  {
    key: 'serviceDesignThinking',
    statKey: 'avgServiceDesignThinking',
    label: 'РЎРµСЂРІРёСЃРЅРѕРµ РјС‹С€Р»РµРЅРёРµ',
    description: 'РћСЂРёРµРЅС‚Р°С†РёСЏ РЅР° РїРѕР»СЊР·Сѓ РґР»СЏ РєРѕРјР°РЅРґС‹, РєР»РёРµРЅС‚РѕРІ Рё РІРЅСѓС‚СЂРµРЅРЅРёС… РїСЂРѕС†РµСЃСЃРѕРІ.',
    icon: 'emoji_events',
    accent: '#B45309',
    tint: '#FFFBEB',
  },
]

const REVIEW_LEVEL_LABELS: Record<number, string> = {
  0: 'РќРµ РІС‹Р±СЂР°РЅРѕ',
  1: 'РќСѓР¶РЅРѕ СѓСЃРёР»РµРЅРёРµ',
  2: 'Р‘Р°Р·РѕРІС‹Р№ СѓСЂРѕРІРµРЅСЊ',
  3: 'РЈРІРµСЂРµРЅРЅРѕ',
  4: 'РЎРёР»СЊРЅРѕ',
  5: 'РћС‚Р»РёС‡РЅРѕ',
}

const noticeStyles: Record<ReviewNoticeTone, { background: string; border: string; text: string }> = {
  success: {
    background: '#ECFDF5',
    border: '#BBF7D0',
    text: '#15803D',
  },
  error: {
    background: '#FFF1F2',
    border: '#FECDD3',
    text: '#BE123C',
  },
}

const createEmptyReviewDraft = (): ReviewDraft => ({
  dataFluency: 0,
  projectManagement: 0,
  digitalProficiency: 0,
  crisisCommunication: 0,
  serviceDesignThinking: 0,
})

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) {
    return '-'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString('ru-RU', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}


const formatReviewPeriod = (value: string): string => {
  switch (value) {
    case 'current_month':
      return 'С‚РµРєСѓС‰РёР№ РјРµСЃСЏС†'
    case 'previous_month':
      return 'РїСЂРѕС€Р»С‹Р№ РјРµСЃСЏС†'
    case 'current_quarter':
      return 'С‚РµРєСѓС‰РёР№ РєРІР°СЂС‚Р°Р»'
    case 'current_year':
      return 'С‚РµРєСѓС‰РёР№ РіРѕРґ'
    default:
      return value ? value.replace(/_/g, ' ') : 'РїРµСЂРёРѕРґ РЅРµ СѓРєР°Р·Р°РЅ'
  }
}

const formatPresenceLabel = (isOnline: boolean): string => (isOnline ? 'Р’ СЃРµС‚Рё' : 'РќРµ РІ СЃРµС‚Рё')

const profileMonthYearFormatter = new Intl.DateTimeFormat('ru-RU', {
  month: 'short',
  year: 'numeric',
})

const formatProfileDateRange = (startDate: string, endDate: string | null | undefined): string => {
  const start = new Date(startDate)
  if (Number.isNaN(start.getTime())) {
    return ''
  }

  const startLabel = profileMonthYearFormatter.format(start)
  if (!endDate) {
    return `${startLabel} - РЅР°СЃС‚РѕСЏС‰РµРµ РІСЂРµРјСЏ`
  }

  const end = new Date(endDate)
  if (Number.isNaN(end.getTime())) {
    return startLabel
  }

  return `${startLabel} - ${profileMonthYearFormatter.format(end)}`
}

const formatProfileIssueDate = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return `Р’С‹РґР°РЅ ${profileMonthYearFormatter.format(date)}`
}

const isProfileAttachmentImage = (contentType: string | null | undefined): boolean =>
  typeof contentType === 'string' && contentType.startsWith('image/')

const getMetricValue = (stats: UserDirectoryReviewStats | null | undefined, statKey: ReviewStatKey): number | null => {
  if (!stats || stats.reviewCount <= 0) {
    return null
  }

  const value = stats[statKey]
  return Number.isFinite(value) ? value : null
}

const getOverallReviewScore = (stats: UserDirectoryReviewStats | null | undefined): number | null => {
  if (!stats || stats.reviewCount <= 0) {
    return null
  }

  const values = REVIEW_CRITERIA
    .map((criterion) => stats[criterion.statKey])
    .filter((value) => Number.isFinite(value))

  if (values.length === 0) {
    return null
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length
}

const ActionCard = ({
  icon,
  label,
  onClick,
  interactive = true,
}: {
  icon: string
  label: string
  onClick?: () => void
  interactive?: boolean
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!interactive}
    style={{
      height: 92,
      borderRadius: 18,
      border: `1px solid ${C.borderLight}`,
      background: '#FFFFFF',
      display: 'grid',
      placeItems: 'center',
      gap: 6,
      boxShadow: '0 10px 26px rgba(10,22,40,0.04)',
      color: C.blue,
      cursor: interactive ? 'pointer' : 'default',
      opacity: interactive ? 1 : 0.58,
      padding: '10px 12px',
    }}
  >
    <MS name={icon} size={24} color={C.blue} />
    <span style={{ fontSize: 13, fontWeight: 800, color: C.blue }}>{label}</span>
  </button>
)

const ProfileSectionLabel = ({ children }: { children: ReactNode }) => (
  <div
    style={{
      padding: '18px 18px 8px',
      fontSize: 12,
      fontWeight: 900,
      letterSpacing: '0.08em',
      color: C.inkMuted,
    }}
  >
    {children}
  </div>
)

const ProfileSectionEmpty = ({ message }: { message: string }) => (
  <div
    style={{
      borderRadius: 22,
      border: `1px dashed ${C.borderLight}`,
      background: '#F9FBFF',
      padding: '18px 16px',
      fontSize: 13,
      lineHeight: 1.6,
      color: C.inkMuted,
      textAlign: 'center',
    }}
  >
    {message}
  </div>
)

function EducationPreviewCard({ item }: { item: UserDirectoryEducationItem }) {
  const subtitle = [item.degree, item.fieldOfStudy].filter(Boolean).join(', ')
  const period = formatProfileDateRange(item.startDate, item.endDate)

  return (
    <article
      style={{
        borderRadius: 24,
        border: `1px solid ${C.borderLight}`,
        background: 'linear-gradient(135deg, #FFFFFF 0%, #F7FAFF 100%)',
        padding: 18,
        display: 'flex',
        gap: 14,
        alignItems: 'flex-start',
        boxShadow: '0 14px 32px rgba(10,22,40,0.05)',
      }}
    >
      <MessengerAvatar
        initials={getInitials(item.schoolName)}
        imageUrl={item.schoolAvatarUrl}
        size={56}
        seed={getSeed(item.schoolName)}
      />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: C.ink, lineHeight: 1.12 }}>{item.schoolName}</div>
            {subtitle ? (
              <div style={{ marginTop: 6, fontSize: 14, color: C.inkMuted, lineHeight: 1.45 }}>{subtitle}</div>
            ) : null}
          </div>
          {period ? (
            <span
              style={{
                padding: '6px 10px',
                borderRadius: 999,
                background: '#EEF6FF',
                color: C.blue,
                fontSize: 11,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {period}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  )
}

function LicensePreviewCard({ item }: { item: UserDirectoryLicenseCertificationItem }) {
  const issueDate = formatProfileIssueDate(item.issueDate)
  const hasPreview = Boolean(item.attachmentDownloadUrl) && isProfileAttachmentImage(item.attachmentContentType)

  return (
    <article
      style={{
        borderRadius: 24,
        border: `1px solid ${C.borderLight}`,
        background: 'linear-gradient(135deg, #FFFFFF 0%, #FCFDFF 100%)',
        padding: 18,
        display: 'flex',
        gap: 14,
        alignItems: 'flex-start',
        boxShadow: '0 14px 32px rgba(10,22,40,0.05)',
      }}
    >
      <MessengerAvatar initials={getInitials(item.name)} imageUrl={item.avatarUrl} size={56} seed={getSeed(item.name)} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: C.ink, lineHeight: 1.12 }}>{item.name}</div>
            <div style={{ marginTop: 6, fontSize: 14, color: C.inkMuted, lineHeight: 1.45 }}>{item.issuingOrganization}</div>
            {issueDate ? (
              <div style={{ marginTop: 6, fontSize: 13, color: C.inkFaint, lineHeight: 1.45 }}>{issueDate}</div>
            ) : null}
          </div>
          {item.skillName ? (
            <span
              style={{
                padding: '6px 10px',
                borderRadius: 999,
                background: '#F6F8FB',
                color: C.inkMuted,
                fontSize: 11,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {item.skillName}
            </span>
          ) : null}
        </div>

        {item.attachmentFileName || item.attachmentDownloadUrl ? (
          <div
            style={{
              marginTop: 14,
              borderRadius: 18,
              border: `1px solid ${C.borderLight}`,
              background: '#FBFDFF',
              padding: 12,
              display: 'flex',
              gap: 12,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            {hasPreview ? (
              <a
                href={item.attachmentDownloadUrl ?? undefined}
                target="_blank"
                rel="noreferrer"
                style={{
                  width: 84,
                  height: 64,
                  borderRadius: 14,
                  overflow: 'hidden',
                  border: `1px solid ${C.borderLight}`,
                  background: '#FFFFFF',
                  flexShrink: 0,
                }}
              >
                <img
                  src={item.attachmentDownloadUrl ?? undefined}
                  alt={item.attachmentFileName ?? item.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </a>
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  background: '#EFF6FF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: C.blue,
                  flexShrink: 0,
                }}
              >
                <MS name="description" size={24} color={C.blue} />
              </div>
            )}

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: C.ink, lineHeight: 1.35 }}>
                {item.attachmentFileName ?? 'Р¤Р°Р№Р» РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ'}
              </div>
              <div style={{ marginTop: 4, fontSize: 12, color: C.inkMuted, lineHeight: 1.45 }}>
                {item.attachmentContentType ?? 'Р”РѕРєСѓРјРµРЅС‚ РґРѕСЃС‚СѓРїРµРЅ РґР»СЏ РїСЂРѕСЃРјРѕС‚СЂР°'}
              </div>
            </div>

            {item.attachmentDownloadUrl ? (
              <a
                href={item.attachmentDownloadUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  height: 36,
                  padding: '0 14px',
                  borderRadius: 999,
                  border: `1px solid ${C.borderLight}`,
                  background: '#FFFFFF',
                  color: C.blue,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 800,
                  textDecoration: 'none',
                }}
              >
                <MS name="open_in_new" size={16} color={C.blue} />
                РћС‚РєСЂС‹С‚СЊ
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}

const InfoRow = ({
  label,
  value,
  accent = false,
  onClick,
  showChevron = false,
}: {
  label: string
  value: string
  accent?: boolean
  onClick?: () => void
  showChevron?: boolean
}) => {
  const content = (
    <>
      <span style={{ fontSize: 14, color: C.ink, fontWeight: 500 }}>{label}</span>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
          maxWidth: '70%',
          justifyContent: 'flex-end',
        }}
      >
        <span
          style={{
            fontSize: 14,
            color: accent ? C.blue : C.inkMuted,
            fontWeight: accent ? 700 : 500,
            textAlign: 'right',
            lineHeight: 1.45,
            wordBreak: 'break-word',
          }}
        >
          {value}
        </span>
        {showChevron ? <MS name="chevron_right" size={18} color={C.inkFaint} /> : null}
      </div>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={{
          width: '100%',
          minHeight: 56,
          border: 'none',
          background: '#FFFFFF',
          padding: '0 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        {content}
      </button>
    )
  }

  return (
    <div
      style={{
        minHeight: 56,
        background: '#FFFFFF',
        padding: '0 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      {content}
    </div>
  )
}

function ReviewScoreRow({
  criterion,
  value,
  disabled,
  onChange,
}: {
  criterion: ReviewCriterion
  value: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  const [hoverValue, setHoverValue] = useState<number | null>(null)
  const previewValue = (disabled ? null : hoverValue) ?? value

  return (
    <div
      style={{
        borderRadius: 20,
        border: `1px solid ${criterion.accent}22`,
        background: '#FFFFFF',
        padding: 18,
        display: 'grid',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            background: criterion.tint,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <MS name={criterion.icon} size={20} color={criterion.accent} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: C.ink }}>{criterion.label}</div>
          <div style={{ marginTop: 4, fontSize: 12, lineHeight: 1.5, color: C.inkMuted }}>
            {criterion.description}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((score) => {
            const active = previewValue >= score

            return (
              <button
                key={score}
                type="button"
                disabled={disabled}
                onMouseEnter={() => setHoverValue(score)}
                onMouseLeave={() => setHoverValue(null)}
                onFocus={() => setHoverValue(score)}
                onBlur={() => setHoverValue(null)}
                onClick={() => onChange(score)}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  border: `1px solid ${active ? `${criterion.accent}33` : C.borderLight}`,
                  background: active ? criterion.tint : '#F8FAFD',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: disabled ? 'default' : 'pointer',
                  transition: 'transform 120ms ease, background 120ms ease, border-color 120ms ease',
                  transform: active ? 'translateY(-1px)' : 'none',
                  padding: 0,
                }}
                aria-label={`${criterion.label}: ${score}`}
                title={`${score} РёР· 5`}
              >
                <span
                  style={{
                    fontSize: 20,
                    lineHeight: 1,
                    color: active ? criterion.accent : '#C7D2E4',
                  }}
                >
                  в…
                </span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            minWidth: 122,
            height: 34,
            padding: '0 12px',
            borderRadius: 999,
            background: criterion.tint,
            color: criterion.accent,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {REVIEW_LEVEL_LABELS[previewValue] ?? 'РќРµ РІС‹Р±СЂР°РЅРѕ'}
        </div>
      </div>
    </div>
  )
}

function ReviewStatCard({
  criterion,
  stats,
}: {
  criterion: ReviewCriterion
  stats: UserDirectoryReviewStats | null | undefined
}) {
  const value = getMetricValue(stats, criterion.statKey)
  const displayValue = value === null ? 'вЂ”' : value.toFixed(1)

  return (
    <div
      style={{
        minHeight: 122,
        borderRadius: 20,
        border: `1px solid ${criterion.accent}1F`,
        background: '#FFFFFF',
        padding: 16,
        display: 'grid',
        alignContent: 'space-between',
        gap: 14,
        boxShadow: '0 16px 34px rgba(10,22,40,0.05)',
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          background: criterion.tint,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MS name={criterion.icon} size={20} color={criterion.accent} />
      </div>

      <div>
        <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.4, color: C.ink }}>{criterion.label}</div>
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontSize: 24, fontWeight: 900, color: criterion.accent }}>{displayValue}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: C.inkMuted }}>/ 5</span>
        </div>
      </div>
    </div>
  )
}

const sheetButtonStyle: CSSProperties = {
  height: 44,
  borderRadius: 14,
  fontSize: 14,
  fontWeight: 800,
  cursor: 'pointer',
}

export default function UserProfileModal({
  isOpen,
  user,
  currentUserId,
  isOnline,
  isLoading,
  error,
  onRetry,
  onClose,
  onOpenChat,
  onOpenUserProfile,
  onSubmitReview,
  onCall,
}: UserProfileModalProps) {
  const [isReviewSheetOpen, setIsReviewSheetOpen] = useState(false)
  const [reviewDraft, setReviewDraft] = useState<ReviewDraft>(() => createEmptyReviewDraft())
  const [reviewError, setReviewError] = useState('')
  const [reviewNotice, setReviewNotice] = useState<{ tone: ReviewNoticeTone; message: string } | null>(null)
  const [isSubmittingReview, setIsSubmittingReview] = useState(false)
  const [isAvatarZoomed, setIsAvatarZoomed] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setIsReviewSheetOpen(false)
      setReviewDraft(createEmptyReviewDraft())
      setReviewError('')
      setReviewNotice(null)
      setIsSubmittingReview(false)
      setIsAvatarZoomed(false)
      return
    }

    setIsReviewSheetOpen(false)
    setReviewDraft(createEmptyReviewDraft())
    setReviewError('')
    setReviewNotice(null)
    setIsSubmittingReview(false)
    setIsAvatarZoomed(false)
  }, [isOpen, user?.id])

  const title = user?.fullName || user?.username || (user ? `User ${user.id}` : 'РџСЂРѕС„РёР»СЊ')
  const username = user?.username ? `@${user.username}` : '@username'
  const bossId = user?.bossId ?? null
  const isVirtualProfile = Boolean(user && user.id <= 0)
  const isOwnProfile = Boolean(user && currentUserId !== null && user.id === currentUserId)
  const canReviewProfile = Boolean(user && user.id > 0 && !user.isSupport)
  const reviewSummary = user?.reviewStats
    ? `${user.reviewStats.reviewCount} РѕС‚Р·С‹РІРѕРІ Р·Р° ${formatReviewPeriod(user.reviewStats.period)}`
    : 'РџРѕРєР° РЅРµС‚ Р°РіСЂРµРіРёСЂРѕРІР°РЅРЅРѕР№ СЃС‚Р°С‚РёСЃС‚РёРєРё РїРѕ РѕС‚Р·С‹РІР°Рј'
  const overallReviewScore = useMemo(() => getOverallReviewScore(user?.reviewStats), [user?.reviewStats])
  const completedReviewCriteriaCount = useMemo(
    () => REVIEW_CRITERIA.filter((criterion) => reviewDraft[criterion.key] > 0).length,
    [reviewDraft],
  )

  if (!isOpen) {
    return null
  }

  const handleOpenReviewSheet = () => {
    if (!canReviewProfile || !user || user.hasReviewedThisMonth) {
      return
    }

    setReviewError('')
    setReviewNotice(null)
    setIsReviewSheetOpen(true)
  }

  const handleUpdateReviewScore = (key: ReviewDraftKey, value: number) => {
    setReviewError('')
    setReviewDraft((previous) => ({
      ...previous,
      [key]: value,
    }))
  }

  const handleSubmitReview = async () => {
    if (!user || !canReviewProfile) {
      return
    }

    if (completedReviewCriteriaCount < REVIEW_CRITERIA.length) {
      setReviewError('РџРѕР¶Р°Р»СѓР№СЃС‚Р°, РѕС†РµРЅРёС‚Рµ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ РїРѕ РІСЃРµРј РїСЏС‚Рё РєСЂРёС‚РµСЂРёСЏРј.')
      return
    }

    setIsSubmittingReview(true)
    setReviewError('')

    try {
      await onSubmitReview({
        targetUserId: user.id,
        ...reviewDraft,
      })
      setReviewDraft(createEmptyReviewDraft())
      setIsReviewSheetOpen(false)
      setReviewNotice({
        tone: 'success',
        message: 'РћС‚Р·С‹РІ РѕС‚РїСЂР°РІР»РµРЅ. РЎС‚Р°С‚РёСЃС‚РёРєР° РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ РѕР±РЅРѕРІР»РµРЅР°.',
      })
    } catch (submitError) {
      setReviewError(getErrorMessage(submitError, 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РїСЂР°РІРёС‚СЊ РѕС‚Р·С‹РІ. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰Рµ СЂР°Р·.'))
    } finally {
      setIsSubmittingReview(false)
    }
  }

  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 560,
          background: 'rgba(10,22,40,0.18)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
        onClick={onClose}
      >
        <div
          style={{
            width: 760,
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(90vh, 920px)',
            borderRadius: 28,
            background: '#F5F7FB',
            boxShadow: '0 28px 80px rgba(10,22,40,0.16)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
          }}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '44px 1fr 44px',
              alignItems: 'center',
              padding: '18px 18px 10px',
              background: '#FFFFFF',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                border: 'none',
                background: 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <MS name="chevron_left" size={20} color={C.ink} />
            </button>
            <div style={{ textAlign: 'center', fontSize: 16, fontWeight: 900, color: C.ink }}>РџСЂРѕС„РёР»СЊ</div>
            <div />
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {isLoading ? (
              <div style={{ padding: 24, display: 'grid', gap: 18 }}>
                <div style={{ display: 'grid', justifyItems: 'center', gap: 12, paddingTop: 10 }}>
                  <div style={{ width: 92, height: 92, borderRadius: '50%', background: '#DDE6F5' }} />
                  <div style={{ width: 220, height: 18, borderRadius: 999, background: '#DDE6F5' }} />
                  <div style={{ width: 160, height: 14, borderRadius: 999, background: '#E8EEF8' }} />
                  <div style={{ width: 240, height: 34, borderRadius: 999, background: '#EEF3FA' }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} style={{ height: 58, borderRadius: 14, background: '#FFFFFF' }} />
                  ))}
                </div>
              </div>
            ) : error ? (
              <div style={{ padding: 24 }}>
                <div
                  style={{
                    borderRadius: 20,
                    border: `1px solid ${C.red}22`,
                    background: '#FFF6F6',
                    padding: 20,
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.red }}>
                    <MS name="error" size={18} color={C.red} />
                    <span style={{ fontSize: 15, fontWeight: 900 }}>РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ РїСЂРѕС„РёР»СЊ</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#9A4545' }}>{error}</div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      onClick={onRetry}
                      style={{
                        height: 40,
                        padding: '0 16px',
                        borderRadius: 12,
                        border: 'none',
                        background: `linear-gradient(135deg, ${C.blue} 0%, #4EA1FF 100%)`,
                        color: '#FFFFFF',
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      РџРѕРІС‚РѕСЂРёС‚СЊ
                    </button>
                  </div>
                </div>
              </div>
            ) : user ? (
              <>
                <div
                  style={{
                    background: '#FFFFFF',
                    padding: '6px 24px 24px',
                    display: 'grid',
                    justifyItems: 'center',
                    gap: 14,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setIsAvatarZoomed(true)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      borderRadius: '50%',
                      outline: 'none',
                      transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'scale(1.05)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)'
                    }}
                    title="РќР°Р¶РјРёС‚Рµ, С‡С‚РѕР±С‹ СѓРІРµР»РёС‡РёС‚СЊ Р°РІР°С‚Р°СЂРєСѓ"
                  >
                    <MessengerAvatar
                      initials={getInitials(title)}
                      imageUrl={user.avatarUrl}
                      size={96}
                      seed={getSeed(title)}
                      online={isOnline}
                    />
                  </button>

                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: C.ink }}>{title}</div>
                    {isOwnProfile ? <div style={{ fontSize: 14, color: C.inkMuted, marginTop: 6 }}>{username}</div> : null}
                  </div>

                  <div
                    style={{
                      minHeight: 34,
                      padding: '0 16px',
                      borderRadius: 999,
                      background: '#FFFFFF',
                      border: `1px solid ${C.borderLight}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      color: C.inkMuted,
                      fontSize: 13,
                      fontWeight: 700,
                      boxShadow: '0 8px 20px rgba(10,22,40,0.04)',
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: isOnline ? C.green : '#D8E0ED',
                      }}
                    />
                    {formatPresenceLabel(isOnline)}
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 12,
                      width: '100%',
                      maxWidth: 340,
                    }}
                  >
                    <ActionCard icon="forum" label="Р§Р°С‚" onClick={onOpenChat} />
                    {MESSENGER_VIDEO_CALLS_ENABLED ? (
                      <ActionCard icon="videocam" label="Р’РёРґРµРѕР·РІРѕРЅРѕРє" onClick={onCall} interactive={Boolean(onCall) && !isVirtualProfile} />
                    ) : (
                      <ActionCard icon="videocam" label="Р’РёРґРµРѕР·РІРѕРЅРѕРє" interactive={false} />
                    )}
                  </div>
                </div>

                <div style={{ display: isOwnProfile ? undefined : 'none', padding: '14px 18px 8px', fontSize: 12, fontWeight: 900, letterSpacing: '0.08em', color: C.inkMuted }}>
                  РРќР¤РћР РњРђР¦РРЇ
                </div>

                <div
                  style={{
                    display: isOwnProfile ? undefined : 'none',
                    background: '#FFFFFF',
                    borderTop: `1px solid ${C.borderLight}`,
                    borderBottom: `1px solid ${C.borderLight}`,
                  }}
                >
                  <InfoRow label="Email" value={user.email || '-'} />
                  {isOwnProfile ? (
                    <>
                      <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />
                      <InfoRow label="РРРќ" value={isVirtualProfile ? 'РќРµ РїСЂРёРјРµРЅСЏРµС‚СЃСЏ' : user.iin || '-'} />
                    </>
                  ) : null}
                  <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />
                  <InfoRow label="Р“РѕСЃ. РѕСЂРіР°РЅ" value={user.stateBodyName || 'РќРµ СѓРєР°Р·Р°РЅРѕ'} />
                  <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />
                  <InfoRow
                    label={isVirtualProfile ? 'РћРїРёСЃР°РЅРёРµ' : 'Р СѓРєРѕРІРѕРґРёС‚РµР»СЊ'}
                    value={isVirtualProfile ? 'Р’РёСЂС‚СѓР°Р»СЊРЅС‹Р№ Р°СЃСЃРёСЃС‚РµРЅС‚ Alem Workspace' : user.bossName || 'РќРµ СѓРєР°Р·Р°РЅРѕ'}
                    accent={!isVirtualProfile && bossId !== null}
                    onClick={!isVirtualProfile && bossId !== null ? () => onOpenUserProfile(bossId) : undefined}
                    showChevron={!isVirtualProfile && bossId !== null}
                  />
                </div>

                <div style={{ display: isOwnProfile ? undefined : 'none', padding: '18px 18px 8px', fontSize: 12, fontWeight: 900, letterSpacing: '0.08em', color: C.inkMuted }}>
                  РђРљРўРР’РќРћРЎРўР¬
                </div>

                <div
                  style={{
                    display: isOwnProfile ? undefined : 'none',
                    background: '#FFFFFF',
                    borderTop: `1px solid ${C.borderLight}`,
                    borderBottom: `1px solid ${C.borderLight}`,
                  }}
                >
                  <InfoRow label="РџРѕСЃР»РµРґРЅРёР№ РІС…РѕРґ" value={formatDateTime(user.lastLoginAt)} />
                  <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />
                  <InfoRow label="РџРѕСЃР»РµРґРЅСЏСЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ" value={formatDateTime(user.lastSeenAt)} />
                  <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />
                  <InfoRow label="РЎРѕР·РґР°РЅ" value={formatDateTime(user.createdAt)} />
                </div>

                {isOwnProfile && canReviewProfile ? (
                  <div style={{ padding: '18px 18px 8px', fontSize: 12, fontWeight: 900, letterSpacing: '0.08em', color: C.inkMuted }}>
                    РћРўР—Р«Р’Р«
                  </div>
                ) : null}

                {isOwnProfile ? <ProfileSectionLabel>РћР‘Р РђР—РћР’РђРќРР•</ProfileSectionLabel> : null}

                <div style={{ padding: '0 18px 8px', display: isOwnProfile ? 'grid' : 'none', gap: 12 }}>
                  {user.educations.length ? (
                    user.educations.map((item) => <EducationPreviewCard key={item.id} item={item} />)
                  ) : (
                    <ProfileSectionEmpty message="РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РїРѕРєР° РЅРµ РґРѕР±Р°РІРёР» Р·Р°РїРёСЃРё РѕР± РѕР±СЂР°Р·РѕРІР°РЅРёРё." />
                  )}
                </div>

                {isOwnProfile ? <ProfileSectionLabel>Р›РР¦Р•РќР—РР Р РЎР•Р РўРР¤РРљРђРўР«</ProfileSectionLabel> : null}

                <div style={{ padding: '0 18px 8px', display: isOwnProfile ? 'grid' : 'none', gap: 12 }}>
                  {user.licenses.length ? (
                    user.licenses.map((item) => <LicensePreviewCard key={item.id} item={item} />)
                  ) : (
                    <ProfileSectionEmpty message="Р’ РїСЂРѕС„РёР»Рµ РїРѕРєР° РЅРµС‚ Р»РёС†РµРЅР·РёР№ Рё СЃРµСЂС‚РёС„РёРєР°С‚РѕРІ." />
                  )}
                </div>

                {isOwnProfile && canReviewProfile ? (
                  <div style={{ padding: '0 18px 18px', display: 'grid', gap: 14 }}>
                    <div
                      style={{
                        borderRadius: 24,
                        padding: 20,
                        background: 'linear-gradient(135deg, #FFFFFF 0%, #F4F9FF 52%, #EEF7FF 100%)',
                        border: `1px solid ${C.borderLight}`,
                        boxShadow: '0 18px 42px rgba(10,22,40,0.06)',
                        display: 'grid',
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 16,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 900, color: '#7B8CA8', letterSpacing: '0.08em' }}>
                            Р•Р–Р•РњР•РЎРЇР§РќРђРЇ РћР¦Р•РќРљРђ
                          </div>
                          <div style={{ marginTop: 10, display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 36, fontWeight: 900, color: C.ink }}>
                              {overallReviewScore === null ? 'вЂ”' : overallReviewScore.toFixed(1)}
                            </span>
                            <span style={{ fontSize: 14, fontWeight: 700, color: C.inkMuted }}>РёР· 5</span>
                          </div>
                          <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.55, color: C.inkMuted }}>
                            {reviewSummary}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gap: 8, minWidth: 210 }}>
                          <div
                            style={{
                              minHeight: 40,
                              padding: '0 14px',
                              borderRadius: 14,
                              background: '#FFFFFF',
                              border: `1px solid ${C.borderLight}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 8,
                              color: C.ink,
                              fontSize: 13,
                              fontWeight: 700,
                            }}
                          >
                            <MS name="rate_review" size={18} color={C.blue} />
                            {user.reviewStats?.reviewCount ? `${user.reviewStats.reviewCount} РѕС‚Р·С‹РІРѕРІ` : 'РћС‚Р·С‹РІРѕРІ РїРѕРєР° РЅРµС‚'}
                          </div>
                          <div
                            style={{
                              minHeight: 40,
                              padding: '0 14px',
                              borderRadius: 14,
                              background: user.hasReviewedThisMonth ? '#ECFDF5' : '#FFFFFF',
                              border: `1px solid ${user.hasReviewedThisMonth ? '#BBF7D0' : C.borderLight}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 8,
                              color: user.hasReviewedThisMonth ? '#15803D' : C.inkMuted,
                              fontSize: 13,
                              fontWeight: 700,
                            }}
                          >
                            <MS
                              name={user.hasReviewedThisMonth ? 'task_alt' : 'history'}
                              size={18}
                              color={user.hasReviewedThisMonth ? '#15803D' : C.inkMuted}
                            />
                            {user.hasReviewedThisMonth ? 'Р’Р°С€ РѕС‚Р·С‹РІ СѓР¶Рµ СѓС‡С‚РµРЅ' : 'РњРѕР¶РЅРѕ РѕСЃС‚Р°РІРёС‚СЊ 1 РѕС‚Р·С‹РІ РІ РјРµСЃСЏС†'}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                          gap: 12,
                        }}
                      >
                        {REVIEW_CRITERIA.map((criterion) => (
                          <ReviewStatCard key={criterion.key} criterion={criterion} stats={user.reviewStats} />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          {user && !isLoading && !error && isOwnProfile && canReviewProfile ? (
            <div
              style={{
                flexShrink: 0,
                borderTop: `1px solid ${C.borderLight}`,
                background: '#FFFFFF',
                padding: '16px 18px 18px',
                display: 'grid',
                gap: 10,
              }}
            >
              {reviewNotice ? (
                <div
                  style={{
                    borderRadius: 16,
                    border: `1px solid ${noticeStyles[reviewNotice.tone].border}`,
                    background: noticeStyles[reviewNotice.tone].background,
                    color: noticeStyles[reviewNotice.tone].text,
                    padding: '12px 14px',
                    fontSize: 13,
                    fontWeight: 700,
                    lineHeight: 1.45,
                  }}
                >
                  {reviewNotice.message}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleOpenReviewSheet}
                disabled={user.hasReviewedThisMonth}
                style={{
                  height: 48,
                  borderRadius: 16,
                  border: 'none',
                  background: user.hasReviewedThisMonth
                    ? '#EEF2F8'
                    : 'linear-gradient(135deg, #1E7BFF 0%, #63B3FF 100%)',
                  color: user.hasReviewedThisMonth ? '#8AA0BF' : '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 900,
                  cursor: user.hasReviewedThisMonth ? 'default' : 'pointer',
                  boxShadow: user.hasReviewedThisMonth ? 'none' : '0 18px 36px rgba(30,123,255,0.22)',
                }}
              >
                {user.hasReviewedThisMonth ? 'РћС‚Р·С‹РІ СѓР¶Рµ РѕСЃС‚Р°РІР»РµРЅ' : 'РћСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ'}
              </button>

              <div style={{ textAlign: 'center', fontSize: 12, lineHeight: 1.5, color: C.inkMuted }}>
                {user.hasReviewedThisMonth
                  ? 'Р’ СЌС‚РѕРј РјРµСЃСЏС†Рµ РїРѕРІС‚РѕСЂРЅРѕ РѕС†РµРЅРёС‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ РЅРµР»СЊР·СЏ.'
                  : 'РћС†РµРЅРєР° Р°РЅРѕРЅРёРјРЅР°СЏ Рё РІР»РёСЏРµС‚ С‚РѕР»СЊРєРѕ РЅР° Р°РіСЂРµРіРёСЂРѕРІР°РЅРЅСѓСЋ СЃС‚Р°С‚РёСЃС‚РёРєСѓ РЅР°РІС‹РєРѕРІ.'}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {user && isReviewSheetOpen ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 570,
            background: 'rgba(10,22,40,0.28)',
            backdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
          onClick={() => {
            if (isSubmittingReview) {
              return
            }

            setIsReviewSheetOpen(false)
            setReviewError('')
          }}
        >
          <div
            style={{
              width: 760,
              maxWidth: 'calc(100vw - 24px)',
              maxHeight: 'min(88vh, 860px)',
              borderRadius: 28,
              background: '#F7FAFE',
              boxShadow: '0 34px 84px rgba(10,22,40,0.2)',
              border: '1px solid rgba(255,255,255,0.7)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              style={{
                padding: '22px 24px 18px',
                background: 'linear-gradient(135deg, #FFFFFF 0%, #F1F7FF 100%)',
                borderBottom: `1px solid ${C.borderLight}`,
                display: 'grid',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 18 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#7B8CA8', letterSpacing: '0.08em' }}>
                    РђРќРћРќРРњРќР«Р™ РћРўР—Р«Р’
                  </div>
                  <div style={{ marginTop: 8, fontSize: 24, fontWeight: 900, lineHeight: 1.15, color: C.ink }}>
                    РћС†РµРЅРёС‚Рµ СЂР°Р±РѕС‚Сѓ {title}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, color: C.inkMuted, maxWidth: 560 }}>
                    РћС‚РјРµС‚СЊС‚Рµ СѓСЂРѕРІРµРЅСЊ РїРѕ РїСЏС‚Рё РєР»СЋС‡РµРІС‹Рј РЅР°РІС‹РєР°Рј. РђРІС‚РѕСЂ РѕС†РµРЅРєРё РЅРµ РѕС‚РѕР±СЂР°Р¶Р°РµС‚СЃСЏ, Р° СЂРµР·СѓР»СЊС‚Р°С‚ РІР»РёСЏРµС‚ С‚РѕР»СЊРєРѕ РЅР° Р°РіСЂРµРіРёСЂРѕРІР°РЅРЅСѓСЋ СЃС‚Р°С‚РёСЃС‚РёРєСѓ РїСЂРѕС„РёР»СЏ.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isSubmittingReview) {
                      return
                    }

                    setIsReviewSheetOpen(false)
                    setReviewError('')
                  }}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 14,
                    border: `1px solid ${C.borderLight}`,
                    background: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isSubmittingReview ? 'default' : 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <MS name="close" size={18} color={C.inkMuted} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    minHeight: 48,
                    borderRadius: 16,
                    background: '#FFFFFF',
                    border: `1px solid ${C.borderLight}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '0 14px',
                  }}
                >
                  <MS name="task_alt" size={18} color={C.blue} />
                  <div>
                    <div style={{ fontSize: 12, color: C.inkMuted, fontWeight: 700 }}>Р—Р°РїРѕР»РЅРµРЅРѕ</div>
                    <div style={{ fontSize: 15, color: C.ink, fontWeight: 900 }}>
                      {completedReviewCriteriaCount} / {REVIEW_CRITERIA.length}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    minHeight: 48,
                    borderRadius: 16,
                    background: '#FFFFFF',
                    border: `1px solid ${C.borderLight}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '0 14px',
                  }}
                >
                  <MS name="rate_review" size={18} color="#15803D" />
                  <div>
                    <div style={{ fontSize: 12, color: C.inkMuted, fontWeight: 700 }}>РЎС‚Р°С‚РёСЃС‚РёРєР°</div>
                    <div style={{ fontSize: 15, color: C.ink, fontWeight: 900 }}>{reviewSummary}</div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 20, display: 'grid', gap: 14 }}>
              {REVIEW_CRITERIA.map((criterion) => (
                <ReviewScoreRow
                  key={criterion.key}
                  criterion={criterion}
                  value={reviewDraft[criterion.key]}
                  disabled={isSubmittingReview}
                  onChange={(value) => handleUpdateReviewScore(criterion.key, value)}
                />
              ))}

              {reviewError ? (
                <div
                  style={{
                    borderRadius: 18,
                    border: '1px solid #FECDD3',
                    background: '#FFF1F2',
                    color: '#BE123C',
                    padding: '14px 16px',
                    fontSize: 13,
                    fontWeight: 700,
                    lineHeight: 1.5,
                  }}
                >
                  {reviewError}
                </div>
              ) : null}
            </div>

            <div
              style={{
                padding: '18px 20px 20px',
                borderTop: `1px solid ${C.borderLight}`,
                background: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: 12, lineHeight: 1.5, color: C.inkMuted, maxWidth: 420 }}>
                РџРѕСЃР»Рµ РѕС‚РїСЂР°РІРєРё РѕС‚Р·С‹РІ РЅРµР»СЊР·СЏ РїРѕРІС‚РѕСЂРёС‚СЊ РІ СЌС‚РѕРј РјРµСЃСЏС†Рµ. Р•СЃР»Рё СЃРµСЂРІРµСЂ РЅРµ СЂР°Р·СЂРµС€РёС‚ РѕС‚Р·С‹РІ, РїСЂРёС‡РёРЅР° РѕС‚РѕР±СЂР°Р·РёС‚СЃСЏ Р·РґРµСЃСЊ Р¶Рµ.
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (isSubmittingReview) {
                      return
                    }

                    setIsReviewSheetOpen(false)
                    setReviewError('')
                  }}
                  disabled={isSubmittingReview}
                  style={{
                    ...sheetButtonStyle,
                    padding: '0 16px',
                    border: `1px solid ${C.borderLight}`,
                    background: '#FFFFFF',
                    color: C.inkMuted,
                  }}
                >
                  РћС‚РјРµРЅР°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleSubmitReview()
                  }}
                  disabled={isSubmittingReview}
                  style={{
                    ...sheetButtonStyle,
                    padding: '0 18px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #1E7BFF 0%, #63B3FF 100%)',
                    color: '#FFFFFF',
                    boxShadow: '0 18px 34px rgba(30,123,255,0.22)',
                  }}
                >
                  {isSubmittingReview ? 'РЎРѕС…СЂР°РЅСЏРµРј...' : 'РћС‚РїСЂР°РІРёС‚СЊ РѕС‚Р·С‹РІ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {user && (
        <AvatarLightbox
          isOpen={isAvatarZoomed}
          imageUrl={user.avatarUrl}
          initials={getInitials(title)}
          seed={getSeed(title)}
          title={title}
          onClose={() => setIsAvatarZoomed(false)}
        />
      )}
    </>
  )
}
