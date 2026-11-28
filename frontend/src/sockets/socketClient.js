import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

// Create a Socket.io client passing the user's JWT during handshake
export function createSocketClient(token) {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: false, // Connect manually once user is authenticated
  });
}
