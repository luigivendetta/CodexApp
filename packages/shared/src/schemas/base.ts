import { z } from "zod";
import { SCHEMA_VERSION } from "../constants/index.js";

export const DeviceTypeSchema = z.enum(["mobile", "desktop"]);
export type DeviceType = z.infer<typeof DeviceTypeSchema>;

export const DevicePlatformSchema = z.enum([
  "ios",
  "android",
  "macos",
  "windows",
  "linux",
  "unknown"
]);
export type DevicePlatform = z.infer<typeof DevicePlatformSchema>;

export const PublicKeySchema = z.object({
  algorithm: z.enum(["ed25519", "x25519", "p256"]),
  encoding: z.enum(["base64url", "pem"]),
  value: z.string().min(16)
});
export type PublicKey = z.infer<typeof PublicKeySchema>;

export const EntityIdSchema = z.string().min(3).max(128);
export const IsoDateSchema = z.string().datetime();

export const EventMetadataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  messageId: z.string().uuid(),
  timestamp: IsoDateSchema,
  senderDeviceId: EntityIdSchema,
  targetDeviceId: EntityIdSchema.optional(),
  sessionId: EntityIdSchema.optional()
});
export type EventMetadata = z.infer<typeof EventMetadataSchema>;

export const EncryptedPayloadSchema = z.object({
  encrypted: z.literal(true),
  algorithm: z.enum(["xchacha20-poly1305", "aes-256-gcm"]),
  keyId: EntityIdSchema,
  nonce: z.string().min(16),
  ciphertext: z.string().min(16),
  aad: z.string().optional()
});
export type EncryptedPayload = z.infer<typeof EncryptedPayloadSchema>;

export const ErrorResponseSchema = z.object({
  code: z.string().min(2),
  message: z.string().min(1),
  requestId: z.string().optional()
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
