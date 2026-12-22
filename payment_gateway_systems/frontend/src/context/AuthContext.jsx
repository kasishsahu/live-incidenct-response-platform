import { createContext, useContext, useMemo, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "null");
    } catch {
      sessionStorage.removeItem("user");
      return null;
    }
  });

  async function signIn(email, password) {
    const { data } = await api.post("/auth/login", { email, password });
    sessionStorage.setItem("access_token", data.access_token);
    sessionStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  async function register(email, password) {
    await api.post("/auth/register", { email, password });
    return signIn(email, password);
  }

  function signOut() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("user");
    setUser(null);
  }

  const value = useMemo(() => ({ user, signIn, register, signOut }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
