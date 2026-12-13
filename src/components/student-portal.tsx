import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Award, Camera, ChevronRight, CircleHelp, Home, LogOut, Menu, QrCode,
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
  children: ReactNode; student: Student | null; active?: "home" | "leaderboard" | "qr";
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [batchYear, setBatchYear] = useState(student?.batch_year || student?.batch || "");
  const [profileNotice, setProfileNotice] = useState("");
  const location = useLocation();
  const name = student?.name?.trim() || "Carnival Student";
  const avatar = student?.avatar_url || "";

  async function signOut() {
    try {
      await supabase.auth.signOut();
    } finally {
      window.location.replace("/auth");
    }
  }

  return (
    <div className="portal-shell">
      <WinterBackdrop />
      <header className="portal-header">
        <a className="portal-brand" href="/home" aria-label="Merry Christmas Carnival">🎄 <span>CHRISTMAS CARNIVAL</span></a>
        <div className="portal-header-right">
          <span className="portal-live"><i /> LIVE CARNIVAL</span>
          <button className="portal-menu-button" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <button className="portal-avatar portal-avatar-button" onClick={() => { setBatchYear(student?.batch_year || student?.batch || ""); setProfileNotice(""); setProfileOpen(true); }} aria-label="Edit profile">{avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}</button>
        </div>
      </header>

      <main className="portal-content">{children}</main>

      <nav className="portal-bottom-nav" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className={location.pathname === to ? "portal-nav-item is-active" : "portal-nav-item"}>
            <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
          </Link>
        ))}
      </nav>

      {profileOpen && (
        <div className="portal-drawer-backdrop" onClick={() => setProfileOpen(false)}>
          <section className="portal-profile-modal" onClick={(event) => event.stopPropagation()}>
            <div className="portal-section-heading"><div><span className="portal-card-label">YOUR PROFILE</span><h2>Update your details</h2></div><button onClick={() => setProfileOpen(false)} aria-label="Close"><X /></button></div>
            <label className="portal-profile-upload"><Camera size={17}/> Upload profile picture<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (event) => {
              const file = event.target.files?.[0]; if (!file || !student) return;
              if (file.size > 3 * 1024 * 1024) { setProfileNotice("Choose an image under 3 MB."); return; }
              const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
              const path = student.uid + "/" + crypto.randomUUID() + "." + ext;
              const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
              if (uploadError) { setProfileNotice(uploadError.message); return; }
              const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
              const { error: saveError } = await (supabase as any).from("students").update({ avatar_url: url }).eq("uid", student.uid);
              setProfileNotice(saveError ? saveError.message : "Profile picture updated.");
            }}/></label>
            <label className="portal-card-label" htmlFor="profile-batch-year">BATCH YEAR</label>
            <input id="profile-batch-year" className="portal-profile-input" value={batchYear} maxLength={4} placeholder="2026" onChange={(event) => setBatchYear(event.target.value)}/>
            <button className="portal-gold-button" onClick={async () => { if (!student) return; const { error: saveError } = await (supabase as any).from("students").update({ batch_year: batchYear, batch: batchYear }).eq("uid", student.uid); setProfileNotice(saveError ? saveError.message : "Batch year saved."); }}>Save batch year</button>
            {profileNotice && <p className="portal-muted">{profileNotice}</p>}
          </section>
        </div>
      )}
      {drawerOpen && (
        <div className="portal-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="portal-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="portal-drawer-head"><span>YOUR CARNIVAL</span><button onClick={() => setDrawerOpen(false)} aria-label="Close menu"><X /></button></div>
            <div className="portal-drawer-profile"><div className="portal-avatar portal-avatar-large">{avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}</div><div><b>{name}</b><small>{student?.batch || "Student"}</small></div></div>
            <a href="/home"><Home size={18} /> Home <ChevronRight size={16} /></a>
            <a href="/my-qr"><QrCode size={18} /> My QR <ChevronRight size={16} /></a>
            <a href="/leaderboard"><Trophy size={18} /> Leaderboard <ChevronRight size={16} /></a>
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
  const games = [{name:'Bucket Ball Toss',icon:'🪣',points:'Max 100 pts'},{name:'Bottle Flip Challenge',icon:'🍾',points:'Max 120 pts'},{name:'Ring the Reindeer',icon:'🦌',points:'Max 150 pts'},{name:'Snowball Dart',icon:'🎯',points:'Max 100 pts'}];
  return <><div className='portal-dashboard-head'><div className='portal-greeting portal-greeting-left'><div className='portal-eyebrow'><Sparkles size={13}/> STUDENT PORTAL</div><h1>Merry Christmas,<br/>{student?.name || 'Friend'}! 🎅</h1></div><div className='portal-score-chip'><small>CURRENT SCORE</small><b>{student?.points ?? 0} pts</b></div></div>
  {error && <div className='portal-error'>{error}</div>}
  <section className='portal-wallet-card'><div className='portal-wallet-top'><span>♧ GAME TICKET WALLET</span><b>₹1/ticket</b></div><h2>{loading ? '—' : student?.tickets ?? 0} Game Tickets Left</h2><div className='portal-wallet-actions'><Link className='portal-gold-button' to='/my-qr' hash='ticket-pricing'><Ticket size={15}/> Buy Ticket</Link><Link className='portal-wallet-qr' to='/my-qr' hash='carnival-personal-qr'><QrCode size={15}/> My Player QR</Link></div><small>Max 10 tickets per purchase</small></section>
  <section className='portal-dashboard-board'><div className='portal-section-heading'><div><span className='portal-card-label'>LIVE CARNIVAL SCORES</span><h2>Scoreboard &amp; Leaderboard</h2></div><Trophy size={24}/></div><div className='portal-board-score'><span>YOUR SCORE / COINS</span><b>{student?.points ?? 0} <small>PTS</small></b><RankPill rank={rank}/></div><div className='portal-live-list'>{leaderboard.slice(0,6).map((entry,index)=><div className='portal-live-entry' key={entry.uid}><span className='portal-medal'>{index+1}</span>{entry.avatar_url ? <img className='portal-live-avatar' src={entry.avatar_url} alt=''/> : <span className='portal-live-avatar'>{entry.name.slice(0,1).toUpperCase()}</span>}<b>{entry.name} <small>({entry.batch_year || '—'})</small></b><strong>{entry.points} pts</strong></div>)}</div><a className='portal-text-link' href='/leaderboard'>View full leaderboard <ChevronRight size={15}/></a></section>
  <section className='portal-games-section'><div className='portal-section-heading'><div><span className='portal-card-label'>OUTDOOR STALLS</span><h2>Games</h2></div></div><div className='portal-games-grid'>{games.map((game,index)=><article className='portal-game-card' key={game.name} style={{animationDelay:(index*90)+'ms'}}><div className='portal-game-art'>{game.icon}</div><b>{game.name}</b><div><span>1 Ticket</span><small>{game.points}</small></div></article>)}</div></section>
  <div className='portal-footnote'><Snowflake size={13}/> A little magic, a little friendly competition. <Snowflake size={13}/></div></>;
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
      new qr(target, { text: student.uid, width: 220, height: 220, colorDark: "#102b27", colorLight: "#fffdf5", correctLevel: qr.CorrectLevel.H });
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
        <p className="portal-pass-batch">{student?.batch_year || student?.batch || "STUDENT"} · VERIFIED STUDENT</p>
        <div className="portal-pass-divider" />
        <div className="portal-pass-id"><span>STUDENT ID</span><b>{student?.short_id || "Preparing ID…"}</b></div>
        <p className="portal-pass-note">Keep this code ready. Let the Christmas fun begin!</p>
      </article>
      <div className="portal-qr-stats"><b>{student?.tickets ?? 0}<small>TICKETS LEFT</small></b><b>{student?.points ?? 0}<small>CURRENT POINTS</small></b></div>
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
            {entry.avatar_url ? <img className="portal-leader-avatar" src={entry.avatar_url} alt=""/> : <div className="portal-leader-avatar">{entry.name.slice(0, 1).toUpperCase()}</div>}
            <div className="portal-leader-name"><b>{entry.name} ({entry.batch_year || "—"}){isMe && <em>YOU</em>}</b><small>{index === 0 ? "Christmas Champion" : index === 1 ? "Santa's Silver Star" : index === 2 ? "Winter All-Star" : "Carnival contestant"}</small></div>
            <strong className="portal-leader-points">{entry.points}<small>PTS</small></strong>
          </div>;
        })}
        {rank && rank > 10 && <div className="portal-your-rank-row"><span className="portal-rank-number">{rank}</span><div className="portal-leader-avatar">{(student?.name || "?").slice(0, 1).toUpperCase()}</div><div className="portal-leader-name"><b>{student?.name || "You"} <em>YOUR RANK</em></b><small>Keep playing — climb the board!</small></div><strong className="portal-leader-points">{student?.points ?? 0}<small>PTS</small></strong></div>}
      </section>
      <p className="portal-footnote"><Award size={14} /> Rankings refresh automatically when scores change.</p>
    </>
  );
}


export function CarnivalQRDashboard({ student }: { student: Student | null }) {
  const [selectedPack, setSelectedPack] = useState<{ tickets: number; price: number; label: string } | null>(null);
  const packs = [
    { tickets: 1, price: 1, label: "ONLY" },
    { tickets: 20, price: 15, label: "SPECIAL!" },
    { tickets: 40, price: 20, label: "BEST VALUE!" },
  ];
  function choosePack(pack: typeof packs[number]) {
    setSelectedPack({ tickets: pack.tickets, price: pack.price, label: pack.label });
    window.setTimeout(() => document.getElementById("carnival-personal-qr")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  }
  return <>
    <section className="carnival-reference-hero">
      <div className="carnival-reference-brand" aria-label="Christmas tree decoration">
        <svg className="carnival-hero-tree" viewBox="0 0 220 300" role="img" aria-label="Decorated Christmas tree" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="treeGreen" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2d9a61"/><stop offset=".55" stopColor="#12613e"/><stop offset="1" stopColor="#073b2b"/></linearGradient>
            <linearGradient id="treeGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0a6"/><stop offset="1" stopColor="#c88b2e"/></linearGradient>
            <filter id="treeGlow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <path d="M110 8 119 29 141 25 133 46 153 57 133 68 173 111 145 111 190 161 158 161 204 211 16 211 62 161 30 161 75 111 47 111 87 68 67 57 87 46 79 25 101 29Z" fill="url(#treeGreen)" stroke="#8bce8b" strokeWidth="2.5" strokeLinejoin="round"/>
          <path d="M110 18 111 204" stroke="#a5d69a" strokeOpacity=".2" strokeWidth="3"/>
          <path d="M84 84 Q110 105 139 88 T164 129 Q130 148 75 137 T51 174 Q111 197 168 177" fill="none" stroke="#e8c46c" strokeWidth="3.5" strokeLinecap="round"/>
          <path d="M110 8 116 22 131 23 120 33 124 48 110 39 96 48 100 33 89 23 104 22Z" fill="url(#treeGold)" stroke="#fff0b2" strokeWidth="1.5" filter="url(#treeGlow)"/>
          <g stroke="#f7dfa0" strokeWidth="1.5"><path d="M78 94v8M148 110v8M67 151v8M157 161v8M108 124v8M119 177v8"/></g>
          <g fill="url(#treeGold)" stroke="#fff0b2" strokeWidth="1.5" filter="url(#treeGlow)"><circle cx="78" cy="105" r="6"/><circle cx="148" cy="121" r="6"/><circle cx="67" cy="162" r="6"/><circle cx="157" cy="172" r="6"/><circle cx="108" cy="135" r="6"/><circle cx="119" cy="188" r="6"/></g>
          <g fill="#d94d4d" stroke="#ffb0a3" strokeWidth="1.5"><circle cx="111" cy="76" r="5"/><circle cx="91" cy="151" r="6"/><circle cx="137" cy="145" r="5"/><circle cx="95" cy="190" r="5"/></g>
          <path d="M94 211h32v37H94z" rx="4" fill="#8b542e" stroke="#d6a36b" strokeWidth="2"/>
          <path d="M78 248h64" stroke="#e8c779" strokeWidth="3" strokeLinecap="round"/>
          <ellipse cx="110" cy="264" rx="66" ry="8" fill="#f4d98b" opacity=".12"/>
        </svg>
      </div>
      <div className="carnival-student-welcome">
        <h1>WELCOME, {student?.name || "STUDENT"} <span>🎅</span></h1>
        <p>Current Score: <strong>{student?.points ?? 0} pts</strong></p>
      </div>
    </section>
    <section className="carnival-gift-section" aria-labelledby="carnival-gifts-title">
      <div className="carnival-gift-heading"><span>✦</span><h2 id="carnival-gifts-title">CARNIVAL REWARDS - WIN GIFT BOXES!</h2><span>✦</span></div>
      <div className="carnival-gift-shelf">
        <div className="carnival-shelf-row"><span>🔮</span><span>❄️</span><span>🍫</span><span>🎄</span><span>🎁</span></div>
        <div className="carnival-shelf-row"><span>🍬</span><span>🎁</span><span>🍫</span><span>🔮</span><span>🧸</span></div>
        <div className="carnival-shelf-row"><span>🎀</span><span>🎄</span><span>🍭</span><span>🎁</span><span>🍫</span></div>
      </div>
      <div className="carnival-gift-presents" aria-hidden="true"><span>🎁</span><span>🎁</span><span>🛍️</span><span>🎁</span><span>🎄</span></div>
      <p className="carnival-gift-caption">PLAY GAMES · COLLECT POINTS · WIN PRIZES</p>
    </section>
    <section id="carnival-personal-qr" className="carnival-qr-section">
      <div className="carnival-gift-heading"><span>✦</span><h2>YOUR CARNIVAL ENTRY PASS</h2><span>✦</span></div>
      <QRPass student={student} />
      <p className="carnival-qr-instruction">YOUR UNIQUE CARNIVAL QR - SHOW AT STALLS TO PLAY!</p>
      {selectedPack && <p className="carnival-selected-pack">Selected pack: {selectedPack.tickets} {selectedPack.tickets === 1 ? "ticket" : "tickets"} · ₹{selectedPack.price} · {selectedPack.label}</p>}
    </section>
    <section id="ticket-pricing" className="carnival-ticket-section" aria-labelledby="carnival-ticket-title">
      <p className="portal-card-label">YOUR CURRENT BALANCE: {student?.tickets ?? 0} TICKETS</p>
      <h2 id="carnival-ticket-title">BUY CARNIVAL TICKETS - SPECIAL PACKS!</h2>
      <div className="carnival-ticket-packs">
        {packs.map((pack) => <article className="carnival-ticket-pack" key={pack.tickets}>
          <div className="carnival-ticket-pack-main"><span className="carnival-ticket-icon">🎟️</span><span className="carnival-ticket-count"><strong>{pack.tickets}</strong><small>{pack.tickets === 1 ? "TICKET" : "TICKETS"}</small></span></div>
          <div className="carnival-ticket-price"><strong>₹{pack.price}</strong><span>{pack.label}</span></div>
          <button type="button" className="carnival-ticket-buy" onClick={() => choosePack(pack)}>BUY NOW <ChevronRight size={16}/></button>
        </article>)}
      </div>
      <p className="carnival-no-payment-note">Choose a pack to view your personal QR pass. No online payment is collected and your ticket balance is not changed by this selection.</p>
    </section>
  </>;
}
