import type { CallSignal, CallSignalAuth, PeerJsPeer, RelaySfuInfo } from "@mtngg/sdk/browser/types";
import type { PeerJsSignalingConfig } from "@mtngg/sdk/browser/relayAddress";
import type { EphemeralToken, EphemeralTokenHandle } from "@mtngg/sdk/browser/liveRoomConnector";
import { EncryptedRoomPayload } from "@mtngg/sdk/browser/crypto";

export type ChatMediaBridge = {
  available?: boolean;
  clientId?: string;
  getCallPublicKey?: () => string | undefined | Promise<string | undefined>;
  getMediaPeer?: () => PeerJsPeer | undefined;
  getMediaPeerAddress?: () => string | undefined;
  subscribeMediaPeer?: (listener: () => void) => () => void;
  getRelaySfuInfo?: () => RelaySfuInfo | undefined;
  /** Connects to the SFU of a different relay of this room. An older launcher does not have it. */
  openRelaySfu?: (relayAddress?: string) => Promise<RelaySfuInfo | undefined>;
  closeRelaySfu?: (relayAddress?: string) => Promise<void>;
  createMediaPeer?: (signaling: PeerJsSignalingConfig) => Promise<PeerJsPeer>;
  encryptRoomPayload?: <T>(kind: string, value: T) => Promise<EncryptedRoomPayload>;
  decryptRoomPayload?: <T>(kind: string, payload: EncryptedRoomPayload) => Promise<T>;
  encryptRelayPayload?: <T>(kind: string, value: T, relayPublicKey?: string) => Promise<unknown | undefined>;
  sendPeerSignal?: (targetClientId: string, targetPeerId: string | undefined, signal: CallSignal, auth: CallSignalAuth | undefined) => boolean | Promise<boolean>;
  /** Tells the other device that this app used the signal. Without it, that device sends the signal again. */
  acknowledgeCallSignalApplied?: (signalId: string) => boolean | Promise<boolean>;
  rejectCallSignalExpired?: (signalId: string) => boolean | Promise<boolean>;
  claimEphemeralToken?: (claim: { id?: string; kind: string; scope: string; payload?: Record<string, unknown>; ttlMs?: number }) => EphemeralTokenHandle;
  getEphemeralTokens?: () => EphemeralToken[];
  subscribeEphemeralTokens?: (listener: (tokens: EphemeralToken[]) => void) => () => void;
  subscribeRelayMessage?: (listener: (message: unknown) => void) => () => void;
};

export function mediaBridgeFromHost(host: unknown): ChatMediaBridge | undefined {
  const bridge = host as ChatMediaBridge | undefined;
  if (bridge?.available === false) return undefined;
  if (!bridge?.getMediaPeer || !bridge.sendPeerSignal || !bridge.subscribeRelayMessage) return undefined;
  return bridge;
}
