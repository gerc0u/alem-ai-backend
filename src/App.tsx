import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './presentation/pages/auth/LoginPage'
import WorkspaceLayout from './presentation/pages/dashboard/WorkspaceLayout'
import DashboardPage from './presentation/pages/dashboard/DashboardPage'
import MessengerPage from './presentation/pages/messenger/MessengerPage'
import WorkspacePage from './presentation/pages/workspace/WorkspacePage'
import AlemStorePage from './presentation/pages/alemstore/AlemStorePage'
import ProfilePage from './presentation/pages/profile/ProfilePage'
import CalendarPage from './presentation/pages/calendar/CalendarPage'
import BoardPage from './presentation/pages/board/BoardPage'
import AlemAiPage from './presentation/pages/alemai/AlemAiPage'
import AlemRagPage from './presentation/pages/alemrag'
import AlemDrivePage from './presentation/pages/alemdrive/AlemDrivePage'
import NotesPage from './presentation/pages/notes/NotesPage'
import AlemContactPage from './presentation/pages/alem-contact/AlemContactPage'
import ProtectedRoute from './presentation/routes/ProtectedRoute'
import PublicOnlyRoute from './presentation/routes/PublicOnlyRoute'

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<WorkspaceLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/workspace" element={<WorkspacePage />} />
            <Route path="/alemstore" element={<AlemStorePage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/board" element={<BoardPage />} />
            <Route path="/kanban" element={<BoardPage />} />
            <Route path="/alemai" element={<AlemAiPage />} />
            <Route path="/alem-rag" element={<AlemRagPage />} />
            <Route path="/alem-rag/tablet" element={<AlemRagPage />} />
            <Route path="/drive/*" element={<AlemDrivePage />} />
            <Route path="/drive/tablet/*" element={<AlemDrivePage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/alem-contact" element={<AlemContactPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/messenger" element={<MessengerPage />} />
            <Route path="/messenger/:username" element={<MessengerPage />} />
            <Route path="/:username" element={<MessengerPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
