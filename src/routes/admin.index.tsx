import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { KeyRound, ShieldCheck, Snowflake } from "lucide-react";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Admin Sign In | Christmas Carnival" }] }),
  component: AdminLogin,
});

function AdminLogin() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("carnival_admin_token");
    const profile = localStorage.getItem("carnival_admin_profile");
    if (token && profile) window.location.replace("/admin/dashboard");
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const { data, error } = await (supabase as any).rpc("admin_login", {
      p_login_id: loginId.trim(), p_password: password,
    });
    setBusy(false);
    if (error || !data?.ok || !data?.token) {
      setMessage(data?.message || error?.message || "Unable to sign in.");
      return;
    }
    localStorage.setItem("carnival_admin_token", data.token);
    localStorage.setItem("carnival_admin_profile", JSON.stringify({
      name: data.name, role: data.role, game_name: data.game_name,
    }));
    window.location.replace("/admin/dashboard");
  }

  return <main className="admin-workshop">
    <div className="admin-snow admin-snow-one">❄ ✦ ❄</div><div className="admin-snow admin-snow-two">✧ ❄ ✧</div>
    <div className="admin-lights"><i/><i/><i/><i/><i/><i/><i/></div>
    <section className="admin-login-card">
      <p className="admin-kicker"><Snowflake size={13}/> NORTH POLE CONTROL ROOM</p>
      <h1>Merry Christmas</h1>
      <h2>Let the Fun Begin!</h2>
      <p className="admin-login-copy">Authorized carnival crew only. Sign in with the access details assigned to you.</p>
      <form onSubmit={signIn} className="admin-login-form">
        <label htmlFor="admin-login-id">ADMIN EMAIL / STALL CODE</label>
        <input id="admin-login-id" autoComplete="username" value={loginId} onChange={e=>setLoginId(e.target.value)} placeholder="admin@college.edu or GAME01" required/>
        <label htmlFor="admin-password">PASSWORD</label>
        <div className="admin-password-wrap"><KeyRound size={16}/><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/></div>
        {message && <p className="admin-error">{message}</p>}
        <button disabled={busy} type="submit">{busy ? "Checking access…" : <><ShieldCheck size={17}/> Enter Admin Portal</>}</button>
      </form>
      <p className="admin-login-foot">🔒 Private access · No public registration</p>
    </section>
  </main>;
}
