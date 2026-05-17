import type { AuditAction, AuditRecord } from "@agentdock/shared";
import { createId } from "../../common/crypto/ids.js";

export class AuditStore {
  private readonly records: AuditRecord[] = [];

  append(input: {
    userId: string;
    action: AuditAction;
    deviceId?: string;
    projectId?: string;
    metadata?: Record<string, unknown>;
  }): AuditRecord {
    const record: AuditRecord = {
      id: createId("audit"),
      userId: input.userId,
      action: input.action,
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString()
    };
    if (input.deviceId !== undefined) record.deviceId = input.deviceId;
    if (input.projectId !== undefined) record.projectId = input.projectId;
    this.records.push(record);
    return record;
  }

  listForUser(userId: string): AuditRecord[] {
    return this.records.filter((record) => record.userId === userId);
  }

  deleteForUser(userId: string): void {
    for (let index = this.records.length - 1; index >= 0; index -= 1) {
      if (this.records[index]?.userId === userId) {
        this.records.splice(index, 1);
      }
    }
  }
}
