import type { HomeDashboardData } from '../../../domain/entities/HomeDashboard'
import type { HomeRepository } from '../../../domain/repositories/HomeRepository'

const formatYmd = (date: Date): string => {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

export class LoadHomeDashboardUseCase {
  private readonly homeRepository: HomeRepository

  constructor(homeRepository: HomeRepository) {
    this.homeRepository = homeRepository
  }

  async execute(): Promise<HomeDashboardData> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - 7)
    const timezoneOffset = -new Date().getTimezoneOffset()

    const [favorites, notifications, upcomingEvents, sharedItems, weekEvents, myTodoTasks, gamification, summary] = await Promise.all([
      this.homeRepository.getFavorites(), // GET /api/v1/public-apps/favorites
      this.homeRepository.getNotifications(12, 0),
      this.homeRepository.getUpcomingEvents(),
      this.homeRepository.getSharedItemsSummary(),
      this.homeRepository.getWeekEventsSummary(timezoneOffset),
      this.homeRepository.getMyTodoTasks(),
      this.homeRepository.getGamificationStats(formatYmd(weekStart), formatYmd(now)),
      this.homeRepository.getDashboardSummary(),
    ])

    return {
      favorites,
      notifications,
      upcomingEvents,
      sharedItems,
      weekEvents,
      myTodoTasks,
      gamification,
      summary,
    }
  }
}
