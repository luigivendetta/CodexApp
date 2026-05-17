import * as Crypto from "expo-crypto";
import type { PublicKey } from "@agentdock/shared";
import { getSecureValue, saveSecureValue } from "./storage";

export async function getOrCreateMobilePublicKey(): Promise<PublicKey> {
  const existing = await getSecureValue("mobile-public-key");
  if (existing) return JSON.parse(existing) as PublicKey;

  const entropy = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${Date.now()}:${Math.random()}`
  );
  const publicKey: PublicKey = {
    algorithm: "p256",
    encoding: "base64url",
    value: entropy
  };
  await saveSecureValue("mobile-public-key", JSON.stringify(publicKey));
  return publicKey;
}
