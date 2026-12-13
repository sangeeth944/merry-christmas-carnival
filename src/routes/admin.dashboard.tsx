import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Camera, Search, LogOut, ShieldCheck, Ticket, UserRound, ScanLine, Plus, Minus, Snowflake, Flag, ShoppingBag, ArrowLeft, CheckCircle2 } from "lucide-react";

declare global { interface Window { Html5Qrcode?: any } }
type Student = { uid:string; short_id?:string; name:string; email:string; batch:string; tickets:number; points:number };
type Admin = { name:string; role:"super_admin"|"game_admin"; game_name?:string };
type View = "scan"|"mode"|"flags"|"buy";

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
  const [scannerMessage,setScannerMessage] = useState("");
  const [view,setView] = useState<View>("scan");
  const [flags,setFlags] = useState(1);
  const [ticketOverride,setTicketOverride] = useState("");
  const [pack,setPack] = useState<1|2|3|0>(0);
  const [quantity,setQuantity] = useState(1);
  const [gamePoints,setGamePoints] = useState("10");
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
    setStudent(data as Student);
    setIdentifier(key);
    setFlags(1); setTicketOverride(""); setPack(0); setQuantity(1);
    setNotice("");
    setView("mode");
    await stopScanner();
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
        try { await scanner.stop(); } catch {}
        scannerRef.current=null; setScannerOpen(false); setScannerMessage("");
        await lookup(decoded);
      },()=>{});
      setScannerMessage("Point the camera at the student's QR code.");
    } catch(e:any) { setScannerMessage(e?.message || "Camera could not start. Use manual lookup."); }
  }

  async function stopScanner() {
    try { if(scannerRef.current){await scannerRef.current.stop();scannerRef.current=null;} } catch {}
    setScannerOpen(false);setScannerMessage("");
  }

  function backToScan(message="") {
    setStudent(null); setIdentifier(""); setView("scan"); setPack(0);
    setNotice(message);
  }

  async function grantTickets(type:"flag_reward"|"gpay_purchase", tickets:number, amount:number, flagsCollected:number|null) {
    if(!student || !admin) { setNotice("Select a student before granting tickets."); return; }
    if(admin.role!=="super_admin") { setNotice("Only super admins can grant tickets."); return; }
    if(busy) return;
    if(!Number.isInteger(tickets) || tickets < 1 || tickets > 100000) { setNotice("Enter a valid ticket amount (1–100000)."); return; }
    if(type==="gpay_purchase" && (!Number.isFinite(amount) || amount <= 0)) { setNotice("Enter a valid GPay amount."); return; }
    if(type==="flag_reward" && (!Number.isInteger(flagsCollected) || (flagsCollected ?? 0) < 1)) { setNotice("Enter a valid number of flags collected."); return; }

    setBusy(true);
    setNotice("");
    try {
      const {data,error}=await (supabase as any).rpc("admin_grant_tickets",{
        p_token:token,
        p_uid:student.uid,
        p_tickets:tickets,
        p_transaction_type:type,
        p_amount_inr:amount,
        p_flags_collected:flagsCollected,
      });
      if(error) {
        const message = error.message || "Supabase rejected the ticket grant.";
        setNotice(message.includes("admin_grant_tickets")
          ? "Ticket grant database function is missing. Run docs/admin-schema.sql and docs/admin-ticket-workflow.sql in Supabase SQL Editor."
          : message);
        return;
      }
      if(!data || !data.uid) {
        setNotice("Supabase returned no updated student record. No success was reported; check the ticket_transactions table.");
        return;
      }
      const success = type==="flag_reward"
        ? `Success! ${tickets} tickets granted for ${flagsCollected} flags.`
        : `Success! ${tickets} tickets granted. Collect ₹${amount} via GPay.`;
      backToScan(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Ticket grant failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const flagCalculated = flags * 5;
  const flagTotal = ticketOverride.trim()==="" ? flagCalculated : Number(ticketOverride);
  const packTickets = pack===1 ? 1 : pack===2 ? 20 : pack===3 ? 40 : 0;
  const packPrice = pack===1 ? 1 : pack===2 ? 15 : pack===3 ? 20 : 0;
  const totalTickets = packTickets * quantity;
  const totalAmount = packPrice * quantity;

  async function gameAdminAward(event:FormEvent) {
    event.preventDefault();
    if(!student) return;
    const n=Number(gamePoints);
    if(!Number.isInteger(n)||n<1||n>100){setNotice("Game admins can award 1 to 100 points per action.");return;}
    setBusy(true);
    const {data,error}=await (supabase as any).rpc("admin_apply_student_changes",{
      p_token:token,p_uid:student.uid,p_ticket_delta:0,p_points_set:null,p_points_delta:n,
    });
    setBusy(false);
    if(error){setNotice(error.message);return;}
    setStudent(data as Student);setNotice("Points awarded successfully.");
  }

  if(!admin) return <main className="admin-workshop"><div className="admin-login-card">Verifying admin session…</div></main>;

  return <main className="admin-workshop admin-dashboard">
    <header className="admin-topbar"><div><span>🎄 NORTH POLE WORKSHOP</span><h1>Merry Christmas, {admin.name}!</h1><p>{admin.role==="super_admin"?"Super Admin · Ticket Operations":"Game Stall · "+(admin.game_name||"Volunteer")}</p></div><button className="admin-logout" onClick={logout}><LogOut size={16}/> Sign out</button></header>

    {admin.role==="super_admin" ? <>
      {view!=="scan" && <button className="admin-back-button" onClick={()=>{setNotice("");setView(view==="mode"?"scan":"mode");if(view==="mode")setStudent(null);}}><ArrowLeft size={16}/> Back</button>}
      {view==="scan" && <>
        <section className="admin-welcome"><div><p className="admin-kicker"><Snowflake size={13}/> TICKET CONTROL DESK</p><h2>Find a student</h2><p>Scan their carnival QR or look up their student ID.</p></div><div className="admin-role-chip"><ShieldCheck size={17}/> TICKETS ONLY</div></section>
        {notice && <p className="admin-notice">{notice}</p>}
        <section className="admin-tools-grid">
          <article className="admin-tool-card"><div className="admin-tool-icon"><Camera/></div><h3>Scan Student QR Code</h3><p>Use the camera to scan the student's unique carnival QR.</p>
            <button className="admin-primary-button" onClick={scannerOpen?stopScanner:startScanner}><ScanLine size={17}/>{scannerOpen?"Stop Scanner":"Open Camera Scanner"}</button>
            {scannerOpen&&<div className="admin-scanner-wrap"><div id="admin-qr-reader"/><p>{scannerMessage}</p></div>}
            {!scannerOpen&&scannerMessage&&<p className="admin-error">{scannerMessage}</p>}
          </article>
          <article className="admin-tool-card"><div className="admin-tool-icon"><Search/></div><h3>Manual Student Lookup</h3><p>Enter the student's UID, short student ID, or registered email.</p>
            <form className="admin-lookup-form" onSubmit={e=>{e.preventDefault();void lookup(identifier);}}>
              <input value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="Student UID / ID / email" aria-label="Student identifier"/>
              <button disabled={busy||!identifier.trim()} className="admin-primary-button" type="submit"><Search size={16}/> Find Student</button>
            </form>
          </article>
        </section>
      </>}
      {view==="mode" && student && <>
        <section className="admin-student-card admin-selected-student">
          <div className="admin-student-heading"><div className="admin-student-avatar"><UserRound/></div><div><span>SELECTED STUDENT</span><h2>{student.name}</h2><p>{student.batch} · {student.short_id||"No short ID"} · {student.email}</p></div></div>
          <div className="admin-ticket-balance"><Ticket/><div><small>CURRENT TICKET BALANCE</small><b>{student.tickets}</b></div></div>
        </section>
        <section className="admin-mode-grid">
          <button className="admin-mode-card admin-mode-flags" onClick={()=>{setFlags(1);setTicketOverride("");setView("flags");}}><span className="admin-mode-icon"><Flag size={30}/></span><b>Treasure Hunt</b><strong>Campus Flags</strong><small>Redeem collected flags · 5 tickets per flag</small><span className="admin-mode-cta">Grant free tickets →</span></button>
          <button className="admin-mode-card admin-mode-buy" onClick={()=>{setPack(0);setQuantity(1);setView("buy");}}><span className="admin-mode-icon"><ShoppingBag size={30}/></span><b>Buy Tickets</b><strong>GPay Ticket Packs</strong><small>Choose a pack and bundle quantity</small><span className="admin-mode-cta">Purchase tickets →</span></button>
        </section>
      </>}
      {view==="flags" && student && <>
        <section className="admin-workflow-card">
          <p className="admin-kicker"><Flag size={13}/> TREASURE HUNT REDEMPTION</p><h2>Campus Flags</h2>
          <p className="admin-workflow-student">Granting tickets to <b>{student.name}</b> · Balance: <b>{student.tickets}</b></p>
          <label className="admin-field-label">NUMBER OF FLAGS COLLECTED</label>
          <div className="admin-quantity-row"><button onClick={()=>setFlags(v=>Math.max(1,v-1))} aria-label="Decrease flags"><Minus/></button><input type="number" min="1" step="1" value={flags} onChange={e=>setFlags(Math.max(1,Math.floor(Number(e.target.value)||1)))}/><button onClick={()=>setFlags(v=>v+1)} aria-label="Increase flags"><Plus/></button></div>
          <div className="admin-calculation"><span>Automatic reward</span><b>{flags} × 5 = {flagCalculated} tickets</b></div>
          <label className="admin-field-label" htmlFor="ticket-override">FINAL TICKETS TO GRANT (OPTIONAL OVERRIDE)</label>
          <input id="ticket-override" className="admin-wide-input" type="number" min="1" step="1" placeholder={String(flagCalculated)} value={ticketOverride} onChange={e=>setTicketOverride(e.target.value)}/>
          <p className="admin-muted">Leave blank to use the automatic calculation of {flagCalculated} tickets.</p>
          {notice&&<p className="admin-error">{notice}</p>}
          <button className="admin-save-button" disabled={busy||!Number.isInteger(flagTotal)||flagTotal<1} onClick={()=>void grantTickets("flag_reward",flagTotal,0,flags)}>{busy?"Granting…":`Grant ${flagTotal||0} Tickets`}</button>
        </section>
      </>}
      {view==="buy" && student && <>
        <section className="admin-workflow-card">
          <p className="admin-kicker"><ShoppingBag size={13}/> TICKET SHOP · GPay</p><h2>Buy Tickets</h2>
          <p className="admin-workflow-student">For <b>{student.name}</b> · Current balance: <b>{student.tickets}</b></p>
          <div className="admin-pack-grid">
            {[{id:1 as const,tickets:1,price:1,banner:"₹1 ONLY",label:"Single Ticket"},{id:2 as const,tickets:20,price:15,banner:"₹15 SPECIAL!",label:"Value Pack"},{id:3 as const,tickets:40,price:20,banner:"₹20 / BEST VALUE!",label:"Best Value"}].map(p=><button key={p.id} className={`admin-pack-card ${pack===p.id?"selected":""}`} onClick={()=>{setPack(p.id);setQuantity(1);}}><span>{p.banner}</span><b>{p.tickets} Tickets</b><strong>₹{p.price}</strong><small>{p.label}</small></button>)}
          </div>
          {pack!==0 && <>
            <h3 className="admin-selector-title">Select {pack===1?"quantity":"bundle multiplier"}</h3>
            <div className="admin-quantity-row"><button onClick={()=>setQuantity(v=>Math.max(1,v-1))} aria-label="Decrease quantity"><Minus/></button><input type="number" min="1" step="1" value={quantity} onChange={e=>setQuantity(Math.max(1,Math.floor(Number(e.target.value)||1)))}/><button onClick={()=>setQuantity(v=>v+1)} aria-label="Increase quantity"><Plus/></button></div>
            <div className="admin-order-summary"><div><span>Total Tickets to Grant</span><b>{totalTickets}</b></div><div><span>Total Amount to Collect via GPay</span><b>₹{totalAmount}</b></div></div>
            {notice&&<p className="admin-error">{notice}</p>}
            <button className="admin-save-button" disabled={busy} onClick={()=>void grantTickets("gpay_purchase",totalTickets,totalAmount,null)}>{busy?"Granting…":`Confirm GPay & Grant ${totalTickets} Tickets`}</button>
          </>}
        </section>
      </>}
    </> : <>
      <section className="admin-welcome"><div><p className="admin-kicker"><Snowflake size={13}/> GAME STALL OPERATIONS</p><h2>Find a student</h2><p>Scan their QR or enter their registered ID to award game points.</p></div><div className="admin-role-chip"><ShieldCheck size={17}/> POINTS ONLY</div></section>
      <section className="admin-tools-grid">
        <article className="admin-tool-card"><div className="admin-tool-icon"><Camera/></div><h3>Scan Student QR Code</h3><button className="admin-primary-button" onClick={scannerOpen?stopScanner:startScanner}><ScanLine size={17}/>{scannerOpen?"Stop Scanner":"Open Camera Scanner"}</button>{scannerOpen&&<div className="admin-scanner-wrap"><div id="admin-qr-reader"/><p>{scannerMessage}</p></div>}</article>
        <article className="admin-tool-card"><div className="admin-tool-icon"><Search/></div><h3>Manual Student Lookup</h3><form className="admin-lookup-form" onSubmit={e=>{e.preventDefault();void lookup(identifier);}}><input value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="UID / Student ID / email"/><button className="admin-primary-button" disabled={busy||!identifier.trim()}>Find Student</button></form></article>
      </section>
      {notice&&<p className="admin-notice">{notice}</p>}
      {student&&<section className="admin-student-card"><div className="admin-student-heading"><div className="admin-student-avatar"><UserRound/></div><div><span>STUDENT RECORD</span><h2>{student.name}</h2><p>{student.batch} · {student.short_id||"No short ID"}</p></div></div><div className="admin-stats"><div><Ticket/><span>TICKETS LEFT</span><b>{student.tickets}</b></div><div><span>CURRENT POINTS</span><b>{student.points}</b></div></div><form onSubmit={gameAdminAward}><label className="admin-field-label">POINTS TO AWARD (1–100)</label><input className="admin-wide-input" type="number" min="1" max="100" value={gamePoints} onChange={e=>setGamePoints(e.target.value)}/><button className="admin-save-button" disabled={busy}>{busy?"Saving…":"Award Points"}</button></form></section>}
    </>}
    <footer className="admin-dashboard-footer">✦ Secure ticket grants are logged. Student ticket balances update through Supabase Realtime. ✦</footer>
  </main>;
}
