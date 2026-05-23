import type { Board, BoardSprint } from '../../../domain/entities/board/BoardModels'
import type { BoardRepository } from '../../../domain/repositories/BoardRepository'

export class ManageBoardStructureUseCase {
  private readonly boardRepository: BoardRepository

  constructor(boardRepository: BoardRepository) {
    this.boardRepository = boardRepository
  }

  async createBoard(name: string): Promise<Board> {
    return this.boardRepository.createBoard(name)
  }

  async createColumn(boardId: string, name: string, key?: string): Promise<void> {
    await this.boardRepository.createColumn(boardId, name, key)
  }

  async updateColumn(columnId: string, name: string, key?: string): Promise<void> {
    await this.boardRepository.updateColumn(columnId, name, key)
  }

  async deleteColumn(columnId: string): Promise<void> {
    await this.boardRepository.deleteColumn(columnId)
  }

  async moveColumn(columnId: string, newPosition: number): Promise<void> {
    await this.boardRepository.moveColumn(columnId, newPosition)
  }

  async createSprint(boardId: string, payload: { name: string; startDate?: string; endDate?: string }): Promise<BoardSprint> {
    return this.boardRepository.createSprint(boardId, payload)
  }

  async deleteSprint(boardId: string, sprintId: string): Promise<void> {
    await this.boardRepository.deleteSprint(boardId, sprintId)
  }

  async addMembers(boardId: string, members: Array<{ userId: number; role?: string; teamRole?: string }>): Promise<void> {
    await this.boardRepository.addMembers(boardId, members)
  }

  async removeMember(boardId: string, userId: number): Promise<void> {
    await this.boardRepository.removeMember(boardId, userId)
  }
}
