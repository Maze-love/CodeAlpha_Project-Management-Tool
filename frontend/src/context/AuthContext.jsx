import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";
import { createSocketClient } from "../sockets/socketClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load current user profile when a token exists
  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const res = await api.get("/auth/me");
        setUser(res.data.user);
      } catch {
        // Clear invalid or expired token
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [token]);

  // Open and clean up Socket.io connection when authenticated
  useEffect(() => {
    if (!token || !user) {
      socket?.disconnect();
      setSocket(null);
      return;
    }

    const client = createSocketClient(token);
    client.connect();
    setSocket(client);

    return () => {
      client.disconnect();
    };
  }, [token, user]);

  // Log in and store JWT token
  async function login(email, password) {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem("token", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  }

  // Register a new user account and store JWT token
  async function register(fullName, email, password) {
    const res = await api.post("/auth/register", { fullName, email, password });
    localStorage.setItem("token", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  }

  // Log out and clear local session state
  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, socket, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
