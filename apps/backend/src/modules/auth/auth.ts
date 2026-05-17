import type { FastifyRequest } from "fastify";
import type { BackendConfig } from "../../common/config/env.js";

export type AuthContext = {
  userId: string;
  email: string;
};

export function getAuthContext(request: FastifyRequest, config: BackendConfig): AuthContext {
  const header = request.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;
  if (token && token === config.developmentAuthToken) {
    return { userId: "user_dev", email: "developer@example.com" };
  }
  throw Object.assign(new Error("Unauthorized"), { statusCode: 401 });
}
