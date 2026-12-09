import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { InviteDialog } from "./InviteDialog";

const runtime: any = {};
vi.mock("@entities/chat/model/chatRuntime", () => ({ useChatRuntime: () => runtime }));

const role = (id: string) => ({ id, name: id[0].toUpperCase() + id.slice(1) });
const roles = ["owner", "admin", "moderator", "member", "guest"].map(role);
function liveWith(policyRoles: string[], defaultRole: string) {
  return { management: { getSnapshot: vi.fn(async () => ({ roles, canCreateInvites: true, canManageInvites: false, invitePolicy: { roles: policyRoles, defaultRole } })) } };
}

beforeEach(() => {
  runtime.actions = { createInvite: vi.fn(async () => ({ url: "https://invite.example/abc" })) };
});

it("submits the role it shows when the default role is not offered", async () => {
  runtime.live = liveWith(["guest", "member"], "moderator");
  render(<InviteDialog onClose={vi.fn()} />);
  const select = await screen.findByRole("combobox", { name: "Invite role" });
  expect(select).toHaveValue("member");
  await userEvent.click(screen.getByRole("button", { name: "Create invitation" }));
  await waitFor(() => expect(runtime.actions.createInvite).toHaveBeenCalledWith(expect.objectContaining({ roleId: "member" })));
});

it("keeps the shown and submitted role in step after the offered roles change", async () => {
  const user = userEvent.setup();
  runtime.live = liveWith(["member", "moderator"], "member");
  const view = render(<InviteDialog onClose={vi.fn()} />);
  await user.selectOptions(await screen.findByRole("combobox", { name: "Invite role" }), "moderator");
  runtime.live = liveWith(["guest", "member"], "admin");
  view.rerender(<InviteDialog onClose={vi.fn()} />);
  await waitFor(() => expect(screen.queryByRole("option", { name: "Moderator" })).toBeNull());
  const select = screen.getByRole("combobox", { name: "Invite role" });
  expect(screen.queryByRole("option", { name: "Owner" })).toBeNull();
  expect(select).toHaveValue("member");
  await user.click(screen.getByRole("button", { name: "Create invitation" }));
  await waitFor(() => expect(runtime.actions.createInvite).toHaveBeenCalledWith(expect.objectContaining({ roleId: (select as HTMLSelectElement).value })));
});
