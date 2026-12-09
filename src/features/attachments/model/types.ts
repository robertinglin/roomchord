export type { AttachmentRecord, EncryptedFileRecord, AttachmentTransferState } from "@shared/model/attachments";
export type AttachmentScope = { scopeType: "channel" | "direct.thread" | "thread"; scopeId: string };
