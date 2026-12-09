import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChatUiStoreProvider } from "@entities/chat/model/chatUiStore";
import { MessageFeed } from "./MessageFeed";

const keys = { closedDirectThreads: "visibility:closed", memberPreferences: "visibility:members", readAtByThread: "visibility:read", voicePreferences: "visibility:voice", voiceReconnect: "visibility:reconnect" };
const message = (index: number) => ({ id: `m${index}`, channelId: "general", authorId: "bob", body: `Message ${index}`, createdAt: index, reactions: {}, deletedAt: null, pinnedAt: null }) as any;
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it("bounds a long conversation to 200 rows and exposes earlier and later navigation", () => {
  const { container } = render(<ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={Array.from({ length: 1000 }, (_, index) => message(index))} onSend={vi.fn()} /></ChatUiStoreProvider>);
  expect(container.querySelectorAll("[data-visible-message-id]")).toHaveLength(200);
  expect(screen.queryByText("Message 0", { exact: true })).not.toBeInTheDocument();
  expect(screen.getByText("Message 999", { exact: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show earlier messages" }));
  expect(container.querySelectorAll("[data-visible-message-id]")).toHaveLength(200);
  expect(screen.queryByText("Message 999", { exact: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Jump to latest" }));
  expect(screen.getByText("Message 999", { exact: true })).toBeInTheDocument();
}, 20_000); // Renders 200 rows in jsdom; slow when other suites share the machine.

it("marks only a message actually visible in a focused, visible feed", async () => {
  vi.useFakeTimers();
  let focused = false;
  vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const isBelow = this.dataset.visibleMessageId === "m2";
    return { top: isBelow ? 120 : 0, bottom: isBelow ? 140 : 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: 0, toJSON() {} };
  });
  const onVisibleMessage = vi.fn();
  render(<ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={[message(1), message(2)]} onSend={vi.fn()} onVisibleMessage={onVisibleMessage} /></ChatUiStoreProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(onVisibleMessage).not.toHaveBeenCalled();
  focused = true; fireEvent.focus(window);
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(onVisibleMessage).toHaveBeenLastCalledWith(expect.objectContaining({ id: "m1" }));
  expect(onVisibleMessage.mock.calls.some(([value]) => value.id === "m2")).toBe(false);
});

it("does not mark a visible feed read through a covering modal", async () => {
  vi.useFakeTimers();
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 0, bottom: 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: 0, toJSON() {} });
  const onVisibleMessage = vi.fn();
  const view = (covered: boolean) => <ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={[message(1)]} onSend={vi.fn()} onVisibleMessage={onVisibleMessage} />{covered ? <div role="dialog" aria-modal="true">Switch call</div> : null}</ChatUiStoreProvider>;
  const { rerender } = render(view(true));
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(onVisibleMessage).not.toHaveBeenCalled();
  rerender(view(false)); fireEvent.focus(window);
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(onVisibleMessage).toHaveBeenCalledWith(expect.objectContaining({ id: "m1" }));
});

it("collapses ignored messages until the reader explicitly reveals them", () => {
  render(<ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={[message(1)]} hiddenAuthorIds={["bob"]} memberNamesById={{ bob: "Bob" }} onSend={vi.fn()} /></ChatUiStoreProvider>);
  expect(screen.queryByText("Message 1", { exact: true })).not.toBeInTheDocument();
  expect(screen.getByText("Hidden message from Bob")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show message" }));
  expect(screen.getByText("Message 1", { exact: true })).toBeInTheDocument();
});

it("does not expose an ignored author's text through reply previews or pins", () => {
  const hidden = { ...message(1), body: "Hidden original", pinnedAt: 10 };
  const reply = { ...message(2), authorId: "alice", replyToId: hidden.id, body: "Visible reply" };
  render(<ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={[hidden, reply]} hiddenAuthorIds={["bob"]} memberNamesById={{ bob: "Bob" }} onSend={vi.fn()} /></ChatUiStoreProvider>);
  expect(screen.queryByText("Hidden original")).not.toBeInTheDocument();
  expect(screen.getByText("Replying to a hidden message from Bob")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Pinned messages (1)" }));
  expect(screen.queryByText("Hidden original")).not.toBeInTheDocument();
});

it("pages the complete pin list and jumps outside the ordinary feed window", () => {
  const messages = Array.from({ length: 220 }, (_, index) => ({ ...message(index), pinnedAt: index < 60 ? index + 1 : null }));
  const { container } = render(<ChatUiStoreProvider storageKeys={keys}><MessageFeed title="General" mode="channel" messages={messages} memberNamesById={{ bob: "Bob" }} onSend={vi.fn()} /></ChatUiStoreProvider>);
  expect(container.querySelector('[data-visible-message-id="m0"]')).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pinned messages (60)" }));
  const pins = screen.getByRole("complementary", { name: "Pinned messages" });
  expect(within(pins).getAllByRole("article")).toHaveLength(50);
  fireEvent.click(within(pins).getByRole("button", { name: "Next pins" }));
  expect(within(pins).getAllByRole("article")).toHaveLength(10);
  const original = within(pins).getByText("Message 0", { exact: true }).closest("article")!;
  fireEvent.click(within(original).getByRole("button", { name: "Jump to message" }));
  expect(container.querySelector('[data-visible-message-id="m0"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-visible-message-id="m0"]')).toHaveLength(1);
});
