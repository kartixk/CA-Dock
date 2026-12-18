"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, BACKGROUND } from "./api";
import { getSocket } from "./socket";

/** One row of the chat list: a person (DIRECT) or a group the user belongs to. */
export type Chat = {
  id: string;
  type: "DIRECT" | "GROUP";
  name: string;
  userId: string | null;
  members: { id: string; name: string }[];
  unread: number;
  last: {
    body: string;
    deleted: boolean;
    at: string;
    mine: boolean;
    senderName: string;
  } | null;
};
export type Chats = { chats: Chat[] };
export type ChatMessage = {
  id: string;
  channelId: string;
  body: string;
  deleted: boolean;
  createdAt: string;
  editedAt: string | null;
  sender: { id: string; name: string };
};

export const CHANNELS_KEY = ["chat", "channels"];

/** The chat list with last message and unread counts; kept fresh by socket events and a slow poll. */
export function useChannels() {
  const queries = useQueryClient();
  const query = useQuery({
    queryKey: CHANNELS_KEY,
    queryFn: () => api<Chats>("/chat/channels", "GET", undefined, BACKGROUND),
    refetchInterval: 60_000,
  });
  useEffect(() => {
    const socket = getSocket();
    const refresh = () => void queries.invalidateQueries({ queryKey: CHANNELS_KEY });
    socket.on("message:new", refresh);
    socket.on("message:deleted", refresh);
    socket.on("channel:new", refresh);
    return () => {
      socket.off("message:new", refresh);
      socket.off("message:deleted", refresh);
      socket.off("channel:new", refresh);
    };
  }, [queries]);
  return query;
}

export const totalUnread = (c?: Chats) => c?.chats.reduce((n, ch) => n + ch.unread, 0) ?? 0;
