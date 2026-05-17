import { watch, type FSWatcher } from "node:fs";

export class WorkspaceWatcher {
  private readonly watchers = new Map<string, FSWatcher>();

  watch(projectId: string, projectPath: string, onChange: (path: string) => void): void {
    if (this.watchers.has(projectId)) return;
    const watcher = watch(projectPath, { recursive: true }, (_event, filename) => {
      if (filename) onChange(String(filename));
    });
    this.watchers.set(projectId, watcher);
  }

  close(projectId: string): void {
    this.watchers.get(projectId)?.close();
    this.watchers.delete(projectId);
  }

  closeAll(): void {
    for (const watcher of this.watchers.values()) watcher.close();
    this.watchers.clear();
  }
}
