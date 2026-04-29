export interface FavoriteApp {
  id: number
  appName: string
  link: string
  appPhoto: string | null
  isFavorite: boolean
  isGlobal: boolean
  isPrivate?: boolean
  webView: boolean
  position?: number
  category?: string
  tags?: string[]
  averageRating?: number
  ratingCount?: number
  myRating?: number | null
  favoriteCount?: number
}

export interface HomeNotification {
  id: string
  title: string
  content: string
  type: string
  isRead: boolean
  createdAt: string
  metadata?: Record<string, any>
}

export interface HomeUpcomingEvent {
  id: string
  title: string
  startTime: string
  endTime: string
  location: string
  isOnline: boolean
}

export interface HomeTodoTask {
  id: string
  title: string
  status: string
  dueAt?: string
}

export interface HomeWeekEventsSummary {
  count: number
}

export interface HomeSharedItemsSummary {
  count: number
}

export interface HomeGamificationStats {
  periodScore: number
  totalScore: number
  level: number
}

export interface DashboardMetric {
  count: number
  trend_percentage: number
  sparkline?: number[]
}

export interface DashboardPoints extends DashboardMetric {
  today_points: number
}

export interface DashboardDataset {
  name: string
  data: number[]
}

export interface DashboardEfficiencyDynamics {
  average_load: number
  labels: string[]
  datasets: DashboardDataset[]
}

export interface DashboardTaskStat {
  label: string
  count: number
}

export interface DashboardTaskStructure {
  total_count: number
  stats: DashboardTaskStat[]
}

export interface DashboardCompletionProgress {
  completed_count: number
  total_count: number
  percentage: number
}

export interface DashboardSummary {
  active_tasks: DashboardMetric
  meetings_today: DashboardMetric
  documents: DashboardMetric
  weekly_points: DashboardPoints
}

export interface HomeDashboardSummaryResponse {
  summary: DashboardSummary
  efficiency_dynamics: DashboardEfficiencyDynamics
  task_structure: DashboardTaskStructure
  completion_progress: DashboardCompletionProgress
}

export interface HomeDashboardData {
  favorites: FavoriteApp[]
  notifications: HomeNotification[]
  upcomingEvents: HomeUpcomingEvent[]
  sharedItems: HomeSharedItemsSummary
  weekEvents: HomeWeekEventsSummary
  myTodoTasks: HomeTodoTask[]
  gamification: HomeGamificationStats
  summary?: HomeDashboardSummaryResponse
}
