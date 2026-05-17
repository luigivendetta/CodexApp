import { z } from "zod";
import {
  DevicePlatformSchema,
  DeviceTypeSchema,
  EntityIdSchema,
  IsoDateSchema,
  PublicKeySchema
} from "./base.js";

export const DeviceSchema = z.object({
  id: EntityIdSchema,
  userId: EntityIdSchema,
  type: DeviceTypeSchema,
  name: z.string().min(1).max(120),
  platform: DevicePlatformSchema,
  publicKey: PublicKeySchema,
  trusted: z.boolean(),
  online: z.boolean(),
  createdAt: IsoDateSchema,
  lastSeenAt: IsoDateSchema.optional(),
  revokedAt: IsoDateSchema.optional()
});
export type Device = z.infer<typeof DeviceSchema>;

export const RegisterDeviceRequestSchema = z.object({
  type: DeviceTypeSchema,
  name: z.string().min(1).max(120),
  platform: DevicePlatformSchema,
  publicKey: PublicKeySchema
});
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceRequestSchema>;

export const RegisterDeviceResponseSchema = z.object({
  device: DeviceSchema
});
export type RegisterDeviceResponse = z.infer<typeof RegisterDeviceResponseSchema>;
