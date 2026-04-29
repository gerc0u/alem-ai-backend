import type {
  FavoriteApp,
  HomeGamificationStats,
  HomeNotification,
  HomeSharedItemsSummary,
  HomeTodoTask,
  HomeUpcomingEvent,
  HomeWeekEventsSummary,
  HomeDashboardSummaryResponse,
} from '../entities/HomeDashboard'

export interface HomeRepository {
  getPublicApps(options?: {
    sort?: 'position' | 'rating'
    name?: string
    downloaded?: boolean
    category?: string
  }): Promise<FavoriteApp[]>
  getFavorites(): Promise<FavoriteApp[]>
  addFavoriteApp(appId: number): Promise<void>
  ratePublicApp(appId: number, rating: number): Promise<FavoriteApp>
  removePublicAppRating(appId: number): Promise<FavoriteApp>
  getNotifications(limit: number, offset: number): Promise<HomeNotification[]>
  getUpcomingEvents(): Promise<HomeUpcomingEvent[]>
  getSharedItemsSummary(): Promise<HomeSharedItemsSummary>
  getWeekEventsSummary(timezoneOffset: number): Promise<HomeWeekEventsSummary>
  getMyTodoTasks(): Promise<HomeTodoTask[]>
  getGamificationStats(startDate: string, endDate: string): Promise<HomeGamificationStats>
  getDashboardSummary(): Promise<HomeDashboardSummaryResponse>
  reorderFavoriteApp(appId: number, newPosition: number): Promise<void>
  removeFavoriteApp(appId: number): Promise<void>
  searchAll(query: string, limit: number): Promise<unknown>
}
