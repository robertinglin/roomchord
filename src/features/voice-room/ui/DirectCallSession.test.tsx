import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DirectCallSession } from "./DirectCallSession";
import { defaultVoicePreferences } from "@entities/chat/model/localVoicePreferences";

afterEach(() => { vi.restoreAllMocks(); document.getElementById("mtn-mosh-audio-sink")?.remove(); });
it("keeps the same audible stream when the call view opens and closes and chat selection changes", () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const track = { kind: "audio", readyState: "live" };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track], getVideoTracks: () => [] } as unknown as MediaStream;
  const calls = {
    clientId: "alice-client", memberIds: ["alice", "bob"], memberIdForClientId: (id: string) => id === "bob-client" ? "bob" : "alice",
    state: { status: "connected", directRoomId: "call-room", media: { audio: true, video: false }, room: { status: "connected", mediaRoomId: "call-room", remoteStreams: [{ clientId: "bob-client", name: "Bob", stream, media: { audio: true, video: false } }] } },
    endCall: vi.fn(), updateMedia: vi.fn(), retry: vi.fn(), watchScreenShare: vi.fn(), stopWatchingScreenShare: vi.fn(),
    quality: { status: "good", message: "Connection quality is good." }
  } as any;
  const base = { directCalls: calls, actorName: "Alice", voicePreferences: defaultVoicePreferences(), participantVolumes: { bob: 0.4 } };
  const onCloseView = vi.fn();
  const { rerender, unmount } = render(<><DirectCallSession {...base} /><section aria-label="Messages">Group chat</section></>);
  expect(screen.queryByLabelText("Active direct call")).not.toBeInTheDocument();
  const audio = document.querySelector<HTMLAudioElement>('[aria-label="Bob room audio"]')!;
  expect(audio.srcObject).toBe(stream);
  expect(audio.volume).toBe(0.4);
  rerender(<><DirectCallSession {...base} viewOpen onCloseView={onCloseView} /><section aria-label="Messages">Group chat</section></>);
  expect(screen.getByLabelText("Active direct call")).toBeInTheDocument();
  expect(document.querySelector('[aria-label="Bob room audio"]')).toBe(audio);
  expect(screen.getByLabelText("Messages")).toHaveTextContent("Group chat");
  expect(document.querySelectorAll('[aria-label="Bob room audio"]')).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Close call view" }));
  expect(onCloseView).toHaveBeenCalledOnce();
  rerender(<><DirectCallSession {...base} /><section aria-label="Messages">Another channel</section></>);
  expect(document.querySelector('[aria-label="Bob room audio"]')).toBe(audio);
  expect(audio.srcObject).toBe(stream);
  expect(calls.endCall).not.toHaveBeenCalled();
  rerender(<><DirectCallSession {...base} held={true} /><section aria-label="Messages">Another channel</section></>);
  expect(audio.muted).toBe(true);
  unmount();
  expect(audio.srcObject).toBeNull();
});
