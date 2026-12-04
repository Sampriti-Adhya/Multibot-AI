import { io } from "socket.io-client";

// In development the Vite proxy forwards /socket.io to the backend, so no address is needed.
// For production, set VITE_SOCKET_URL to the backend address (without /api).
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

export function connectSocket(token) {
  return io(SOCKET_URL, {
    auth: { token }, // checked by the server when the connection starts
    transports: ["websocket", "polling"],
    reconnectionDelayMax: 5000,
  });
}
