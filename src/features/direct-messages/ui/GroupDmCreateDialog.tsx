import React, { useId, useMemo, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Modal } from "@shared/ui/Modal";
import { PeopleGlyph } from "@shared/ui/design/icons";
import { button } from "@shared/ui/manage.styles";
import type { DirectThreadReservation } from "@mtngg/sdk/client";

export type GroupThreadInput = { memberIds: string[]; name?: string };
export type MemberOption = { id: string; name: string };

export function GroupDmCreateDialog({
  memberCandidates,
  onClose,
  onCreate,
  onCreated
}: {
  memberCandidates: MemberOption[];
  onClose: () => void;
  onCreate: (input: GroupThreadInput) => Promise<DirectThreadReservation>;
  onCreated: (threadId: string) => void;
}) {
  const formId = useId();
  const [query, setQuery] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const [error, setError] = useState<string>();
  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return memberCandidates;
    return memberCandidates.filter((member) => member.name.toLocaleLowerCase().includes(normalizedQuery));
  }, [memberCandidates, query]);

  function toggleMember(memberId: string) {
    setSelectedMemberIds((current) => current.includes(memberId)
      ? current.filter((id) => id !== memberId)
      : [...current, memberId]);
  }

  const [pending, setPending] = useState(false);

  async function createGroup(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedMemberIds.length || pending) return;
    setPending(true);
    setError("");
    try {
      const reservation = await onCreate({ memberIds: selectedMemberIds, name: groupName.trim() || undefined });
      onCreated(reservation.threadId);
      onClose();
    } catch (cause) {
      console.warn("Creating group DM failed:", cause);
      setError("The group couldn't be created. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      closeLabel="Close group DM dialog"
      icon={<PeopleGlyph size={18} />}
      title="New group conversation"
      description="Search for people, then choose who to add."
      footer={<>
        <button type="button" onClick={onClose} {...stylex.props(button.btn, button.secondary)}>Cancel</button>
        <button type="submit" form={formId} disabled={!selectedMemberIds.length || pending} {...stylex.props(button.btn, button.primary)}>{pending ? "Creating…" : "Create group DM"}</button>
      </>}
    >
      <form id={formId} className="group-dm-body" aria-label="Create group DM" onSubmit={(event) => { void createGroup(event); }}>
        <label className="group-dm-search">
          <span>Participants</span>
          <input
            type="search"
            aria-label="Search participants"
            placeholder="Type a name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <fieldset className="group-dm-people" aria-label="People to add">
          <legend>{selectedMemberIds.length ? `${selectedMemberIds.length} selected` : "Choose people"}</legend>
          {filteredMembers.map((member) => (
            <label key={member.id}>
              <input type="checkbox" aria-label={member.name} checked={selectedMemberIds.includes(member.id)} onChange={() => toggleMember(member.id)} />
              <span>{member.name}</span>
            </label>
          ))}
          {memberCandidates.length === 0 ? (
            <div className="group-dm-empty" role="status"><strong>No one to add yet</strong><span>Invite or connect with someone before starting a group conversation.</span></div>
          ) : filteredMembers.length === 0 ? (
            <div className="group-dm-empty" role="status"><strong>No matches</strong><span>Try another name.</span></div>
          ) : null}
        </fieldset>
        <label className="group-dm-name">Group name <span>Optional</span><input aria-label="New group name" disabled={!memberCandidates.length} placeholder="e.g. Design crew" value={groupName} onChange={(event) => setGroupName(event.target.value)} /></label>
        {error ? <span role="alert" className="group-dm-error">{error}</span> : null}
      </form>
    </Modal>
  );
}
