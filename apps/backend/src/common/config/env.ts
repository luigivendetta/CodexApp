import { DEFAULT_RELAY_PORT } from "@agentdock/shared";

export type BackendConfig = {
  host: string;
  port: number;
  publicBaseUrl: string;
  developmentAuthToken: string;
};

export function loadConfig(): BackendConfig {
  const port = Number(process.env.AGENTDOCK_BACKEND_PORT ?? DEFAULT_RELAY_PORT);
  return {
    host: process.env.AGENTDOCK_BACKEND_HOST ?? "127.0.0.1",
    port,
    publicBaseUrl: process.env.AGENTDOCK_PUBLIC_BASE_URL ?? `http://127.0.0.1:${port}`,
    developmentAuthToken: process.env.AGENTDOCK_DEV_TOKEN ?? "dev-agentdock-token"
  };
}
