import type { AuthRepository } from '../../../domain/repositories/AuthRepository'

export class CompleteOnboardingUseCase {
  constructor(private readonly authRepository: AuthRepository) {}

  async execute(): Promise<void> {
    await this.authRepository.completeOnboarding()
  }
}
