import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import AlemAIChat from './AlemAIChat'
import { LocalStorageAuthSessionStore } from '../../../infrastructure/storage/LocalStorageAuthSessionStore'

export default function AlemAiPage() {
  const navigate = useNavigate()
  const sessionStore = useMemo(() => new LocalStorageAuthSessionStore(), [])

  const accessToken = sessionStore.getTokens()?.accessToken || ''

  useEffect(() => {
    if (!accessToken) {
      navigate('/login', { replace: true })
    }
  }, [accessToken, navigate])

  if (!accessToken) {
    return null
  }

  return (
    <div className="h-full min-h-0 overflow-hidden">
      <AlemAIChat authToken={accessToken} />
    </div>
  )
}
