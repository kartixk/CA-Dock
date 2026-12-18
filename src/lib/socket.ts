"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | undefined;

/** One connection for the whole app. Signs in with the same session cookie as the API. */
export function getSocket(): Socket {
  if (!socket) {
    // A relative API address means the site proxies to the backend; connect to the same site.
    const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
    const origin = base.startsWith("/") ? window.location.origin : new URL(base).origin;
    // Long polling first: the proxy does not forward WebSocket upgrades.
    socket = io(origin, { withCredentials: true, transports: ["polling", "websocket"] });
  }
  return socket;
}

export const closeSocket = () => {
  socket?.close();
  socket = undefined;
};
