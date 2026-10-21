import { useEffect, useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import type { AuthUser } from "./api/auth";
import { getCurrentUser } from "./api/auth";
import { clearAuthSession } from "./api/client";

function storedUser(): AuthUser | null {
  const value = localStorage.getItem("cbhi_user") ?? sessionStorage.getItem("cbhi_user");
  if (!value) return null;
  try { return JSON.parse(value) as AuthUser; } catch { return null; }
}

export function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(storedUser);

  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname);
    window.addEventListener("popstate", updatePath);
    return () => window.removeEventListener("popstate", updatePath);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("cbhi_access_token") ?? sessionStorage.getItem("cbhi_access_token");
    if (!currentUser && token) {
      getCurrentUser().then((user) => {
        setCurrentUser(user);
        const storage = localStorage.getItem("cbhi_access_token") ? localStorage : sessionStorage;
        storage.setItem("cbhi_user", JSON.stringify(user));
      }).catch(() => {
        localStorage.removeItem("cbhi_access_token"); sessionStorage.removeItem("cbhi_access_token");
      });
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const storage = localStorage.getItem("cbhi_access_token") ? localStorage : sessionStorage;
    const expiresAt = Number(storage.getItem("cbhi_token_expires_at"));
    if (!Number.isFinite(expiresAt) || expiresAt <= 0) return;
    const remaining = expiresAt - Date.now();
    const logout = () => { clearAuthSession(); setCurrentUser(null); window.history.replaceState({}, "", "/"); setPath("/"); };
    if (remaining <= 0) { logout(); return; }
    const timer = window.setTimeout(logout, remaining);
    return () => window.clearTimeout(timer);
  }, [currentUser]);

  function handleLogin(user: AuthUser) {
    setCurrentUser(user);
    window.history.pushState({}, "", "/dashboard");
    setPath("/dashboard");
  }

  if (path === "/dashboard" && currentUser) return <AdminUsersPage currentUser={currentUser} />;
  if (path === "/administrative-costs" && currentUser) return <AdminUsersPage currentUser={currentUser} initialSection="Administrative costs" />;
  const memberMatch = path.match(/^\/members\/([^/]+)$/);
  if (memberMatch && currentUser) return <AdminUsersPage currentUser={currentUser} initialSection="Members" initialMemberNumber={decodeURIComponent(memberMatch[1])} />;
  if ((path === "/groups" || path === "/dashboard/groups/new") && currentUser) return <AdminUsersPage currentUser={currentUser} initialSection="Groups" />;
  return <LoginPage onLogin={handleLogin} />;
}
