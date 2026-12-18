"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Search, Users, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";
import { CHANNELS_KEY, useChannels, type Chat, type ChatMessage } from "@/lib/chat";
import { useMe } from "@/lib/me";
import { getSocket } from "@/lib/socket";
import { showDateTime } from "@/lib/work";

type History = { messages: ChatMessage[]; hasMore: boolean; lastReadMessageId: string | null };
type Person = { id: string; name: string; role: string };
const EDIT_MS = 10 * 60_000;
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

function Avatar({ name, group }: { name: string; group?: boolean }) {
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-ink bg-paper text-xs font-semibold"
    >
      {group ? <Users size={16} strokeWidth={1.5} /> : initials(name)}
    </span>
  );
}

/** S22 (changed by D46). Chat list on the left, bubble conversation on the right, like a messenger. */
export function ChatView() {
  const router = useRouter();
  const search = useSearchParams();
  const channels = useChannels();
  const wanted = search.get("channel");
  const current = channels.data?.chats.find((c) => c.id === wanted);
  const choose = (id: string | null) =>
    router.replace(id ? `/app/chat?channel=${id}` : "/app/chat");

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Chat</h1>
      {channels.isLoading && <LoadingState />}
      {channels.error && (
        <ErrorState message={messageOf(channels.error)} onRetry={() => void channels.refetch()} />
      )}
      {channels.data && (
        <div className="grid h-[calc(100vh-130px)] min-h-96 grid-cols-[340px_minmax(0,1fr)] border border-grey-85 max-md:grid-cols-1">
          <div className={cn("min-h-0 border-r border-grey-85", current && "max-md:hidden")}>
            <ChatList chats={channels.data.chats} currentId={current?.id} onChoose={choose} />
          </div>
          {current ? (
            <Pane key={current.id} channel={current} onBack={() => choose(null)} />
          ) : (
            <div className="flex items-center justify-center p-6 text-grey-50 max-md:hidden">
              Select a chat, or start a new one.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChatList({
  chats,
  currentId,
  onChoose,
}: {
  chats: Chat[];
  currentId?: string;
  onChoose: (id: string) => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [menu, setMenu] = useState(false);
  const [pick, setPick] = useState(false);
  const [group, setGroup] = useState(false);
  const [q, setQ] = useState("");
  const people = useQuery({
    queryKey: ["chat", "people"],
    queryFn: () => api<Person[]>("/chat/people"),
    enabled: pick || group,
  });
  const shown = chats.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
  async function startDirect(userId: string) {
    try {
      const dm = await api<{ id: string }>("/chat/dm", "POST", { userId });
      await queries.invalidateQueries({ queryKey: CHANNELS_KEY });
      setPick(false);
      onChoose(dm.id);
    } catch (error) {
      toast(messageOf(error));
    }
  }

  return (
    <aside className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-grey-85 p-2">
        <Input
          aria-label="Search chats"
          placeholder="Search chats"
          className="h-8"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Popover open={menu} onOpenChange={setMenu}>
          <PopoverTrigger asChild>
            <Button variant="secondary" aria-label="New chat" className="h-8 px-2">
              <Plus size={16} strokeWidth={1.5} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-44 p-0">
            <button
              type="button"
              className="block w-full px-3 py-2 text-left hover:bg-grey-95"
              onClick={() => {
                setMenu(false);
                setPick(true);
              }}
            >
              New message
            </button>
            <button
              type="button"
              className="block w-full px-3 py-2 text-left hover:bg-grey-95"
              onClick={() => {
                setMenu(false);
                setGroup(true);
              }}
            >
              New group
            </button>
          </PopoverContent>
        </Popover>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {chats.length === 0 && (
          <li className="p-4 text-grey-50">No chats yet. Use + to message someone.</li>
        )}
        {chats.length > 0 && shown.length === 0 && (
          <li className="p-4 text-grey-50">No chat matches.</li>
        )}
        {shown.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onChoose(c.id)}
              aria-current={c.id === currentId ? "true" : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 border-b border-grey-85 border-l-2 border-l-transparent px-3 py-2 text-left hover:bg-grey-95",
                c.id === currentId && "border-l-ink bg-grey-95",
              )}
            >
              <Avatar name={c.name} group={c.type === "GROUP"} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate", c.unread > 0 && "font-semibold")}>{c.name}</span>
                  {c.last && (
                    <time className="shrink-0 font-mono text-[11px] text-grey-50">
                      {listTime(c.last.at)}
                    </time>
                  )}
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-grey-50">
                    {c.last
                      ? c.last.deleted
                        ? "This message was deleted"
                        : `${c.last.mine ? "You: " : c.type === "GROUP" ? `${c.last.senderName.split(" ")[0]}: ` : ""}${c.last.body}`
                      : "No messages yet"}
                  </span>
                  {c.unread > 0 && (
                    <span className="min-w-5 shrink-0 rounded-[2px] bg-ink px-1 text-center font-mono text-[11px] text-paper">
                      {c.unread}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Modal trigger={<span />} open={pick} onOpenChange={setPick} title="New message">
        <PersonList
          people={people.data}
          loading={people.isLoading}
          onPick={(p) => void startDirect(p.id)}
        />
      </Modal>
      <GroupModal
        open={group}
        onClose={() => setGroup(false)}
        people={people.data}
        onDone={(id) => {
          setGroup(false);
          void queries.invalidateQueries({ queryKey: CHANNELS_KEY });
          onChoose(id);
        }}
      />
    </aside>
  );
}

function listTime(iso: string) {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? time(iso)
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" });
}

function PersonList({
  people,
  loading,
  onPick,
}: {
  people?: Person[];
  loading: boolean;
  onPick: (p: Person) => void;
}) {
  return (
    <ul className="max-h-72 overflow-y-auto border border-grey-85">
      {loading && <li className="px-3 py-2 text-grey-50">Loading</li>}
      {people?.length === 0 && <li className="px-3 py-2 text-grey-50">No one else yet.</li>}
      {people?.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            className="flex w-full items-center gap-2 border-b border-grey-85 px-3 py-1.5 text-left hover:bg-grey-95"
            onClick={() => onPick(p)}
          >
            <Avatar name={p.name} />
            <span>{p.name}</span>
            <span className="ml-auto text-xs text-grey-50">{p.role.toLowerCase()}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function GroupModal({
  open,
  onClose,
  people,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  people?: Person[];
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  async function create() {
    setBusy(true);
    try {
      const g = await api<{ id: string }>("/chat/groups", "POST", {
        name: name.trim(),
        memberIds: chosen,
      });
      setName("");
      setChosen([]);
      onDone(g.id);
    } catch (error) {
      toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal trigger={<span />} open={open} onOpenChange={(o) => !o && onClose()} title="New group">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-label">Group name</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Audit team" />
        </label>
        <div>
          <p className="mb-1 text-label">Members ({chosen.length})</p>
          <ul className="max-h-60 overflow-y-auto border border-grey-85">
            {!people && <li className="px-3 py-2 text-grey-50">Loading</li>}
            {people?.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-2 border-b border-grey-85 px-3 py-1.5 hover:bg-grey-95">
                  <input
                    type="checkbox"
                    checked={chosen.includes(p.id)}
                    onChange={() => toggle(p.id)}
                  />
                  {p.name}
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy || name.trim().length < 2 || chosen.length === 0}
            onClick={() => void create()}
          >
            Create group
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Pane({ channel, onBack }: { channel: Chat; onBack: () => void }) {
  const me = useMe();
  const toast = useToast();
  const queries = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [firstUnread, setFirstUnread] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState<Record<string, string>>({});
  const [find, setFind] = useState("");
  const [finding, setFinding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTyped = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  const url = `/chat/channels/${channel.id}/messages`;
  const first = useQuery({
    queryKey: ["chat", "history", channel.id, find],
    queryFn: () => api<History>(`${url}${find ? `?q=${encodeURIComponent(find)}` : ""}`),
  });

  // Replace the log when a first page arrives.
  useEffect(() => {
    if (!first.data) return;
    setMessages(first.data.messages);
    setHasMore(first.data.hasMore);
    const read = first.data.lastReadMessageId;
    const at = read ? first.data.messages.findIndex((m) => m.id === read) : -1;
    const next = first.data.messages[at + 1];
    setFirstUnread(!find && next && next.sender.id !== me.userId ? next.id : null);
    stick.current = true;
  }, [first.data, find, me]);

  const markRead = useCallback(
    (list: ChatMessage[]) => {
      const last = list.at(-1);
      if (!last) return;
      getSocket().emit("channel:read", { channelId: channel.id, messageId: last.id }, () => {
        void queries.invalidateQueries({ queryKey: CHANNELS_KEY });
      });
    },
    [channel.id, queries],
  );
  useEffect(() => {
    if (first.data && !find) markRead(first.data.messages);
  }, [first.data, find, markRead]);

  // Live events for this channel.
  useEffect(() => {
    const socket = getSocket();
    const mine = (m: { channelId: string }) => m.channelId === channel.id;
    const added = (m: ChatMessage) => {
      if (!mine(m) || find) return;
      setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
      setTyping((t) => {
        const { [m.sender.id]: _gone, ...rest } = t;
        void _gone;
        return rest;
      });
      markRead([m]);
    };
    const edited = (m: ChatMessage) =>
      mine(m) && setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
    const removed = (m: { id: string; channelId: string }) =>
      mine(m) &&
      setMessages((list) =>
        list.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "" } : x)),
      );
    const typed = (t: { channelId: string; userId: string; name: string }) => {
      if (!mine(t)) return;
      setTyping((all) => ({ ...all, [t.userId]: t.name }));
      setTimeout(
        () =>
          setTyping((all) => {
            const { [t.userId]: _x, ...rest } = all;
            void _x;
            return rest;
          }),
        3000,
      );
    };
    const reconnect = () => void first.refetch();
    socket.on("message:new", added);
    socket.on("message:edited", edited);
    socket.on("message:deleted", removed);
    socket.on("typing", typed);
    socket.io.on("reconnect", reconnect);
    return () => {
      socket.off("message:new", added);
      socket.off("message:edited", edited);
      socket.off("message:deleted", removed);
      socket.off("typing", typed);
      socket.io.off("reconnect", reconnect);
    };
  }, [channel.id, find, markRead, first]);

  // Keep the clock moving so "edit" disappears after 10 minutes.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const el = log.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    stick.current = true;
    getSocket().emit(
      "message:send",
      { channelId: channel.id, body },
      (r: { ok: boolean; error?: string }) => {
        if (!r.ok) {
          setText(body);
          toast(r.error ?? "Could not send.");
        }
      },
    );
  }
  function onType(value: string) {
    setText(value);
    if (Date.now() - lastTyped.current > 2000) {
      lastTyped.current = Date.now();
      getSocket().emit("typing", { channelId: channel.id });
    }
  }
  function save(id: string) {
    const body = draft.trim();
    if (!body) return;
    getSocket().emit("message:edit", { id, body }, (r: { ok: boolean; error?: string }) => {
      if (r.ok) setEditing(null);
      else toast(r.error ?? "Could not change it.");
    });
  }
  function remove(id: string) {
    getSocket().emit("message:delete", { id }, (r: { ok: boolean; error?: string }) => {
      if (!r.ok) toast(r.error ?? "Could not delete it.");
    });
  }
  async function older() {
    const before = messages[0]?.id;
    if (!before) return;
    try {
      const page = await api<History>(
        `${url}?before=${before}${find ? `&q=${encodeURIComponent(find)}` : ""}`,
      );
      stick.current = false;
      setMessages((list) => [...page.messages, ...list]);
      setHasMore(page.hasMore);
    } catch (error) {
      toast(messageOf(error));
    }
  }
  const typingNames = Object.values(typing);

  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label={channel.name}>
      <header className="flex items-center gap-2 border-b border-grey-85 px-3 py-2">
        <Button
          variant="ghost"
          aria-label="Back to chats"
          className="h-8 px-2 md:hidden"
          onClick={onBack}
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
        </Button>
        <Avatar name={channel.name} group={channel.type === "GROUP"} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{channel.name}</h2>
          {channel.type === "GROUP" && (
            <p className="truncate text-xs text-grey-50">
              {channel.members.map((m) => (m.id === me.userId ? "You" : m.name)).join(", ")}
            </p>
          )}
        </div>
        {finding ? (
          <div className="flex items-center gap-1">
            <Input
              autoFocus
              aria-label="Search this chat"
              placeholder="Search messages"
              className="h-8 w-40"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
            <Button
              variant="ghost"
              aria-label="Close search"
              className="h-8 px-2"
              onClick={() => {
                setFind("");
                setFinding(false);
              }}
            >
              <X size={16} strokeWidth={1.5} />
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            aria-label="Search this chat"
            className="h-8 px-2"
            onClick={() => setFinding(true)}
          >
            <Search size={16} strokeWidth={1.5} />
          </Button>
        )}
      </header>

      <div
        ref={log}
        className="min-h-0 flex-1 overflow-y-auto bg-grey-95 px-3 py-2"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        {first.isLoading && <LoadingState />}
        {first.error && (
          <ErrorState message={messageOf(first.error)} onRetry={() => void first.refetch()} />
        )}
        {hasMore && (
          <Button variant="ghost" className="mb-2 underline" onClick={() => void older()}>
            Earlier messages
          </Button>
        )}
        {first.data && messages.length === 0 && (
          <EmptyState message={find ? "No message matches." : "No messages yet. Say hello."} />
        )}
        {messages.map((m, i) => {
          const own = m.sender.id === me.userId;
          const canChange = own && !m.deleted && now - new Date(m.createdAt).getTime() < EDIT_MS;
          const prev = messages[i - 1];
          const newDay = !prev || day(prev.createdAt) !== day(m.createdAt);
          const showName =
            channel.type === "GROUP" && !own && (newDay || prev?.sender.id !== m.sender.id);
          return (
            <div key={m.id}>
              {newDay && (
                <p className="my-2 text-center text-xs text-grey-50">
                  <span className="border border-grey-85 bg-paper px-2 py-0.5 font-mono">
                    {day(m.createdAt)}
                  </span>
                </p>
              )}
              {m.id === firstUnread && (
                <div
                  ref={(el) => el?.scrollIntoView({ block: "center" })}
                  className="my-2 flex items-center gap-2 text-xs text-grey-50"
                >
                  <span className="h-px flex-1 bg-ink" /> New messages{" "}
                  <span className="h-px flex-1 bg-ink" />
                </div>
              )}
              <article
                className={cn(
                  "group mb-1 flex max-w-[78%] flex-col rounded-[2px] border px-2.5 py-1.5",
                  own ? "ml-auto border-ink bg-ink text-paper" : "border-grey-85 bg-paper text-ink",
                )}
              >
                {showName && <p className="text-xs font-semibold">{m.sender.name}</p>}
                {m.deleted ? (
                  <p className="italic opacity-70">This message was deleted</p>
                ) : editing === m.id ? (
                  <div className="flex flex-col gap-1">
                    <Textarea
                      aria-label="Change message"
                      rows={2}
                      className="text-ink"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button variant="secondary" className="h-7" onClick={() => save(m.id)}>
                        Save
                      </Button>
                      <Button variant="secondary" className="h-7" onClick={() => setEditing(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="break-words whitespace-pre-wrap">{m.body}</p>
                )}
                <p className="mt-0.5 flex items-center justify-end gap-2 text-[11px] opacity-70">
                  {canChange && editing !== m.id && (
                    <span className="hidden gap-2 group-hover:flex">
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setEditing(m.id);
                          setDraft(m.body);
                        }}
                      >
                        Edit
                      </button>
                      <button type="button" className="underline" onClick={() => remove(m.id)}>
                        Delete
                      </button>
                    </span>
                  )}
                  {m.editedAt && !m.deleted && <span>edited</span>}
                  <time
                    className="font-mono"
                    title={showDateTime(m.createdAt)}
                    dateTime={m.createdAt}
                  >
                    {time(m.createdAt)}
                  </time>
                </p>
              </article>
            </div>
          );
        })}
      </div>

      <form onSubmit={send} className="flex flex-col gap-1 border-t border-grey-85 p-3">
        <p className="h-4 text-xs text-grey-50" aria-live="polite">
          {typingNames.length > 0 &&
            `${typingNames.join(", ")} ${typingNames.length > 1 ? "are" : "is"} typing`}
        </p>
        <div className="flex items-end gap-2">
          <Textarea
            aria-label="Message"
            rows={1}
            placeholder="Type a message"
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button type="submit" disabled={!text.trim()}>
            Send
          </Button>
        </div>
      </form>
    </section>
  );
}
