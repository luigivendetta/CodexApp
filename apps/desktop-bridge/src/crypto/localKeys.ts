import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { homedir } from "node:os";
import type { PublicKey } from "@agentdock/shared";

type StoredKeys = {
  publicKey: PublicKey;
  privateKeyPem: string;
  keyId: string;
};

export class LocalKeyStore {
  constructor(private readonly keyPath = resolve(`${homedir()}/.agentdock/desktop-key.json`)) {}

  loadOrCreate(): StoredKeys {
    if (existsSync(this.keyPath)) {
      return JSON.parse(readFileSync(this.keyPath, "utf8")) as StoredKeys;
    }

    const pair = generateKeyPairSync("ed25519", {
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });
    const stored: StoredKeys = {
      keyId: randomBytes(12).toString("base64url"),
      publicKey: {
        algorithm: "ed25519",
        encoding: "pem",
        value: pair.publicKey
      },
      privateKeyPem: pair.privateKey
    };
    mkdirSync(dirname(this.keyPath), { recursive: true, mode: 0o700 });
    writeFileSync(this.keyPath, `${JSON.stringify(stored, null, 2)}\n`, { mode: 0o600 });
    return stored;
  }
}
