import React, { useEffect, useState } from "react";
import { useChatRuntime } from "@entities/chat/model/chatRuntime";
import { CommunityCapabilityPanel, type CommunityPoll, type CommunityNotification } from "@entities/community/ui/CommunityCapabilityPanel";
import type { CommunityEvent } from "@entities/community/model/communityCapabilities";
import { ToolButton } from "@shared/ui/design";
import { CalendarGlyph } from "@shared/ui/design/icons";
import { Modal } from "@shared/ui/Modal";

type Event = CommunityEvent & { createdBy?: string };
const values = <T,>(value: T[] | Record<string, T>): T[] => Array.isArray(value) ? value : Object.values(value);
function localDateTime(value: number) { const date = new Date(value); return new Date(value - date.getTimezoneOffset() * 60000).toISOString().slice(0,16); }

/** Participation is independent of the room management workspace. */
export function CommunityParticipation() {
  const { live, view, actions } = useChatRuntime();
  const channelId = view.currentChannelId;
  const [events, setEvents] = useState<Event[]>([]);
  const [polls, setPolls] = useState<CommunityPoll[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState<Event>();
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!channelId || view.showingDm) return;
    let active = true;
    void Promise.all([
      live.queries.eventsForScope({ scopeType: "channel", scopeId: channelId }),
      live.queries.pollsForScope({ scopeType: "channel", scopeId: channelId }),
      live.queries.calendarNotificationsForMember()
    ]).then(([nextEvents, nextPolls, nextNotifications]) => {
      if (!active) return;
      setEvents(values(nextEvents)); setPolls(values(nextPolls)); setNotifications(values((nextNotifications || []) as CommunityNotification[] | Record<string, CommunityNotification>)); setError("");
    }, (value) => { if (active) setError(value instanceof Error ? value.message : "Community activity could not be loaded."); });
    return () => { active = false; };
  }, [live, channelId, view.showingDm, revision, live.state.calendarEvents, live.state.polls]);
  async function run(task: () => Promise<void>) {
    setBusy(true); setError("");
    try { await task(); setRevision((value) => value + 1); }
    catch (value) { setError(value instanceof Error ? value.message : "The action could not be completed."); }
    finally { setBusy(false); }
  }
  if (view.showingDm || !channelId) return null;
  // Ask the permission API per event so custom roles, scoped grants and creator ownership all apply.
  const eventControls = events.map((event) => ({ event, canEdit: live.can("calendarEventUpdate", { eventId: event.id }), canCancel: live.can("calendarEventCancel", { eventId: event.id }) }))
    .filter(({ canEdit, canCancel }) => canEdit || canCancel);
  return <>
    <ToolButton icon={<CalendarGlyph size={19} />} label="Polls and events" count={polls.length + events.length} aria-haspopup="dialog" aria-expanded={open} active={open} onClick={() => setOpen(true)} />
    <Modal open={open} onClose={() => setOpen(false)} wide icon={<CalendarGlyph size={20} />} title="Polls and events"
      description={`Quick decisions and the calendar for #${view.channels?.find((channel) => channel.id === channelId)?.name || channelId}.`}>
    <div className="community-participation" aria-label="Community participation" role="region">
    {error ? <p role="alert">{error}</p> : null}
    <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
      <CommunityCapabilityPanel channelId={channelId} events={events} polls={polls} notifications={notifications}
        canModerate={live.can("pollClose")} canCreatePoll={live.can("pollCreate")} canScheduleEvent={live.can("calendarEventCreate")}
        onCreatePoll={(input) => void run(() => actions.createPoll(input))}
        onVotePoll={live.can("pollVote") ? (id, options) => void run(() => actions.votePoll(id, options)) : undefined}
        onClosePoll={(id) => void run(() => actions.closePoll(id))}
        onScheduleEvent={(input) => void run(() => actions.scheduleEvent(input))}
        onRsvpEvent={live.can("calendarEventRsvp") ? (id, status) => void run(() => actions.rsvpEvent(id, status)) : undefined}
        onReadNotification={(id) => void run(() => actions.readCalendarNotification(id))} />
      {eventControls.map(({ event, canEdit, canCancel }) => <div key={event.id}>
        <span>{event.title}</span>{" "}
        {canEdit ? <><button type="button" onClick={() => { setEditing(event); setTitle(event.title); setStartsAt(localDateTime(event.startsAt || Date.now())); setLocation(event.location || ""); setDescription(event.description || ""); }}>Edit event</button>{" "}</> : null}
        {canCancel ? <button type="button" onClick={() => void run(() => actions.cancelEvent(event.id))}>Cancel event</button> : null}
      </div>)}
      {editing ? <form aria-label="Edit event" onSubmit={(event) => { event.preventDefault(); const time = Date.parse(startsAt); if (!title.trim() || !Number.isFinite(time)) return; void run(async () => { await actions.updateEvent({ eventId: editing.id, title: title.trim(), startsAt: time, location, description }); setEditing(undefined); }); }}>
        <label>Event title<input required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>Start time ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input required type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
        <label>Location<input value={location} onChange={(event) => setLocation(event.target.value)} /></label>
        <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        <button type="submit">Save event</button><button type="button" onClick={() => setEditing(undefined)}>Discard changes</button>
      </form> : null}
    </fieldset>
    </div>
    </Modal>
  </>;
}
