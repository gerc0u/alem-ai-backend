import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'


import { createAuthController } from '../../auth/createAuthController'

import {
  askQuestion,
  createChatConversation,
  fetchTools,
  getChatConversation,
  listChatConversations,
} from './chat/api/client'
import SettingsModal from './chat/components/SettingsModal'
import type { AlemAiProfile } from '../../../infrastructure/repositories/HttpAlemAiRepository'

import type {
  AskApiResponse,
  AskHistoryMessage,
  ChatConversationSummary,
  ChatToolInfo,
} from './chat/api/types'
import { INITIAL_MESSAGES } from './chat/data'
import type { ChatMessage } from './chat/types'
import { getCurrentRuTime } from './chat/utils'
import { Icon } from './chat/components/Icons'
import { MessageBubble } from './chat/components/MessageBubble'
import { Sidebar } from './chat/components/Sidebar'
import { TypingDots } from './chat/components/TypingDots'
import { MeetingAiPanel } from './meeting-ai/components/MeetingAiPanel'
import { SmartAgentPanel } from './smart-agent/components/SmartAgentPanel'
import { TzAiPanel } from './tzai/components/TzAiPanel'
import './styles/alemai.css'

const API_ERROR_MESSAGE = 'Не удалось получить ответ от сервера Alem AI. Попробуйте снова через несколько секунд.'
const SELECTED_TOOL_STORAGE_KEY = 'alemai:selected-tool'
const SELECTED_CONVERSATION_STORAGE_KEY = 'alemai:chat:selected-conversation'

type SelectedTool = 'chat' | 'meeting-ai' | 'tzai' | 'smart-agent'

const isSelectedTool = (value: string | null): value is SelectedTool =>
  value === 'chat' || value === 'meeting-ai' || value === 'tzai' || value === 'smart-agent'

const formatAssistantText = (response: AskApiResponse): string => {
  if (!response.sources?.length) {
    return response.answer
  }

  if (/источники\s*:/i.test(response.answer)) {
    return response.answer
  }

  const topSources = response.sources.slice(0, 3)
  const sourcesText = topSources.map((source) => `- ${source.url}`).join('\n')

  return `${response.answer}\n\nИсточники:\n${sourcesText}`
}

const toChatMessages = (history: AskHistoryMessage[]): ChatMessage[] =>
  history.map((item, index) => ({
    id: Date.now() + index,
    role: item.role,
    text: item.content,
    time: item.created_at ? new Date(item.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : undefined,
  }))

const normalizeChatName = (value?: string | null): string => {
  const text = (value || '').trim()
  if (text) return text
  return 'Новый чат'
}

const buildNewConversationName = (input: string): string => {
  const normalized = input.trim().replace(/\s+/g, ' ')
  if (!normalized) return 'Новый чат'
  return normalized.length > 48 ? `${normalized.slice(0, 45)}...` : normalized
}

const getConversationSortValue = (value: ChatConversationSummary): number => {
  const stamp = value.updated_at || value.last_message_at
  if (!stamp) return 0
  const parsed = new Date(stamp).valueOf()
  return Number.isNaN(parsed) ? 0 : parsed
}

const sortConversations = (items: ChatConversationSummary[]): ChatConversationSummary[] =>
  [...items].sort((a, b) => getConversationSortValue(b) - getConversationSortValue(a))

const upsertConversation = (
  items: ChatConversationSummary[],
  nextConversation: ChatConversationSummary,
): ChatConversationSummary[] => {
  const withoutTarget = items.filter((item) => item.conv_id !== nextConversation.conv_id)
  return sortConversations([nextConversation, ...withoutTarget])
}

interface AlemAIChatProps {
  authToken: string
}

export default function AlemAIChat({ authToken }: AlemAIChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES)
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [selectedConversationId, setSelectedConversationId] = useState<string>(() =>
    window.localStorage.getItem(SELECTED_CONVERSATION_STORAGE_KEY) || '',
  )
  const [conversationHistory, setConversationHistory] = useState<AskHistoryMessage[]>([])
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([])
  const [isConversationsLoading, setIsConversationsLoading] = useState(false)
  const [isConversationLoading, setIsConversationLoading] = useState(false)
  const [isCreatingConversation, setIsCreatingConversation] = useState(false)
  const [conversationsError, setConversationsError] = useState('')
  const [conversationDetailError, setConversationDetailError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [compactLayout, setCompactLayout] = useState(false)
  const [tools, setTools] = useState<ChatToolInfo[]>([])
  const [selectedTool, setSelectedTool] = useState<SelectedTool>(() => {
    const stored = window.localStorage.getItem(SELECTED_TOOL_STORAGE_KEY)
    return isSelectedTool(stored) ? stored : 'chat'
  })

  // Quick Action Buttons States
  const [isReasoningActive, setIsReasoningActive] = useState(false)
  const [isCreateImageActive, setIsCreateImageActive] = useState(false)
  const [isDeepResearchActive, setIsDeepResearchActive] = useState(false)

  // Profile Information
  const { authController } = useMemo(() => createAuthController(), [])
  const [userProfile, setUserProfile] = useState<{ name: string; email: string; avatarUrl: string }>({
    name: 'Пользователь',
    email: '',
    avatarUrl: '',
  })

  // Settings & Theme Customization States
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [chatBackgroundStyle, setChatBackgroundStyle] = useState<React.CSSProperties>({})
  const [customAssistantName, setCustomAssistantName] = useState('Ассистент')

  const applyAccentColor = (hex: string) => {
    const raw = String(hex || '').trim()
    const c = /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : '#1d72e7'
    
    const darkenHex = (h: string, amt: number) => {
      const n = parseInt(h.slice(1), 16)
      const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt))
      const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt))
      const b = Math.max(0, Math.min(255, (n & 255) + amt))
      return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
    }
    
    const hexToRgba = (h: string, alpha: number) => {
      const n = parseInt(h.slice(1), 16)
      const r = (n >> 16) & 255
      const g = (n >> 8) & 255
      const b = n & 255
      return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }

    const dark = darkenHex(c, -30)
    const light = darkenHex(c, 12)

    document.documentElement.style.setProperty('--teal', c)
    document.documentElement.style.setProperty('--teal-dark', dark)
    document.documentElement.style.setProperty('--accent-grad-start', light)
    document.documentElement.style.setProperty('--accent-grad-end', dark)
    document.documentElement.style.setProperty('--accent-ring', hexToRgba(c, 0.16))
    document.documentElement.style.setProperty('--accent-shadow', hexToRgba(c, 0.22))
    document.documentElement.style.setProperty('--accent-soft', hexToRgba(c, 0.18))
    document.documentElement.style.setProperty('--accent-glow', hexToRgba(c, 0.32))
    document.documentElement.style.setProperty('--page-glow-primary', hexToRgba(c, 0.16))
    document.documentElement.style.setProperty('--page-glow-secondary', hexToRgba(light, 0.12))
    document.documentElement.style.setProperty('--messages-accent-wash', hexToRgba(c, 0.12))
    document.documentElement.style.setProperty('--messages-accent-surface', hexToRgba(c, 0.06))
    document.documentElement.style.setProperty('--bot-icon-surface', hexToRgba(c, 0.16))
  }

  const applyChatBackground = (type: string, value: string) => {
    const t = (type || 'default').toLowerCase()
    const v = String(value || '').trim()

    if (t === 'color' && /^#[0-9a-fA-F]{6}$/.test(v)) {
      setChatBackgroundStyle({
        backgroundColor: v,
        backgroundImage: 'none',
      })
      return
    }

    if (t === 'image' && v.startsWith('data:image/')) {
      const safe = v.replace(/'/g, '%27')
      setChatBackgroundStyle({
        backgroundColor: 'rgba(10,12,20,0.42)',
        backgroundImage: `linear-gradient(rgba(12,16,26,0.42), rgba(12,16,26,0.42)), url('${safe}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundBlendMode: 'multiply',
      })
      return
    }

    setChatBackgroundStyle({})
  }

  const handleProfileUpdated = (prof: AlemAiProfile) => {
    if (prof.assistant_name) {
      setCustomAssistantName(prof.assistant_name)
    }
    if (prof.chat_accent_color) {
      applyAccentColor(prof.chat_accent_color)
    }
    applyChatBackground(prof.chat_background_type, prof.chat_background_value)
  }

  const bottomRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const selectedConversationIdRef = useRef(selectedConversationId)

  const token = authToken.trim()

  useEffect(() => {
    let isCancelled = false
    const loadProfile = async () => {
      try {
        const authModel = await authController.bootstrap()
        if (!isCancelled) {
          setUserProfile({
            name: authModel.name || 'Пользователь',
            email: authModel.email || '',
            avatarUrl: authModel.avatarUrl || '',
          })
        }
      } catch {
        // ignore
      }
    }
    void loadProfile()
    return () => {
      isCancelled = true
    }
  }, [authController])

  useEffect(() => {
    const applyLayout = () => {
      const compact = window.innerWidth < 1024
      setCompactLayout(compact)
      setSidebarOpen(!compact)
    }

    applyLayout()
    window.addEventListener('resize', applyLayout)
    return () => window.removeEventListener('resize', applyLayout)
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  useEffect(() => {
    window.localStorage.setItem(SELECTED_TOOL_STORAGE_KEY, selectedTool)
  }, [selectedTool])

  useEffect(() => {
    if (selectedConversationId) {
      window.localStorage.setItem(SELECTED_CONVERSATION_STORAGE_KEY, selectedConversationId)
      return
    }
    window.localStorage.removeItem(SELECTED_CONVERSATION_STORAGE_KEY)
  }, [selectedConversationId])

  useEffect(() => {
    let isAlive = true

    const loadTools = async () => {
      if (!token) {
        setTools([])
        return
      }

      try {
        const toolList = await fetchTools(token)
        if (isAlive) setTools(toolList)
      } catch {
        if (isAlive) setTools([])
      }
    }

    void loadTools()

    return () => {
      isAlive = false
    }
  }, [token])

  useEffect(() => {
    selectedConversationIdRef.current = selectedConversationId
  }, [selectedConversationId])

  useEffect(() => {
    let isAlive = true

    const loadConversations = async () => {
      if (!token) {
        setConversations([])
        return
      }

      setIsConversationsLoading(true)
      setConversationsError('')
      try {
        const loaded = await listChatConversations(token)
        if (!isAlive) return

        const sorted = sortConversations(loaded)
        setConversations(sorted)

        if (!selectedConversationIdRef.current && sorted.length > 0) {
          setSelectedConversationId(sorted[0].conv_id)
        }
      } catch (error) {
        if (!isAlive) return
        setConversationsError(error instanceof Error ? error.message : 'Не удалось загрузить историю чатов')
      } finally {
        if (isAlive) {
          setIsConversationsLoading(false)
        }
      }
    }

    void loadConversations()

    return () => {
      isAlive = false
    }
  }, [token])

  const hydrateConversation = useCallback(
    async (convId: string) => {
      if (!token || !convId) return

      setIsConversationLoading(true)
      setConversationDetailError('')
      setConversationHistory([])
      setMessages([])

      try {
        const detail = await getChatConversation(token, convId)
        const history = Array.isArray(detail.messages) ? detail.messages : []
        setConversationHistory(history)
        setMessages(toChatMessages(history))
        setConversations((prev) =>
          upsertConversation(prev, {
            conv_id: detail.conv_id,
            name: normalizeChatName(detail.name),
            updated_at: detail.updated_at || null,
            preview: history[history.length - 1]?.content || null,
          }),
        )
      } catch (error) {
        setConversationDetailError(error instanceof Error ? error.message : 'Не удалось загрузить выбранный диалог')
      } finally {
        setIsConversationLoading(false)
      }
    },
    [token],
  )

  const handleSelectConversation = useCallback(
    (convId: string) => {
      if (!convId) return
      setSelectedTool('chat')
      setSelectedConversationId(convId)
      if (compactLayout) {
        setSidebarOpen(false)
      }
    },
    [compactLayout],
  )

  useEffect(() => {
    if (!selectedConversationId || !token) {
      if (!selectedConversationId) {
        setConversationHistory([])
        setMessages(INITIAL_MESSAGES)
      }
      return
    }

    void hydrateConversation(selectedConversationId)
  }, [selectedConversationId, token, hydrateConversation])

  const autoResize = () => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }

    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`
  }

  const resetComposer = () => {
    setInput('')
    setIsTyping(false)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const handleCreateConversation = useCallback(async () => {
    if (!token || isCreatingConversation) return

    setSelectedTool('chat')
    setIsCreatingConversation(true)
    setConversationsError('')

    try {
      const created = await createChatConversation(token, 'Новый чат')
      setConversations((prev) => upsertConversation(prev, created))
      setSelectedConversationId(created.conv_id)
      setConversationHistory([])
      setMessages(INITIAL_MESSAGES)
      resetComposer()
    } catch (error) {
      setConversationsError(error instanceof Error ? error.message : 'Не удалось создать новый диалог')
    } finally {
      setIsCreatingConversation(false)
    }
  }, [token, isCreatingConversation])

  const sendMessage = async () => {
    if (!input.trim() || isTyping) {
      return
    }

    let text = input.trim()
    setInput('')

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    // Interactive modes prepending behavior
    if (isReasoningActive) {
      text = `[Рассуждение] ${text}`
    } else if (isCreateImageActive) {
      text = `[Создать изображение] ${text}`
    } else if (isDeepResearchActive) {
      text = `[Глубокий поиск] ${text}`
    }

    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text, time: getCurrentRuTime() }])
    setIsTyping(true)

    try {
      if (!token) {
        throw new Error('Сначала выполните вход через форму Авторизация.')
      }

      const response = await askQuestion({
        question: text,
        token,
        convId: selectedConversationId || null,
        conversationHistory,
      })

      const payload = response.fullResponse
      const nextConvId = response.convId
      const nextHistory = response.conversationHistory

      setSelectedConversationId(nextConvId)
      setConversationHistory(nextHistory)

      const conversationName = buildNewConversationName(text)
      setConversations((prev) =>
        upsertConversation(prev, {
          conv_id: nextConvId,
          name: normalizeChatName(prev.find((item) => item.conv_id === nextConvId)?.name || conversationName),
          updated_at: new Date().toISOString(),
          preview: payload.answer,
          last_message: payload.answer,
        }),
      )

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          time: getCurrentRuTime(),
          text: formatAssistantText(payload),
          meta: {
            route: payload.route,
            learned: payload.learned,
            rationale: payload.rationale,
            confidenceScore: payload.confidence?.score,
            confidenceLabel: payload.confidence?.label,
            sources: payload.sources?.map((source) => ({
              title: source.title,
              url: source.url,
            })),
          },
        },
      ])
    } catch (error) {
      const message = error instanceof Error ? error.message : API_ERROR_MESSAGE
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          time: getCurrentRuTime(),
          text: message,
        },
      ])
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendMessage()
    }
  }

  const isEmpty = messages.length === 0
  const showTzAi = selectedTool === 'tzai'
  const showMeetingAi = selectedTool === 'meeting-ai'
  const showSmartAgent = selectedTool === 'smart-agent'
  const showChat = selectedTool === 'chat'
  const contentWidthClass = showChat || showSmartAgent ? 'max-w-240' : 'max-w-240'
  const pageTitle = useMemo(() => {
    if (selectedTool === 'chat') return customAssistantName
    if (selectedTool === 'smart-agent') return 'AlemAi.Assistant'
    if (selectedTool === 'tzai') return 'AlemAi.Tasks'
    return 'Помощник встреч'
  }, [selectedTool, customAssistantName])

  const renderInputComposer = (isCentered: boolean) => {
    return (
      <div className={`w-full ${isCentered ? 'max-w-2xl mx-auto' : 'max-w-3xl mx-auto'} transition-all z-10`}>
        <div className="glass-panel rounded-[32px] border border-slate-200/50 p-3.5 shadow-[0_12px_48px_rgba(0,0,0,0.035)] bg-white/80 backdrop-blur-md transition-all focus-within:border-blue-400/80 focus-within:ring-4 focus-within:ring-blue-100/50">
          <div className="flex items-start gap-2.5 px-3 pt-2">
            {isCentered && (
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-blue-500 mt-2 shrink-0 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            )}
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(event) => {
                setInput(event.target.value)
                autoResize()
              }}
              onKeyDown={handleKeyDown}
              placeholder={isCentered ? "Задайте вопрос или отправьте команду к AI..." : "Напишите сообщение..."}
              className="flex-1 bg-transparent text-[15px] text-gray-800 placeholder:text-gray-400 outline-none leading-relaxed py-2 min-h-10 max-h-40 resize-none hide-scrollbars focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 pt-2.5 mt-2 px-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all"
                title="Прикрепить файл"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21.44 11.05L12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setIsReasoningActive(!isReasoningActive)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  isReasoningActive
                    ? 'bg-blue-50 text-blue-600 border-blue-200/50 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100/60 border-transparent'
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" className={`w-4 h-4 stroke-[2] stroke-current ${isReasoningActive ? 'animate-pulse' : ''}`} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
                  <path d="M9 18h6" />
                  <path d="M10 22h4" />
                </svg>
                <span>Рассуждение</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCreateImageActive(!isCreateImageActive)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  isCreateImageActive
                    ? 'bg-indigo-50 text-indigo-600 border-indigo-200/50 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100/60 border-transparent'
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <span>Создать картинку</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDeepResearchActive(!isDeepResearchActive)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  isDeepResearchActive
                    ? 'bg-purple-50 text-purple-600 border-purple-200/50 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100/60 border-transparent'
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                </svg>
                <span>Глубокий поиск</span>
              </button>
            </div>

            <button
              onClick={() => {
                void sendMessage()
              }}
              disabled={isTyping || !input.trim()}
              className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white bg-gradient-to-tr from-blue-600 to-indigo-500 hover:shadow-lg hover:shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none mb-0.5 mr-0.5"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="chat-shell flex h-full min-h-0 overflow-hidden text-gray-900 bg-transparent">
      <Sidebar
        collapsed={!sidebarOpen}
        compact={compactLayout}
        selectedTool={selectedTool}
        onSelectTool={setSelectedTool}
        onClose={() => setSidebarOpen(false)}
        tools={tools}
        showChatHistory={showChat}
        conversations={conversations}
        selectedConversationId={selectedConversationId}
        onSelectConversation={handleSelectConversation}
        onCreateConversation={() => {
          void handleCreateConversation()
        }}
        isConversationsLoading={isConversationsLoading}
        isConversationLoading={isConversationLoading}
        isCreatingConversation={isCreatingConversation}
        conversationsError={conversationsError}
        detailError={conversationDetailError}
        userProfile={userProfile}
      />

      <div style={{ background: 'linear-gradient(135deg, #F4F9FF 0%, #EEF6FF 38%, #F7FBFF 68%, #EAF4FF 100%)' }} className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden">
        {/* Background glowing aurora orbs */}
        <div className="absolute top-[10%] left-[15%] w-[320px] h-[320px] rounded-full bg-[#1d72e7]/8 blur-[100px] pointer-events-none animate-pulse duration-8000 z-0" />
        <div className="absolute bottom-[10%] right-[10%] w-[380px] h-[380px] rounded-full bg-indigo-500/8 blur-[110px] pointer-events-none animate-pulse duration-10000 z-0" />

        <header className="hidden px-5 sm:px-6 py-4 flex items-center gap-3 sm:gap-4 shrink-0 bg-white/40 backdrop-blur-md sticky top-0 z-10 border-b border-slate-200/20 justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100/60 hover:text-gray-700 transition-colors z-10"
            >
              <Icon.Menu />
            </button>

            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold tracking-tight truncate text-gray-900 font-head">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-full border border-slate-200/50 bg-white/90 hover:bg-white active:scale-95 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.02)] text-gray-500 hover:text-gray-700 shrink-0 z-10"
              title="Настройки ассистента"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-4.5 h-4.5 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 px-3 py-3 sm:px-4 sm:py-4 md:px-5 relative z-10">
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[36px] border border-white/65 bg-white/38 shadow-[0_18px_60px_rgba(104,138,198,0.14)] backdrop-blur-[18px]">
            <header className="px-5 sm:px-6 py-4 flex items-center gap-3 sm:gap-4 shrink-0 bg-white/30 backdrop-blur-md border-b border-white/50 justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen((prev) => !prev)}
                  className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100/60 hover:text-gray-700 transition-colors z-10"
                >
                  <Icon.Menu />
                </button>

                <div className="flex-1 min-w-0">
                  <h1 className="text-lg font-bold tracking-tight truncate text-gray-900 font-head">{pageTitle}</h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowSettingsModal(true)}
                  className="p-2 rounded-full border border-slate-200/50 bg-white/90 hover:bg-white active:scale-95 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.02)] text-gray-500 hover:text-gray-700 shrink-0 z-10"
                  title="Настройки ассистента"
                >
                  <svg viewBox="0 0 24 24" fill="none" className="w-4.5 h-4.5 stroke-[2] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </button>
              </div>
            </header>
            <div style={chatBackgroundStyle} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 md:px-8 transition-all duration-300">
              <div className={`${contentWidthClass} mx-auto pb-4`}>
            <div className={showMeetingAi ? 'block panel-enter' : 'hidden'}>
              <MeetingAiPanel token={authToken} />
            </div>
            <div className={showTzAi ? 'block panel-enter' : 'hidden'}>
              <TzAiPanel token={authToken} />
            </div>
            <div className={showSmartAgent ? 'block panel-enter' : 'hidden'}>
              <SmartAgentPanel token={authToken} />
            </div>

            {showChat && isConversationLoading && (
              <div className="chat-conversation-loading msg-enter mb-6 rounded-2xl border border-gray-100 bg-white/70 backdrop-blur-sm p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-500">
                  <span className="chat-conversation-loading__dot h-2 w-2 rounded-full bg-blue-500" />
                  Загружаем переписку...
                </div>
                <div className="space-y-3">
                  <div className="chat-conversation-loading__line h-3 w-[82%] rounded-full" />
                  <div className="chat-conversation-loading__line h-3 w-[68%] rounded-full" />
                  <div className="chat-conversation-loading__line h-3 w-[74%] rounded-full" />
                </div>
              </div>
            )}

            {showChat && isEmpty && (
              <div className="flex flex-col items-center justify-center text-center mt-12 mb-8 msg-enter max-w-2xl mx-auto px-4">
                <div className="flex justify-center mb-6 orb-container">
                  <div className="holographic-orb" />
                </div>
                <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-2 font-head">
                  Добрый день, {userProfile.name.split(' ')[0]}
                </h2>
                <p className="text-xl font-medium text-gray-500 mb-8 leading-normal">
                  Чем я могу <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-500 bg-clip-text text-transparent font-semibold">помочь вам сегодня?</span>
                </p>

                {renderInputComposer(true)}
              </div>
            )}

            {showChat && messages.map((msg) => (
              <div key={msg.id} className="msg-enter">
                <MessageBubble msg={msg} />
              </div>
            ))}

            {showChat && isTyping && (
              <div className="flex gap-3 sm:gap-4 mb-6 msg-enter">
                <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-sm mt-1">
                  <svg viewBox="0 0 24 24" fill="none" className="w-4.5 h-4.5 text-white stroke-[2.5] stroke-current" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
                    <path d="m12 7 1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5z" fill="currentColor" />
                  </svg>
                </div>
                <div className="px-5 py-4 rounded-[24px] rounded-tl-[4px] bg-white/85 backdrop-blur-sm border border-slate-100/80 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-center min-h-11">
                  <TypingDots />
                </div>
              </div>
            )}

                {showChat && <div ref={bottomRef} />}
              </div>
            </div>

            {showChat && !isEmpty && (
              <div className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 shrink-0">
                {renderInputComposer(false)}
              </div>
            )}
          </div>
        </div>

        {!showChat && !showSmartAgent && (
          <div className="bg-white/80 backdrop-blur-md border-t border-gray-100/80 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] px-4 sm:px-6 shrink-0 relative z-10">
            <div className="max-w-240 mx-auto">
              <p className="text-xs text-center text-gray-400 py-3">
                Выберите действие в левой панели и заполните форму.
              </p>
            </div>
          </div>
        )}
      </div>
      <SettingsModal 
        isOpen={showSettingsModal} 
        onClose={() => setShowSettingsModal(false)} 
        token={token} 
        onProfileUpdated={handleProfileUpdated} 
      />
    </div>
  )
}
