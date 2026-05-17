import type {
  DiffSummary,
  Project,
  TaskCreatePayload,
  TaskRunResponse,
  TaskSessionDetail
} from "@agentdock/shared";

const DEFAULT_BRIDGE_URL = "http://192.168.1.12:4318";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class BridgeClient {
  constructor(
    private readonly baseUrl = process.env.EXPO_PUBLIC_AGENTDOCK_BRIDGE_URL ?? DEFAULT_BRIDGE_URL,
    private readonly fetchImpl: FetchLike = fetch
  ) {}

  async projects(): Promise<Project[]> {
    const response = await this.request<{ projects: Project[] }>("/projects");
    return response.projects;
  }

  async sessions(projectId?: string): Promise<TaskSessionDetail[]> {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
    const response = await this.request<{ sessions: TaskSessionDetail[] }>(`/sessions${query}`);
    return response.sessions;
  }

  async session(sessionId: string): Promise<TaskSessionDetail> {
    const response = await this.request<{ session: TaskSessionDetail }>(`/sessions/${encodeURIComponent(sessionId)}`);
    return response.session;
  }

  async startTask(payload: TaskCreatePayload): Promise<TaskSessionDetail> {
    const response = await this.request<TaskRunResponse>("/tasks", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    return response.session;
  }

  async diff(projectId: string): Promise<DiffSummary> {
    return this.request<DiffSummary>(`/projects/${encodeURIComponent(projectId)}/diff`);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("content-type", "application/json");
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, headers });
    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }
    return (await response.json()) as T;
  }
}

export const bridgeClient = new BridgeClient();
