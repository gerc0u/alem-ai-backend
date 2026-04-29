import type { ProfileStats } from '../entities/ProfileStats'
import type { ProfileHr } from '../entities/ProfileHr'
import type { ProfileUser } from '../entities/ProfileUser'
import type {
  ChangePasswordRequest,
  ChangePasswordResponse,
  CurrentProfile,
  UpdateAvatarRequest,
  UpdateStatusRequest,
  UpdateStatusResponse,
} from '../entities/profile-settings/ProfileSettingsModels'
import type {
  CreateEducationInput,
  CreateLicenseCertificationInput,
  EducationListResponse,
  LicenseCertificationListResponse,
  UpdateEducationInput,
  UpdateLicenseCertificationInput,
  UserEducationItem,
  UserLicenseCertificationItem,
} from '../entities/profile-settings/ProfileSectionsModels'

export interface ProfileRepository {
  getMe(): Promise<CurrentProfile>
  getMyProfile(): Promise<ProfileUser>
  getHrProfileByIin(iin: string): Promise<ProfileHr | null>
  getMyStats(): Promise<ProfileStats>
  getMyEducations(): Promise<EducationListResponse>
  getMyLicenseCertifications(): Promise<LicenseCertificationListResponse>
  createEducation(payload: CreateEducationInput): Promise<UserEducationItem>
  createLicenseCertification(payload: CreateLicenseCertificationInput): Promise<UserLicenseCertificationItem>
  updateEducation(id: number, payload: UpdateEducationInput): Promise<UserEducationItem>
  updateLicenseCertification(
    id: number,
    payload: UpdateLicenseCertificationInput,
  ): Promise<UserLicenseCertificationItem>
  deleteEducation(id: number): Promise<void>
  deleteLicenseCertification(id: number): Promise<void>
  updateStatus(payload: UpdateStatusRequest): Promise<UpdateStatusResponse>
  updateAvatar(payload: UpdateAvatarRequest): Promise<CurrentProfile>
  changePassword(payload: ChangePasswordRequest): Promise<ChangePasswordResponse>
}
