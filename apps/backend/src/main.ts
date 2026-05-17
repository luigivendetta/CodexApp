import { loadConfig } from "./common/config/env.js";
import { createBackendServer } from "./server.js";

const config = loadConfig();
const app = createBackendServer(config);

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info(`AgentDock backend listening at ${config.publicBaseUrl}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
