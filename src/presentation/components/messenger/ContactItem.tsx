import type { MouseEvent as ReactMouseEvent } from 'react'
import { C } from '../../pages/dashboard/model/constants'
import type { ChatListItem } from './types'
import EmojiGlyph from './EmojiGlyph'
import MessengerAvatar from './MessengerAvatar'
import PinnedIcon from './PinnedIcon'

const EMOJI_TOKEN_SOURCE = String.raw`\p{Regional_Indicator}{2}|(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|\p{Emoji_Modifier})?)*)`
const EMOJI_SPLIT_REGEX = new RegExp(`(${EMOJI_TOKEN_SOURCE})`, 'gu')
const EMOJI_EXACT_REGEX = new RegExp(`^${EMOJI_TOKEN_SOURCE}$`, 'u')
const CHAT_META_WIDTH = 82

const isEmojiToken = (value: string): boolean => EMOJI_EXACT_REGEX.test(value)

function renderPreviewText(value: string) {
  const parts = value.split(EMOJI_SPLIT_REGEX)

  return parts.map((part, index) => {
    if (!part) {
      return null
    }

    if (isEmojiToken(part)) {
      return (
        <span
          key={`preview-emoji-${index}`}
          style={{
            display: 'inline-block',
            verticalAlign: '-0.2em',
            margin: '0 0.04em',
          }}
        >
          <EmojiGlyph emoji={part} size={18} />
        </span>
      )
    }

    return <span key={`preview-text-${index}`}>{part}</span>
  })
}

interface ContactItemProps {
  item: ChatListItem
  isActive: boolean
  typingLabel?: string
  onClick: () => void
  onContextMenu?: (event: ReactMouseEvent<HTMLButtonElement>) => void
}

export default function ContactItem({ item, isActive, typingLabel, onClick, onContextMenu }: ContactItemProps) {
  const hasUnread = item.unread > 0

  return (
    <button
      type="button"
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={{
        width: 'calc(100% - 12px)',
        maxWidth: 'calc(100% - 12px)',
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: `46px minmax(0, 1fr) ${CHAT_META_WIDTH}px`,
        columnGap: 12,
        rowGap: 5,
        alignItems: 'center',
        margin: '4px 6px',
        padding: '12px 14px',
        cursor: 'pointer',
        background: isActive ? 'linear-gradient(135deg, #E7F2FF 0%, #DDEBFF 100%)' : 'transparent',
        border: 'none',
        borderRadius: 18,
        textAlign: 'left',
        position: 'relative',
        boxShadow: isActive ? '0 12px 30px rgba(52, 120, 246, 0.14)' : 'none',
        transition: 'background 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease',
        fontFamily: '"Roboto", sans-serif',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
      }}
    >
      {isActive ? (
        <span
          style={{
            position: 'absolute',
            left: -6,
            top: 10,
            bottom: 10,
            width: 3,
            borderRadius: 999,
            background: C.blue,
            boxShadow: `0 0 0 6px ${C.blue}12`,
          }}
        />
      ) : null}

      <div style={{ gridRow: '1 / span 2' }}>
        <MessengerAvatar initials={item.avatar} imageUrl={item.avatarUrl} size={46} seed={item.seed} online={item.online} />
      </div>
      <div
        style={{
          fontSize: 15,
          fontWeight: isActive || hasUnread ? 700 : 500,
          color: C.ink,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          letterSpacing: '-0.012em',
          lineHeight: 1.22,
        }}
      >
        {item.title}
      </div>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          width: CHAT_META_WIDTH,
          minWidth: CHAT_META_WIDTH,
          justifySelf: 'end',
          justifyContent: 'flex-end',
          whiteSpace: 'nowrap',
          alignSelf: 'start',
        }}
      >
        {item.chat.isPinned ? (
          <PinnedIcon
            size={13}
            color={isActive ? '#5C83B4' : C.inkMuted}
            style={{ opacity: isActive ? 0.96 : 0.88 }}
          />
        ) : null}
        <div
          style={{
            fontSize: 12,
            color: isActive ? '#5C83B4' : C.inkMuted,
            fontWeight: hasUnread || isActive ? 500 : 400,
            letterSpacing: 0,
            lineHeight: 1.2,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {item.time}
        </div>
      </div>
      <div
        style={{
          fontSize: 14,
          color: typingLabel ? C.blue : C.inkMuted,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          minWidth: 0,
          fontStyle: 'normal',
          fontWeight: typingLabel ? 500 : item.isDraft ? 400 : 400,
          lineHeight: 1.28,
          letterSpacing: '-0.005em',
        }}
      >
        {typingLabel ?? renderPreviewText(item.subtitle)}
      </div>
      {hasUnread ? (
        <span
          style={{
            justifySelf: 'end',
            alignSelf: 'center',
            fontSize: 12,
            fontWeight: 700,
            lineHeight: '20px',
            background: isActive ? '#2E78F6' : C.blue,
            color: '#fff',
            borderRadius: 999,
            padding: '0 7px',
            minWidth: 20,
            textAlign: 'center',
            boxShadow: `0 8px 16px ${C.blue}2B`,
          }}
        >
          {item.unread > 99 ? '99+' : item.unread}
        </span>
      ) : (
        <span />
      )}
    </button>
  )
}
