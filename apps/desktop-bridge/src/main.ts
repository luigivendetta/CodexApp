import { loadBridgeConfig } from "./config/bridgeConfig.js";
import { createBridgeServer } from "./server.js";

const config = loadBridgeConfig();
const app = createBridgeServer(config);

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info(`AgentDock desktop bridge listening at http://${config.host}:${config.port}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
