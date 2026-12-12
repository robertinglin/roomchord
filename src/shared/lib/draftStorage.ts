/** Device-local drafts. The non-exportable key and ciphertext stay in IndexedDB. */
const DATABASE = "mosh-private-drafts-v1";
const queues = new Map<string, Promise<unknown>>();
let database: Promise<IDBDatabase> | undefined;

function request<T>(value: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    value.onsuccess = () => resolve(value.result);
    value.onerror = () => reject(value.error || new Error("Draft storage is unavailable."));
  });
}

function open(): Promise<IDBDatabase> {
  if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return Promise.reject(new Error("This browser cannot save drafts. Keep this page open until your message is sent."));
  if (!database) database = new Promise((resolve, reject) => {
    const value = indexedDB.open(DATABASE, 1);
    value.onupgradeneeded = () => {
      value.result.createObjectStore("keys");
      value.result.createObjectStore("entries");
    };
    value.onsuccess = () => {
      value.result.onversionchange = () => { value.result.close(); database = undefined; };
      resolve(value.result);
    };
    value.onerror = () => { database = undefined; reject(value.error); };
    value.onblocked = () => { database = undefined; reject(new Error("Close the older Mosh tab to enable draft storage.")); };
  });
  return database;
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("Could not save the draft."));
  });
}

async function keyFor(db: IDBDatabase, owner: string): Promise<CryptoKey> {
  const existing = await request(db.transaction("keys").objectStore("keys").get(owner)) as CryptoKey | undefined;
  if (existing) return existing;
  const generated = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  try {
    const transaction = db.transaction("keys", "readwrite");
    transaction.objectStore("keys").add(generated, owner);
    await committed(transaction);
    return generated;
  } catch (error) {
    // Another tab can create the same account key while WebCrypto is running.
    const raced = await request(db.transaction("keys").objectStore("keys").get(owner)) as CryptoKey | undefined;
    if (raced) return raced;
    throw error;
  }
}

export function draftScopeKey(owner: string, room: string, scope: string): string {
  return JSON.stringify([owner, room, scope]);
}

export async function readPrivateDraft<T>(owner: string, scope: string): Promise<T | undefined> {
  await queues.get(scope)?.catch(() => undefined);
  const db = await open();
  const entry = await request(db.transaction("entries").objectStore("entries").get(scope)) as { iv: Uint8Array<ArrayBuffer>; ciphertext: ArrayBuffer } | undefined;
  if (!entry) return undefined;
  const key = await keyFor(db, owner);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: entry.iv, additionalData: new TextEncoder().encode(scope) }, key, entry.ciphertext);
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export function writePrivateDraft(owner: string, scope: string, value: unknown): Promise<void> {
  // Serialize at invocation time; later UI changes must not alter a queued send.
  const plaintext = value === undefined ? undefined : JSON.stringify(value);
  const next = (queues.get(scope) || Promise.resolve()).catch(() => undefined).then(async () => {
    const db = await open();
    if (plaintext === undefined) {
      const transaction = db.transaction("entries", "readwrite");
      transaction.objectStore("entries").delete(scope);
      await committed(transaction);
      return;
    }
    const key = await keyFor(db, owner);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(scope) }, key, new TextEncoder().encode(plaintext));
    const transaction = db.transaction("entries", "readwrite");
    transaction.objectStore("entries").put({ iv, ciphertext }, scope);
    await committed(transaction);
  });
  queues.set(scope, next);
  void next.finally(() => { if (queues.get(scope) === next) queues.delete(scope); }).catch(() => undefined);
  return next;
}

/** Remove one stored draft. Queued behind pending writes so a deleted record cannot be resurrected. */
export function deletePrivateDraft(scope: string): Promise<void> {
  return writePrivateDraft("", scope, undefined);
}

/** Remove every stored draft whose scope key matches. Used to clean up records whose room is no longer known. */
export async function deletePrivateDrafts(match: (scope: string) => boolean): Promise<number> {
  const db = await open();
  const keys = await request(db.transaction("entries").objectStore("entries").getAllKeys());
  const scopes = keys.filter((key): key is string => typeof key === "string" && match(key));
  await Promise.all(scopes.map((scope) => deletePrivateDraft(scope)));
  return scopes.length;
}

export type MessageSendOptions = {
  clientOperationId?: string;
  replyToId?: string;
  notifyReply?: boolean;
  /** Room custom stickers attached to the message (channel messages only). */
  customMediaRefs?: Array<{ mediaId: string; scopeType: string; scopeId: string; mediaType: "emoji" | "sticker" | "gif" | "voice" }>;
};

export function messageOperationId(): string {
  return `mosh-message:${crypto.randomUUID()}`;
}
