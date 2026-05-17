import { z } from "zod";
import {
  EntityIdSchema,
  IsoDateSchema,
  PublicKeySchema
} from "./base.js";

export const PairingStartRequestSchema = z.object({
  desktopDeviceId: EntityIdSchema,
  desktopName: z.string().min(1).max(120),
  desktopPublicKey: PublicKeySchema
});
export type PairingStartRequest = z.infer<typeof PairingStartRequestSchema>;

export const PairingChallengeSchema = z.object({
  challengeId: EntityIdSchema,
  desktopDeviceId: EntityIdSchema,
  desktopName: z.string().min(1).max(120),
  desktopPublicKey: PublicKeySchema,
  challengeNonce: z.string().min(16),
  expiresAt: IsoDateSchema,
  relayBaseUrl: z.string().url()
});
export type PairingChallenge = z.infer<typeof PairingChallengeSchema>;

export const PairingConfirmRequestSchema = z.object({
  challengeId: EntityIdSchema,
  mobileDeviceId: EntityIdSchema,
  mobileName: z.string().min(1).max(120),
  mobilePublicKey: PublicKeySchema,
  signedChallenge: z.string().min(32)
});
export type PairingConfirmRequest = z.infer<typeof PairingConfirmRequestSchema>;

export const PairingConfirmResponseSchema = z.object({
  paired: z.boolean(),
  desktopDeviceId: EntityIdSchema,
  mobileDeviceId: EntityIdSchema
});
export type PairingConfirmResponse = z.infer<typeof PairingConfirmResponseSchema>;
