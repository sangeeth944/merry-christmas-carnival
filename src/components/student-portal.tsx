import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Award, ChevronRight, CircleHelp, Home, LogOut, Menu, QrCode, Menu,
  Snowflake, Sparkles, Ticket, Trophy, X, Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Student = {
  uid: string;
  name: string;
  email?: string;
  batch?: string;
  batch_year?: string;
  short_id?: string;
  avatar_url?: string | null;
  tickets: number;
  points: number;
};

export type LeaderboardStudent = { uid: string; name: string; points: number; batch_year?: string | null; avatar_url?: string | null };

export function useStudentPortalData() {
  const [student, setStudent] = useState<Student | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardStudent[]>([]);
  const [rank, setRank] = useState<number | null>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    let alive = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function load() {
      setLoading(true);
      setError("");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        window.location.replace("/auth");
        return;
      }

      const uid = sessionData.session.user.id;
      const db = supabase as any;
      const [studentResult, boardResult, rankResult, countResult] = await Promise.all([
        db.from("students").select("uid,name,email,batch,batch_year,short_id,avatar_url,tickets,points").eq("uid", uid).maybeSingle(),
        db.from("student_leaderboard").select("uid,name,points,batch_year,avatar_url").order("points", { ascending: false }).order("name", { ascending: true }).limit(10),
        db.rpc("get_student_rank", { p_student_uid: uid }),
        db.from("student_leaderboard").select("uid", { count: "exact", head: true }),
      ]);

      if (!alive) return;
      if (studentResult.error) setError(studentResult.error.message);
      else setStudent(studentResult.data as Student | null);
      if (boardResult.error) {
        setError((current) => current || boardResult.error.message);
      } else {
        setLeaderboard((boardResult.data ?? []) as LeaderboardStudent[]);
      }
      if (rankResult.error) setError((current) => current || rankResult.error.message);
      else setRank(rankResult.data as number);
      if (countResult.error) setError((current) => current || countResult.error.message);
      else setTotalStudents(countResult.count ?? 0);
      setLoading(false);

      channel = supabase
        .channel(`student-portal-${uid}`)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "students", filter: `uid=eq.${uid}`,
        }, (payload) => {
          if (payload.eventType === "DELETE") {
            setStudent(null);
          } else {
            setStudent(payload.new as Student);
          }
        })
        .on("postgres_changes", {
          event: "*", schema: "public", table: "student_leaderboard",
        }, () => {
          void refresh();
        })
        .subscribe();
    }

    void load();
    return () => {
      alive = false;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refreshKey]);

  return { student, leaderboard, rank, totalStudents, loading, error, refresh };
}

function WinterBackdrop() {
  const flakes = useMemo(() => Array.from({ length: 42 }, (_, index) => ({
    left: `${(index * 37) % 100}%`,
    delay: `-${(index * 13) % 23}s`,
    duration: `${9 + ((index * 7) % 12)}s`,
    size: `${2 + (index % 4)}px`,
  })), []);

  return (
    <div className="portal-winter" aria-hidden="true">
      <div className="portal-aurora" />
      <div className="portal-moon" />
      <div className="portal-stars" />
      <div className="portal-shooting portal-shooting-one" />
      <div className="portal-shooting portal-shooting-two" />
      <div className="portal-fairy-wire" />
      <div className="portal-fairy-lights">
        {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${i * 4.35}%`, animationDelay: `-${(i % 6) * .37}s` }} />)}
      </div>
      {flakes.map((flake, index) => (
        <i className="portal-snowflake" key={index} style={{
          "--flake-left": flake.left, "--flake-delay": flake.delay,
          "--flake-duration": flake.duration, "--flake-size": flake.size,
        } as CSSProperties} />
      ))}
      <div className="portal-horizon" />
      <div className="portal-village">
        {Array.from({ length: 8 }, (_, i) => <i key={i} />)}
      </div>
      <div className="portal-pines portal-pines-left">🎄</div>
      <div className="portal-pines portal-pines-right">🎄</div>
    </div>
  );
}

const navItems = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/my-qr", label: "My QR", icon: QrCode },
] as const;

export function PortalFrame({ children, student, active = "home" }: {
  children: ReactNode; student: Student | null; active?: "home" | "leaderboard" | "qr" | "settings";
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const name = student?.name?.trim() || "Carnival Student";

  async function signOut() {
    await supabase.auth.signOut();
    window.location.replace("/auth");
  }

  return (
    <div className="portal-shell">
      <WinterBackdrop />
      <header className="portal-header">
        <a className="portal-brand" href="/home"><span className="portal-brand-mark">✦</span><span>NORTH POLE <b>CARNIVAL</b></span></a>
        <div className="portal-header-right">
          <span className="portal-live"><i /> LIVE CARNIVAL</span>
          <button className="portal-menu-button" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="portal-avatar">{name.slice(0, 1).toUpperCase()}</div>
        </div>
      </header>

      <main className="portal-content">{children}</main>

      <nav className="portal-bottom-nav" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className={location.pathname === to ? "portal-nav-item is-active" : "portal-nav-item"}>
            <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
          </Link>
        ))}
        <Link to="/settings" className={active === "settings" ? "portal-nav-item is-active" : "portal-nav-item"}>
          <Settings size={19} strokeWidth={1.8} /><span>Settings</span>
        </Link>
      </nav>

      {drawerOpen && (
        <div className="portal-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="portal-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="portal-drawer-head"><span>YOUR CARNIVAL</span><button onClick={() => setDrawerOpen(false)} aria-label="Close menu"><X /></button></div>
            <div className="portal-drawer-profile"><div className="portal-avatar portal-avatar-large">{name.slice(0, 1).toUpperCase()}</div><div><b>{name}</b><small>{student?.batch || "Student"}</small></div></div>
            <a href="/home"><Home size={18} /> Home <ChevronRight size={16} /></a>
            <a href="/my-qr"><QrCode size={18} /> My QR <ChevronRight size={16} /></a>
            <a href="/leaderboard"><Trophy size={18} /> Leaderboard <ChevronRight size={16} /></a>
            <a href="/settings"><Settings size={18} /> Settings <ChevronRight size={16} /></a>
            <button className="portal-drawer-logout" onClick={() => void signOut()}><LogOut size={17} /> Sign out</button>
          </aside>
        </div>
      )}
    </div>
  );
}

export function RankPill({ rank }: { rank: number | null }) {
  return <div className="portal-rank-pill"><Trophy size={17} /><span>YOUR OVERALL RANK</span><b>{rank ? `#${rank}` : "—"}</b><small>among all students</small></div>;
}

export function StudentGreeting({ name }: { name: string }) {
  return (
    <div className="portal-greeting">
      <div className="portal-eyebrow"><Sparkles size={13} /> THE MOST WONDERFUL TIME OF THE YEAR</div>
      <h1>Merry Christmas<span>🎄</span></h1>
      <p>Welcome to the North Pole, <strong>{name || "friend"}</strong> <span>❄️</span></p>
    </div>
  );
}

export function HomeDashboard({ student, leaderboard, rank, loading, error }: {
  student: Student | null; leaderboard: LeaderboardStudent[]; rank: number | null; loading: boolean; error: string;
}) {
  const topThree = leaderboard.slice(0, 3);
  return (
    <>
      <StudentGreeting name={student?.name || ""} />
      {error && <div className="portal-error">{error}</div>}
      <section className="portal-stat-grid">
        <article className="portal-glass-card portal-ticket-card">
          <div className="portal-card-icon"><Ticket size={21} /></div>
          <span className="portal-card-label">YOUR TICKETS</span>
          <div className="portal-stat-value">{loading ? "—" : student?.tickets ?? 0}<small>Tickets Left</small></div>
          <p>Ready for carnival adventures?</p>
          <a className="portal-gold-button" href="/my-qr">Buy Ticket <ChevronRight size={17} /></a>
        </article>
        <article className="portal-glass-card portal-score-card">
          <div className="portal-card-icon"><Zap size={21} /></div>
          <span className="portal-card-label">YOUR CARNIVAL SCORE</span>
          <div className="portal-score-number" key={student?.points ?? 0}>{loading ? "—" : student?.points ?? 0}<small>POINTS</small></div>
          <div className="portal-score-track"><i style={{ width: `${Math.min(100, (student?.points ?? 0) % 101)}%` }} /></div>
          <p>Your points update live as you play.</p>
          <RankPill rank={rank} />
        </article>
      </section>

      <section className="portal-lower-grid">
        <article className="portal-glass-card portal-qr-teaser">
          <div className="portal-section-heading"><div><span className="portal-card-label">YOUR ENTRY PASS</span><h2>My Carnival QR</h2></div><QrCode size={25} /></div>
          <p>One unique code. Your carnival identity. Show it at the event desk.</p>
          <a href="/my-qr" className="portal-outline-button">View My QR <ChevronRight size={16} /></a>
        </article>
        <article className="portal-glass-card portal-mini-leaderboard">
          <div className="portal-section-heading"><div><span className="portal-card-label">THE NORTH POLE HONOURS</span><h2>Top 3 right now</h2></div><Trophy size={25} /></div>
          {topThree.length ? topThree.map((entry, index) => (
            <div className="portal-mini-row" key={entry.uid}><span className={index === 0 ? "portal-medal gold" : "portal-medal"}>{index + 1}</span><b>{entry.name}</b><strong>{entry.points} pts</strong></div>
          )) : <p className="portal-muted">{loading ? "Loading live scores…" : "Scores will appear here once students start playing."}</p>}
          <a className="portal-text-link" href="/leaderboard">View full leaderboard <ChevronRight size={15} /></a>
        </article>
      </section>
      <div className="portal-footnote"><Snowflake size={13} /> A little magic, a little friendly competition. <Snowflake size={13} /></div>
    </>
  );
}

export function QRPass({ student }: { student: Student | null }) {
  const [qrReady, setQrReady] = useState(false);
  const [qrError, setQrError] = useState("");
  useEffect(() => {
    if (!student?.uid) return;
    let cancelled = false;
    const render = () => {
      const target = document.getElementById("student-qr-code");
      const qr = (window as any).QRCode;
      if (!target || !qr) return false;
      target.innerHTML = "";
      new qr(target, { text: student.short_id || student.uid, width: 220, height: 220, colorDark: "#102b27", colorLight: "#fffdf5", correctLevel: qr.CorrectLevel.H });
      if (!cancelled) setQrReady(true);
      return true;
    };
    if (render()) return;
    const existing = document.querySelector<HTMLScriptElement>('script[data-student-qr="true"]');
    if (existing) {
      existing.addEventListener("load", render, { once: true });
      existing.addEventListener("error", () => setQrError("QR library could not load. Please check your connection."), { once: true });
      return () => { cancelled = true; };
    }
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    script.async = true;
    script.dataset.studentQr = "true";
    script.onload = () => { if (!cancelled && !render()) setQrError("Could not create your QR code."); };
    script.onerror = () => setQrError("QR library could not load. Please check your connection.");
    document.head.appendChild(script);
    return () => { cancelled = true; };
  }, [student?.uid]);

  return (
    <section className="portal-qr-page">
      <div className="portal-greeting portal-greeting-compact"><div className="portal-eyebrow"><Sparkles size={13} /> YOUR PERSONAL CARNIVAL PASS</div><h1>My QR Code <span>🎟️</span></h1><p>One scan brings you into the magic.</p></div>
      <article className="portal-glass-card portal-qr-pass">
        <div className="portal-pass-top"><span>✦ NORTH POLE CARNIVAL ✦</span><span>STUDENT ENTRY PASS</span></div>
        <div className="portal-qr-white"><div id="student-qr-code" aria-label="Your unique student QR code" /></div>
        {!qrReady && !qrError && <p className="portal-muted">Creating your personal QR…</p>}
        {qrError && <p className="portal-error">{qrError}</p>}
        <h2>{student?.name || "Carnival Student"}</h2>
        <p className="portal-pass-batch">{student?.batch || "STUDENT"} · VERIFIED STUDENT</p>
        <div className="portal-pass-divider" />
        <div className="portal-pass-id"><span>STUDENT ID</span><b>{student?.short_id || student?.uid || "—"}</b></div>
        <p className="portal-pass-note">Keep this code ready. Let the Christmas fun begin!</p>
      </article>
      <p className="portal-muted portal-qr-caption"><CircleHelp size={14} /> This QR code contains your unique student ID only.</p>
    </section>
  );
}

export function LiveLeaderboard({ leaderboard, student, rank, totalStudents, loading }: {
  leaderboard: LeaderboardStudent[]; student: Student | null; rank: number | null; totalStudents: number; loading: boolean;
}) {
  return (
    <>
      <div className="portal-greeting"><div className="portal-eyebrow"><Sparkles size={13} /> LIVE FROM THE NORTH POLE</div><h1>Leaderboard<span>🏆</span></h1><p>Every point counts. Every game changes the story.</p></div>
      <div className="portal-leaderboard-summary portal-glass-card"><div><span className="portal-card-label">YOUR OVERALL POSITION</span><strong>{rank ? `#${rank}` : "—"}</strong><small>out of {totalStudents} students</small></div><div className="portal-your-score"><span>YOUR SCORE</span><b>{student?.points ?? 0} <small>pts</small></b></div></div>
      <section className="portal-glass-card portal-leaderboard-card">
        <div className="portal-section-heading"><div><span className="portal-card-label">THE FESTIVE 10</span><h2>Top 10 Students</h2></div><span className="portal-live"><i /> LIVE</span></div>
        {loading && <p className="portal-muted">Loading live leaderboard…</p>}
        {!loading && leaderboard.length === 0 && <p className="portal-muted">No scores yet. Be the first to earn points!</p>}
        {leaderboard.slice(0, 10).map((entry, index) => {
          const isMe = entry.uid === student?.uid;
          return <div className={isMe ? "portal-leader-row is-me" : "portal-leader-row"} key={entry.uid}>
            <span className={`portal-rank-number rank-${index + 1}`}>{index + 1}</span>
            <div className="portal-leader-avatar">{entry.name.slice(0, 1).toUpperCase()}</div>
            <div className="portal-leader-name"><b>{entry.name}{isMe && <em>YOU</em>}</b><small>{index === 0 ? "Christmas Champion" : index === 1 ? "Santa's Silver Star" : index === 2 ? "Winter All-Star" : "Carnival contestant"}</small></div>
            <strong className="portal-leader-points">{entry.points}<small>PTS</small></strong>
          </div>;
        })}
        {rank && rank > 10 && <div className="portal-your-rank-row"><span className="portal-rank-number">{rank}</span><div className="portal-leader-avatar">{(student?.name || "?").slice(0, 1).toUpperCase()}</div><div className="portal-leader-name"><b>{student?.name || "You"} <em>YOUR RANK</em></b><small>Keep playing — climb the board!</small></div><strong className="portal-leader-points">{student?.points ?? 0}<small>PTS</small></strong></div>}
      </section>
      <p className="portal-footnote"><Award size={14} /> Rankings refresh automatically when scores change.</p>
    </>
  );
}
