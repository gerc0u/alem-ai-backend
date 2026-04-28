import { useState } from 'react'

import logo from '../../../../../assets/logo.png'

import type { ChatMessage } from '../types'
import { Icon } from './Icons'

interface MessageBubbleProps {
  msg: ChatMessage
}

export function MessageBubble({ msg }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false)
  const isUser = msg.role === 'user'

  const handleCopy = () => {
    navigator.clipboard?.writeText(msg.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const renderInline = (line: string) => {
    const chunks = line.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s]+)/g)

    return chunks.map((chunk, index) => {
      if (!chunk) {
        return null
      }

      if (chunk.startsWith('**') && chunk.endsWith('**')) {
        return <strong key={index} className="font-semibold">{chunk.slice(2, -2)}</strong>
      }

      if (/^https?:\/\/[^\s]+$/.test(chunk)) {
        return (
          <a
            key={index}
            href={chunk}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:text-blue-800 underline break-all"
          >
            {chunk}
          </a>
        )
      }

      return <span key={index}>{chunk}</span>
    })
  }

  const renderText = (text: string) =>
    text.split('\n').map((line, i) => {
      const trimmed = line.trim()

      if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
        return (
          <p key={i} className="font-semibold text-gray-900 mt-3 mb-1 first:mt-0">
            {trimmed.slice(2, -2)}
          </p>
        )
      }

      if (/^[—\-•]\s+/.test(trimmed)) {
        return (
          <p key={i} className="ml-4 pl-1 border-l-2 border-gray-200 text-[15px] my-1">
            {renderInline(line)}
          </p>
        )
      }

      if (trimmed === '') {
        return <div key={i} className="h-3 leading-none" />
      }

      return <p key={i} className="text-[15px] leading-relaxed my-1.5 first:mt-0 last:mb-0">{renderInline(line)}</p>
    })

  if (isUser) {
    return (
      <div className="flex justify-end mb-6 group">
        <div className="max-w-[75%] sm:max-w-[70%]">
          <div className="px-4 py-3 rounded-2xl rounded-tr-sm text-white bg-blue-600/95 shadow-sm text-[15px] leading-relaxed">
            {msg.text}
          </div>
          {msg.time && <p className="text-[11px] text-gray-400 text-right mt-1.5 pr-1">{msg.time}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-3 sm:gap-4 mb-6 group">
      <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center bg-gray-100 border border-gray-200 text-blue-600 mt-1">
        <img src={logo} alt="Alem AI" className="w-4.5 h-4.5 object-contain filter brightness-0 invert opacity-60" style={{ filter: 'invert(37%) sepia(87%) saturate(5833%) hue-rotate(212deg) brightness(98%) contrast(105%)' }} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="px-5 py-4 rounded-2xl rounded-tl-sm bg-gray-50 border border-gray-100 text-gray-800 shadow-sm max-w-[90%] sm:max-w-[85%]">
          <div className="[word-wrap:break-word]">{renderText(msg.text)}</div>
        </div>

        <div className="flex flex-wrap items-center gap-1 sm:gap-2 mt-2 ml-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {msg.time && <p className="text-[11px] text-gray-400 mr-2">{msg.time}</p>}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-blue-600 transition-colors text-xs font-medium"
          >
            <Icon.Copy />
            <span className="hidden sm:inline">{copied ? 'Скопировано' : 'Копировать'}</span>
          </button>
          <button className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:bg-gray-100 hover:text-green-600 transition-colors">
            <Icon.ThumbUp />
          </button>
          <button className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:bg-gray-100 hover:text-blue-600 transition-colors">
            <Icon.Refresh />
          </button>
        </div>
      </div>
    </div>
  )
}
