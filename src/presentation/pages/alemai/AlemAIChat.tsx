import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import logo from '../../../assets/logo.png'

import {
  askQuestion,
  createChatConversation,
  fetchTools,
  getChatConversation,
  listChatConversations,
} from './chat/api/client'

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

  const bottomRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const selectedConversationIdRef = useRef(selectedConversationId)

  const token = authToken.trim()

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

    const text = input.trim()
    setInput('')

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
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
  const contentWidthClass = showChat || showSmartAgent ? 'max-w-180' : 'max-w-240'
  const pageTitle = useMemo(() => {
    if (selectedTool === 'chat') return 'Чат'
    if (selectedTool === 'smart-agent') return 'AlemAi.Assistant'
    if (selectedTool === 'tzai') return 'AlemAi.Tasks'
    return 'Помощник встреч'
  }, [selectedTool])

  return (
    <div className="chat-shell flex h-full min-h-0 overflow-hidden text-gray-900 bg-white">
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
      />

      <div className="flex-1 flex flex-col min-w-0 h-full bg-white relative">
        <header className="px-5 sm:px-6 py-4 flex items-center gap-3 sm:gap-4 shrink-0 bg-white/90 backdrop-blur-[2px] sticky top-0 z-10 border-b border-gray-100">
          <button
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <Icon.Menu />
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold tracking-tight truncate text-gray-900">{pageTitle}</h1>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 md:px-8">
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
              <div className="chat-conversation-loading msg-enter mb-6 rounded-2xl border border-gray-100 bg-gray-50 p-5">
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
              <div className="text-center mt-10 mb-8 msg-enter">
                <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center bg-blue-600  shadow-sm overflow-hidden">
                  <img src={logo} alt="Alem AI" className="w-12.5 h-12.5 "  />
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 mb-2">Чем могу помочь?</h2>
                <p className="text-gray-500">Напишите ваш вопрос внизу, и я отвечу</p>
              </div>
            )}

            {showChat && messages.map((msg) => (
              <div key={msg.id} className="msg-enter">
                <MessageBubble msg={msg} />
              </div>
            ))}

            {showChat && isTyping && (
              <div className="flex gap-3 sm:gap-4 mb-6 msg-enter">
                <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center bg-gray-100 border border-gray-200 text-blue-600 mt-1">
                  <img src={logo} alt="Alem AI" className="w-4.5 h-4.5 object-contain filter brightness-0 invert opacity-60" style={{ filter: 'invert(37%) sepia(87%) saturate(5833%) hue-rotate(212deg) brightness(98%) contrast(105%)' }} />
                </div>
                <div className="px-5 py-4 rounded-2xl rounded-tl-sm bg-gray-50 border border-gray-100 shadow-sm flex flex-col justify-center min-h-11">
                  <TypingDots />
                </div>
              </div>
            )}

            {showChat && <div ref={bottomRef} />}
          </div>
        </div>

        <div className="bg-white border-t border-gray-100 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] px-4 sm:px-6 shrink-0 relative z-10 shadow-[0_-12px_24px_rgba(0,0,0,0.02)]">
          <div className="max-w-240 mx-auto">
            {showChat ? (
              <div className="max-w-180 mx-auto">
                <div className="relative flex items-end gap-2 bg-white rounded-3xl px-2 py-2 border border-gray-200 shadow-sm focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100 transition-all">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(event) => {
                      setInput(event.target.value)
                      autoResize()
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Напишите сообщение..."
                    className="flex-1 bg-transparent text-[15px] text-gray-900 placeholder:text-gray-400 outline-none leading-relaxed py-2 pl-4 pr-1 min-h-10 max-h-40 hide-scrollbars"
                  />

                  <button
                    onClick={() => {
                      void sendMessage()
                    }}
                    disabled={isTyping || !input.trim()}
                    className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-blue-600 mb-0.5 mr-0.5"
                  >
                    <Icon.Send />
                  </button>
                </div>

                <p className="text-[11px] text-gray-400 text-center mt-3">
                  AI может допускать ошибки. Проверяйте важную информацию.
                </p>
              </div>
            ) : showSmartAgent ? null : (
              <p className="text-xs text-center text-gray-400 py-3">
                Выберите действие в левой панели и заполните форму.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
