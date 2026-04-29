import MessengerPageContent from '../../components/messenger/MessengerPageContent'
import { C } from '../dashboard/model/constants'

export default function MessengerPage() {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, overflow: 'hidden', background: '#FFFFFF' }}>
      <MessengerPageContent />
    </div>
  )
}
