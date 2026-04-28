import { getAlemAiApi } from '../../runtime'
import type {
  AskApiResponse,
  AskHistoryMessage,
  AskRequest,
  ChatConversationDetail,
  ChatConversationSummary,
  ChatToolInfo,
} from './types'
import type { AlemAiCurrentUser } from '../../../../../infrastructure/repositories/HttpAlemAiRepository'

interface AskQuestionParams {
  question: string
  token: string
  convId?: string | null
  conversationHistory?: AskHistoryMessage[]
  forceNewSession?: boolean
}

interface AskQuestionResult {
  answer: string
  convId: string
  conversationHistory: AskHistoryMessage[]
  fullResponse: AskApiResponse
}

export async function askQuestion(params: AskQuestionParams): Promise<AskQuestionResult> {
  const payload: AskRequest = { question: params.question }
  const convId = params.convId?.trim()
  const conversationHistory = Array.isArray(params.conversationHistory) ? params.conversationHistory : []

  if (convId) payload.conv_id = convId
  if (conversationHistory.length > 0) payload.conversation_history = conversationHistory
  if (params.forceNewSession) payload.force_new_session = true

  const api = getAlemAiApi()
  const result = await api.askQuestion(payload)
  return {
    answer: result.answer,
    convId: result.convId,
    conversationHistory: result.conversationHistory,
    fullResponse: result.fullResponse,
  }
}

export async function listChatConversations(_token: string): Promise<ChatConversationSummary[]> {
  void _token
  const api = getAlemAiApi()
  return api.listChatConversations()
}

export async function createChatConversation(_token: string, name: string): Promise<ChatConversationSummary> {
  void _token
  const api = getAlemAiApi()
  return api.createChatConversation(name)
}

export async function getChatConversation(_token: string, convId: string): Promise<ChatConversationDetail> {
  void _token
  const api = getAlemAiApi()
  return api.getChatConversation(convId)
}

export async function fetchTools(_token: string): Promise<ChatToolInfo[]> {
  void _token
  const api = getAlemAiApi()
  return api.fetchTools()
}

export async function getCurrentUser(_token: string): Promise<AlemAiCurrentUser> {
  void _token
  const api = getAlemAiApi()
  return api.getCurrentUser()
}
