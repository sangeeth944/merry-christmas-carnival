import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Camera, Search, LogOut, ShieldCheck, Ticket, Star, UserRound, ScanLine, Plus, Minus, Snowflake } from "lucide-react";

declare global { interface Window { Html5Qrcode?: any } }
type Student = { uid:string; short_id?:string; name:string; email:string; batch:string; tickets:number; points:number };
type Admin = { name:string; role:"super_admin"|"game_admin"; game_name?:string };

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({ meta: [{ title: "Admin Dashboard | Christmas Carnival" }] }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const [token,setToken] = useState("");
  const [admin,setAdmin] = useState<Admin|null>(null);
  const [identifier,setIdentifier] = useState("");
  const [student,setStudent] = useState<Student|null>(null);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [scannerOpen,setScannerOpen] = useState(false);
  const [ticketDelta,setTicketDelta] = useState("1");
  const [pointValue,setPointValue] = useState("10");
  const [pointMode,setPointMode] = useState<"add"|"set">("add");
  const [scannerMessage,setScannerMessage] = useState("");
  const scannerRef = useRef<any>(null);

  useEffect(() => {
    const t=sessionStorage.getItem("carnival_admin_token");
    const p=sessionStorage.getItem("carnival_admin_profile");
    if(!t || !p){ window.location.replace("/admin"); return; }
    try { setToken(t); setAdmin(JSON.parse(p)); } catch { window.location.replace("/admin"); }
    return () => { void scannerRef.current?.stop().catch(()=>{}); };
  }, []);

  async function logout() {
    if(token) await (supabase as any).rpc("admin_logout",{p_token:token});
    sessionStorage.removeItem("carnival_admin_token");
    sessionStorage.removeItem("carnival_admin_profile");
    window.location.assign("/admin");
  }

  async function lookup(value:string) {
    const key=value.trim();
    if(!key || !token) return;
    setBusy(true); setNotice("");
    const {data,error}=await (supabase as any).rpc("admin_lookup_student",{p_token:token,p_identifier:key});
    setBusy(false);
    if(error){setStudent(null);setNotice(error.message);return;}
    setStudent(data as Student);setIdentifier(key);setNotice("Student found. Verify the details before making changes.");
  }

  async function startScanner() {
    setScannerMessage("Opening camera…"); setScannerOpen(true);
    try {
      if(!window.Html5Qrcode){
        await new Promise<void>((resolve,reject)=>{
          const script=document.createElement("script");
          script.src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
          script.onload=()=>resolve(); script.onerror=()=>reject(new Error("Could not load QR scanner library."));
          document.head.appendChild(script);
        });
      }
      const scanner=new window.Html5Qrcode("admin-qr-reader");
      scannerRef.current=scanner;
      await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:230,height:230}},async (decoded:string)=>{
        await scanner.stop(); scannerRef.current=null; setScannerOpen(false); setScannerMessage("");
        await lookup(decoded);
      },()=>{});
      setScannerMessage("Point the camera at the student's QR code.");
    } catch(e:any) { setScannerMessage(e?.message || "Camera could not start. Use manual lookup."); }
  }

  async function stopScanner() {
    try { if(scannerRef.current){await scannerRef.current.stop();scannerRef.current=null;} } catch {}
    setScannerOpen(false);setScannerMessage("");
  }

  async function saveChanges() {
    if(!student || !admin) return;
    let ticket=0, pointsSet:number|null=null, pointsDelta:number|null=null;
    if(admin.role==="super_admin"){
      ticket=Number(ticketDelta);
      if(!Number.isInteger(ticket)){setNotice("Ticket change must be a whole number.");return;}
      const n=Number(pointValue);
      if(pointValue.trim()!=="" && (!Number.isInteger(n)||n<0)){setNotice("Enter a valid non-negative points value.");return;}
      if(pointValue.trim()!==""){ if(pointMode==="set") pointsSet=n; else pointsDelta=n; }
    } else {
      const n=Number(pointValue);
      if(!Number.isInteger(n)||n<1||n>100){setNotice("Game admins can award 1 to 100 points per action.");return;}
      pointsDelta=n;
    }
    setBusy(true);setNotice("");
    const {data,error}=await (supabase as any).rpc("admin_apply_student_changes",{
      p_token:token,p_uid:student.uid,p_ticket_delta:ticket,p_points_set:pointsSet,p_points_delta:pointsDelta,
    });
    setBusy(false);
    if(error){setNotice(error.message);return;}
    setStudent(data as Student);setNotice("Saved. The student's dashboard will update through Supabase Realtime.");
  }

  if(!admin) return <main className="admin-workshop"><div className="admin-login-card">Verifying admin session…</div></main>;

  return <main className="admin-workshop admin-dashboard">
    <header className="admin-topbar"><div><span>🎄 NORTH POLE WORKSHOP</span><h1>Merry Christmas, {admin.name}!</h1><p>{admin.role==="super_admin"?"Super Admin Control":"Game Stall · "+(admin.game_name||"Volunteer")}</p></div><button className="admin-logout" onClick={logout}><LogOut size={16}/> Sign out</button></header>
    <section className="admin-welcome"><div><p className="admin-kicker"><Snowflake size={13}/> CARNIVAL OPERATIONS</p><h2>Find a student</h2><p>Scan their player QR or enter their registered ID.</p></div><div className="admin-role-chip"><ShieldCheck size={17}/>{admin.role==="super_admin"?"FULL ACCESS":"POINTS ONLY"}</div></section>
    <section className="admin-tools-grid">
      <article className="admin-tool-card"><div className="admin-tool-icon"><Camera/></div><h3>Scan Student QR Code</h3><p>Use your phone's rear camera to scan the student's QR pass.</p>
        <button className="admin-primary-button" onClick={scannerOpen?stopScanner:startScanner}><ScanLine size={17}/>{scannerOpen?"Stop Scanner":"Open Camera Scanner"}</button>
        {scannerOpen&&<div className="admin-scanner-wrap"><div id="admin-qr-reader"/><p>{scannerMessage}</p></div>}
        {!scannerOpen&&scannerMessage&&<p className="admin-error">{scannerMessage}</p>}
      </article>
      <article className="admin-tool-card"><div className="admin-tool-icon"><Search/></div><h3>Manual Student Lookup</h3><p>Search by long UID, six-character Student ID, or registered email.</p>
        <form className="admin-lookup-form" onSubmit={e=>{e.preventDefault();void lookup(identifier);}}>
          <input value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="UID / XMAS42 / student@email.com" aria-label="Student identifier"/>
          <button disabled={busy||!identifier.trim()} className="admin-primary-button" type="submit"><Search size={16}/> Find Student</button>
        </form>
      </article>
    </section>
    {notice&&<p className={notice.startsWith("Saved")||notice.startsWith("Student found")?"admin-notice":"admin-error"}>{notice}</p>}
    {student&&<section className="admin-student-card">
      <div className="admin-student-heading"><div className="admin-student-avatar"><UserRound/></div><div><span>STUDENT RECORD</span><h2>{student.name}</h2><p>{student.batch} · {student.short_id||"No short ID"} · {student.email}</p></div></div>
      <div className="admin-stats"><div><Ticket/><span>TICKETS LEFT</span><b>{student.tickets}</b></div><div><Star/><span>CURRENT POINTS</span><b>{student.points}</b></div></div>
      <div className="admin-controls">
        {admin.role==="super_admin"&&<div className="admin-control-group"><h3>Ticket adjustment</h3><p>Add or deduct tickets. The balance cannot go below zero.</p><div className="admin-inline-control"><button type="button" onClick={()=>setTicketDelta(v=>String((Number(v)||0)-1))}><Minus/></button><input type="number" step="1" value={ticketDelta} onChange={e=>setTicketDelta(e.target.value)} aria-label="Ticket change"/><button type="button" onClick={()=>setTicketDelta(v=>String((Number(v)||0)+1))}><Plus/></button></div></div>}
        <div className="admin-control-group"><h3>{admin.role==="super_admin"?"Points adjustment":"Award game points"}</h3>
          {admin.role==="super_admin"?<><p>Add points or replace the student's total.</p><div className="admin-mode-switch"><button className={pointMode==="add"?"active":""} onClick={()=>setPointMode("add")} type="button">Add points</button><button className={pointMode==="set"?"active":""} onClick={()=>setPointMode("set")} type="button">Set total</button></div><input className="admin-points-input" type="number" min="0" step="1" value={pointValue} onChange={e=>setPointValue(e.target.value)} aria-label="Points value"/></>:<>
            <p>Quick award presets or enter a custom amount (1–100).</p><div className="admin-presets">{[10,50,100].map(n=><button type="button" className={pointValue===String(n)?"selected":""} key={n} onClick={()=>setPointValue(String(n))}>+{n}</button>)}</div><input className="admin-points-input" type="number" min="1" max="100" step="1" value={pointValue} onChange={e=>setPointValue(e.target.value)} aria-label="Points to award" placeholder="1 to 100"/></>}
        </div>
      </div>
      <button disabled={busy} className="admin-save-button" onClick={saveChanges}>{busy?"Saving…":admin.role==="super_admin"?"Save Changes":"Save / Award Points"}</button>
    </section>}
    <footer className="admin-dashboard-footer">✦ All adjustments are validated by Supabase before they are saved. ✦</footer>
  </main>;
}
