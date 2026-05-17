import type {
  PairingChallenge,
  PairingConfirmRequest,
  PairingStartRequest
} from "@agentdock/shared";
import { PAIRING_CHALLENGE_TTL_MS } from "@agentdock/shared";
import { createId, createToken } from "../../common/crypto/ids.js";

type StoredChallenge = PairingChallenge & {
  userId: string;
  consumed: boolean;
};

export class PairingStore {
  private readonly challenges = new Map<string, StoredChallenge>();

  start(userId: string, request: PairingStartRequest, relayBaseUrl: string): PairingChallenge {
    const challenge: StoredChallenge = {
      challengeId: createId("pair"),
      desktopDeviceId: request.desktopDeviceId,
      desktopName: request.desktopName,
      desktopPublicKey: request.desktopPublicKey,
      challengeNonce: createToken(24),
      expiresAt: new Date(Date.now() + PAIRING_CHALLENGE_TTL_MS).toISOString(),
      relayBaseUrl,
      userId,
      consumed: false
    };
    this.challenges.set(challenge.challengeId, challenge);
    return challenge;
  }

  confirm(userId: string, request: PairingConfirmRequest): PairingChallenge | undefined {
    const challenge = this.challenges.get(request.challengeId);
    if (!challenge || challenge.userId !== userId || challenge.consumed) return undefined;
    if (Date.parse(challenge.expiresAt) <= Date.now()) return undefined;
    challenge.consumed = true;
    return challenge;
  }

  deleteForUser(userId: string): void {
    for (const [challengeId, challenge] of this.challenges.entries()) {
      if (challenge.userId === userId) this.challenges.delete(challengeId);
    }
  }
}
