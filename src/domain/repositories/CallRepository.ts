import type {
  AcceptCallInput,
  ActiveCallItem,
  DeclineCallInput,
  InviteToCallInput,
  RejoinCallInput,
  RejoinCallResponse,
  StartCallResponse,
  StartDirectCallInput,
  StartGroupCallInput,
} from '../entities/Call'

export interface CallRepository {
  startDirectCall(input: StartDirectCallInput): Promise<StartCallResponse>
  startGroupCall(input: StartGroupCallInput): Promise<StartCallResponse>
  acceptCall(input: AcceptCallInput): Promise<StartCallResponse>
  rejoinCall(input: RejoinCallInput): Promise<RejoinCallResponse>
  declineCall(input: DeclineCallInput): Promise<void>
  inviteToCall(input: InviteToCallInput): Promise<{ callId: string }>
  getActiveCalls(limit?: number): Promise<ActiveCallItem[]>
}
