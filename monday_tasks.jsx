import { useState, useEffect, useCallback, useRef } from "react";
//
// ─── BOARD CONFIG ─────────────────────────────────────────────────────────────
const BOARD_ID = "5095057664";
const MCP_SERVER = { type: "url", url: "https://mcp.monday.com/mcp", name: "monday" };

const STATUS_COL = "color_mkv68q9k";
const STATUS_LABELS = [
  { id: 0, label: "Working on it", hex: "#fdab3d" },
  { id: 1, label: "Done",          hex: "#00c875" },
  { id: 2, label: "Stuck",         hex: "#df2f4a" },
];

const PERSON_COL  = "multiple_person_mm3481f7"; // Przypisanie
const AUTHOR_COL  = "person";
const TIMELINE_COL= "timerange_mkypz732";
const SUBITEM_COL = "subtasks_mkrmtgvm";

// ─── API LAYER ────────────────────────────────────────────────────────────────
async function callMonday(prompt, systemHint = "") {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemHint || "You are a monday.com API assistant. Always respond with ONLY raw JSON, no markdown, no explanation.",
      mcp_servers: [MCP_SERVER],
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  return text;
}

function parseJSON(raw) {
  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    const arr = clean.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
    return arr ? JSON.parse(arr[0]) : JSON.parse(clean);
  } catch { return null; }
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const G = {
  bg:      "#f5f6f8",
  surface: "#ffffff",
  border:  "#e6e9ef",
  accent:  "#0073ea",
  accentL: "#e8f0fe",
  text:    "#323338",
  muted:   "#676879",
  dim:     "#c5c7d4",
  radius:  "8px",
  shadow:  "0 4px 16px rgba(0,0,0,0.08)",
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@300;400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Figtree', sans-serif; background: ${G.bg}; color: ${G.text}; }

  .fade-in { animation: fadeIn 0.25s ease; }
  @keyframes fadeIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }

  .spin { animation: spin 0.7s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  .slide-in { animation: slideIn 0.28s cubic-bezier(.4,0,.2,1); }
  @keyframes slideIn { from { transform:translateX(100%); opacity:0; } to { transform:translateX(0); opacity:1; } }

  ::-webkit-scrollbar { width: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: ${G.dim}; border-radius: 4px; }

  .hover-row:hover { background: #f8f9fb !important; }
  .hover-row:hover .row-actions { opacity: 1 !important; }

  .status-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 12px; border-radius: 20px;
    font-size: 12px; font-weight: 600; cursor: pointer;
    transition: filter 0.15s; white-space: nowrap;
    border: none; font-family: inherit;
  }
  .status-pill:hover { filter: brightness(0.92); }

  .btn {
    border: none; cursor: pointer; border-radius: ${G.radius};
    font-family: 'Figtree', sans-serif; font-weight: 500;
    transition: all 0.15s; display: inline-flex; align-items: center; gap: 6px;
  }
  .btn-primary {
    background: ${G.accent}; color: #fff; padding: 8px 16px; font-size: 14px;
  }
  .btn-primary:hover { background: #0060c4; }
  .btn-ghost {
    background: transparent; color: ${G.muted}; padding: 6px 10px; font-size: 13px;
    border: 1px solid ${G.border};
  }
  .btn-ghost:hover { background: ${G.bg}; color: ${G.text}; }

  input, textarea, select {
    font-family: 'Figtree', sans-serif;
    font-size: 14px; color: ${G.text};
    border: 1px solid ${G.border}; border-radius: ${G.radius};
    padding: 8px 12px; outline: none; width: 100%;
    transition: border-color 0.15s;
    background: ${G.surface};
  }
  input:focus, textarea:focus, select:focus { border-color: ${G.accent}; box-shadow: 0 0 0 3px ${G.accentL}; }
  textarea { resize: vertical; min-height: 80px; }

  .tag {
    display: inline-flex; align-items: center; gap: 4px;
    background: ${G.accentL}; color: ${G.accent};
    font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 12px;
  }

  .tooltip { position: relative; }
  .tooltip:hover::after {
    content: attr(data-tip); position: absolute; bottom: 110%; left: 50%;
    transform: translateX(-50%);
    background: #323338; color: #fff; font-size: 11px; padding: 4px 8px;
    border-radius: 4px; white-space: nowrap; z-index: 999; pointer-events: none;
  }
`;

// ─── ICONS ────────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 16, color = "currentColor", strokeWidth = 2, fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const Icons = {
  monday:    <svg width="22" height="22" viewBox="0 0 120 120"><circle cx="20" cy="60" r="20" fill="#f62b54"/><circle cx="60" cy="60" r="20" fill="#ffcc00"/><circle cx="100" cy="60" r="20" fill="#00ca72"/></svg>,
  user:      <Icon d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>,
  logout:    <Icon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>,
  refresh:   <Icon d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>,
  plus:      <Icon d="M12 5v14M5 12h14"/>,
  x:         <Icon d="M18 6 6 18M6 6l12 12"/>,
  chevron:   <Icon d="m9 18 6-6-6-6"/>,
  subitem:   <Icon d="M3 12h4l3 8 4-16 3 8h4"/>,
  edit:      <Icon d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>,
  comment:   <Icon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>,
  calendar:  <Icon d="M3 4h18v18H3zM16 2v4M8 2v4M3 10h18"/>,
  link:      <Icon d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>,
  check:     <Icon d="M20 6 9 17l-5-5"/>,
  spinner:   <Icon d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>,
  open:      <Icon d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>,
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const initials = (name = "") => name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0,2);
const hashColor = (str = "") => {
  const colors = ["#0085ff","#ff5ac4","#ff7575","#fdab3d","#00c875","#a25ddc","#037f4c","#bb3354"];
  let h = 0; for (let c of str) h = (h*31 + c.charCodeAt(0)) % colors.length;
  return colors[h];
};
const fmtDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return d.toLocaleDateString("pl-PL", { day:"2-digit", month:"short", year:"numeric" });
};
const relDate = (iso) => {
  if (!iso) return "";
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (diff < 60) return "przed chwilą";
  if (diff < 3600) return `${Math.floor(diff/60)} min temu`;
  if (diff < 86400) return `${Math.floor(diff/3600)} godz. temu`;
  return fmtDate(iso);
};

function Avatar({ name, size = 28 }) {
  const bg = hashColor(name);
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: bg, color: "#fff",
      display:"flex", alignItems:"center", justifyContent:"center",
      fontSize: size * 0.38, fontWeight: 700, flexShrink: 0,
      border: "2px solid #fff",
    }}>{initials(name)}</div>
  );
}

function StatusBadge({ label, hex, onClick }) {
  return (
    <button className="status-pill" style={{ background: hex + "22", color: hex }} onClick={onClick}>
      <span style={{ width:7, height:7, borderRadius:"50%", background:hex, display:"inline-block" }} />
      {label || "—"}
    </button>
  );
}

function Spinner({ size = 18, color = G.accent }) {
  return (
    <div className="spin" style={{ width: size, height: size, border: `2px solid ${G.border}`, borderTopColor: color, borderRadius: "50%" }} />
  );
}

// ─── AUTH SCREEN ──────────────────────────────────────────────────────────────
function AuthScreen({ onAuth }) {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin() {
    if (!token.trim()) { setError("Wpisz swój token API monday.com"); return; }
    setLoading(true); setError("");
    try {
      // Test the token by fetching current user
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "You are a monday.com API assistant. Respond with ONLY raw JSON, no markdown.",
          mcp_servers: [{ type:"url", url:"https://mcp.monday.com/mcp", name:"monday", authorization_token: token.trim() }],
          messages: [{ role:"user", content: 'Get the current monday.com user info. Return ONLY: {"id":"...","name":"...","email":"...","photo_thumb":"..."}' }],
        }),
      });
      const data = await res.json();
      const text = (data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
      const user = parseJSON(text);
      if (user && user.name) {
        onAuth({ token: token.trim(), user });
      } else {
        setError("Nie udało się zautentykować. Sprawdź token.");
      }
    } catch(e) {
      setError("Błąd połączenia. Spróbuj ponownie.");
    }
    setLoading(false);
  }

  return (
    <div style={{
      minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center",
      background: `linear-gradient(135deg, #f5f6f8 0%, #e8f0fe 100%)`,
    }}>
      <style>{css}</style>
      <div className="fade-in" style={{
        background: G.surface, borderRadius: 16, padding: "48px 40px",
        boxShadow: "0 20px 60px rgba(0,0,0,0.1)", width: "100%", maxWidth: 440,
        textAlign: "center",
      }}>
        <div style={{ display:"flex", justifyContent:"center", marginBottom: 24 }}>
          {Icons.monday}
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8, color: G.text }}>
          Moje Zadania
        </h1>
        <p style={{ color: G.muted, fontSize: 14, marginBottom: 32, lineHeight: 1.6 }}>
          Zaloguj się swoim tokenem API monday.com,<br />
          aby zobaczyć zadania przypisane do Ciebie.
        </p>

        <div style={{ textAlign:"left", marginBottom: 12 }}>
          <label style={{ fontSize:12, fontWeight:600, color:G.muted, textTransform:"uppercase", letterSpacing:"0.6px", display:"block", marginBottom:6 }}>
            Token API monday.com
          </label>
          <input
            type="password"
            placeholder="eyJhbGciOiJIUzI1NiJ9..."
            value={token}
            onChange={e => setToken(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
          />
        </div>

        {error && (
          <div style={{ background:"#fff0f0", border:"1px solid #ffcccc", borderRadius:8, padding:"10px 14px", fontSize:13, color:"#cc0000", marginBottom:16, textAlign:"left" }}>
            {error}
          </div>
        )}

        <button className="btn btn-primary" onClick={handleLogin} disabled={loading}
          style={{ width:"100%", justifyContent:"center", marginBottom: 20, padding:"12px 16px", fontSize:15 }}>
          {loading ? <Spinner size={16} color="#fff" /> : Icons.user}
          {loading ? "Łączenie..." : "Zaloguj się"}
        </button>

        <a href="https://monday.com/apps/manage/tokens" target="_blank" rel="noreferrer"
          style={{ fontSize:12, color:G.accent, textDecoration:"none", display:"flex", alignItems:"center", justifyContent:"center", gap:4 }}>
          {Icons.open} Gdzie znaleźć token API?
        </a>
      </div>
    </div>
  );
}

// ─── STATUS DROPDOWN ──────────────────────────────────────────────────────────
function StatusDropdown({ current, onSelect, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div ref={ref} style={{
      position:"absolute", top:"100%", left:0, zIndex:200,
      background:G.surface, border:`1px solid ${G.border}`, borderRadius:G.radius,
      boxShadow:G.shadow, minWidth:180, padding:6, marginTop:4,
    }}>
      {STATUS_LABELS.map(s => (
        <button key={s.id} onClick={() => onSelect(s)}
          style={{
            display:"flex", alignItems:"center", gap:10, width:"100%",
            padding:"8px 12px", border:"none", borderRadius:6, cursor:"pointer",
            background: current?.label === s.label ? G.bg : "transparent",
            color: G.text, fontSize:13, fontFamily:"'Figtree',sans-serif",
            textAlign:"left",
          }}>
          <span style={{ width:10, height:10, borderRadius:"50%", background:s.hex, flexShrink:0 }} />
          {s.label}
          {current?.label === s.label && <span style={{ marginLeft:"auto", color:G.accent }}>{Icons.check}</span>}
        </button>
      ))}
      <button onClick={() => onSelect(null)}
        style={{
          display:"flex", alignItems:"center", gap:10, width:"100%",
          padding:"8px 12px", border:"none", borderRadius:6, cursor:"pointer",
          background:"transparent", color:G.muted, fontSize:13, fontFamily:"'Figtree',sans-serif",
          borderTop:`1px solid ${G.border}`, marginTop:4,
        }}>
        <span style={{ width:10, height:10, borderRadius:"50%", background:G.dim, flexShrink:0 }} />
        Wyczyść status
      </button>
    </div>
  );
}

// ─── ITEM DETAIL PANEL ────────────────────────────────────────────────────────
function DetailPanel({ item, authCtx, onClose, onUpdate }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [loadingComments, setLoadingComments] = useState(true);
  const [postingComment, setPostingComment] = useState(false);
  const [editField, setEditField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const panelRef = useRef();

  const callWithToken = useCallback(async (prompt, sys) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({
        model:"claude-sonnet-4-20250514", max_tokens:1000,
        system: sys || "You are a monday.com API assistant. Respond with ONLY raw JSON, no markdown.",
        mcp_servers:[{ ...MCP_SERVER, authorization_token: authCtx.token }],
        messages:[{ role:"user", content: prompt }],
      }),
    });
    const data = await res.json();
    return (data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
  }, [authCtx.token]);

  // Load updates/comments
  useEffect(() => {
    async function load() {
      setLoadingComments(true);
      try {
        const raw = await callWithToken(
          `Get updates (comments) for monday.com item ID ${item.id}. Return ONLY a JSON array of objects: [{"id":"...","text_body":"...","created_at":"...","creator":{"name":"..."}}]. If none, return [].`
        );
        const parsed = parseJSON(raw);
        setComments(Array.isArray(parsed) ? parsed : []);
      } catch { setComments([]); }
      setLoadingComments(false);
    }
    load();
  }, [item.id, callWithToken]);

  async function postComment() {
    if (!newComment.trim()) return;
    setPostingComment(true);
    try {
      await callWithToken(
        `Create an update (comment) on monday.com item ID ${item.id} with text: "${newComment.replace(/"/g,'\\"')}". Return {"ok":true}.`
      );
      setComments(prev => [...prev, {
        id: Date.now(), text_body: newComment,
        created_at: new Date().toISOString(),
        creator: { name: authCtx.user.name },
      }]);
      setNewComment("");
    } catch {}
    setPostingComment(false);
  }

  async function saveStatus(statusObj) {
    setStatusOpen(false); setSaving(true);
    try {
      const val = statusObj ? JSON.stringify({ label: statusObj.label }) : "{}";
      await callWithToken(
        `Change column value for monday.com item ID ${item.id} on board ID ${BOARD_ID}. Column ID: "${STATUS_COL}". New value: ${val}. Return {"ok":true}.`
      );
      onUpdate(item.id, "status", statusObj);
    } catch {}
    setSaving(false);
  }

  async function saveField(fieldId, value) {
    setSaving(true);
    try {
      let val;
      if (fieldId === TIMELINE_COL) val = JSON.stringify(value);
      else val = JSON.stringify(value);
      await callWithToken(
        `Change column value for monday.com item ID ${item.id} on board ID ${BOARD_ID}. Column ID: "${fieldId}". New value: ${val}. Return {"ok":true}.`
      );
      onUpdate(item.id, fieldId, value);
      setEditField(null);
    } catch {}
    setSaving(false);
  }

  const currentStatus = item.status || null;
  const timeline = item.timeline || {};

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:500, display:"flex",
      background:"rgba(0,0,0,0.35)", backdropFilter:"blur(3px)",
    }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} className="slide-in" style={{
        marginLeft:"auto", width:"100%", maxWidth:580,
        background:G.surface, height:"100vh", display:"flex", flexDirection:"column",
        boxShadow:"-8px 0 40px rgba(0,0,0,0.12)",
      }}>
        {/* Panel header */}
        <div style={{
          padding:"20px 24px", borderBottom:`1px solid ${G.border}`,
          display:"flex", alignItems:"center", gap:12,
        }}>
          <a href={item.url} target="_blank" rel="noreferrer"
            style={{ color:G.accent, textDecoration:"none", display:"flex", alignItems:"center", gap:6, fontSize:13 }}>
            {Icons.open} Otwórz w monday
          </a>
          <span style={{ marginLeft:"auto" }} />
          {saving && <Spinner size={16} />}
          <button className="btn btn-ghost" onClick={onClose} style={{ padding:"6px 8px" }}>{Icons.x}</button>
        </div>

        <div style={{ flex:1, overflowY:"auto", padding:"24px" }}>
          {/* Title */}
          <h2 style={{ fontSize:20, fontWeight:700, marginBottom:20, lineHeight:1.4 }}>
            {item.name}
          </h2>

          {/* Fields grid */}
          <div style={{ display:"grid", gridTemplateColumns:"140px 1fr", gap:"2px 0", marginBottom:24 }}>

            {/* STATUS */}
            <FieldRow label="Status">
              <div style={{ position:"relative" }}>
                <StatusBadge
                  label={currentStatus?.label || "Brak"}
                  hex={currentStatus?.hex || G.dim}
                  onClick={() => setStatusOpen(s => !s)}
                />
                {statusOpen && <StatusDropdown current={currentStatus} onSelect={saveStatus} onClose={() => setStatusOpen(false)} />}
              </div>
            </FieldRow>

            {/* AUTHOR */}
            <FieldRow label="Autor">
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                {item.author ? <><Avatar name={item.author} size={24} /><span style={{fontSize:13}}>{item.author}</span></> : <span style={{color:G.dim,fontSize:13}}>—</span>}
              </div>
            </FieldRow>

            {/* PRZYPISANIE */}
            <FieldRow label="Przypisanie">
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                {item.assignee ? <><Avatar name={item.assignee} size={24} /><span style={{fontSize:13}}>{item.assignee}</span></> : <span style={{color:G.dim,fontSize:13}}>—</span>}
              </div>
            </FieldRow>

            {/* TIMELINE */}
            <FieldRow label="Timeline">
              {editField === "timeline" ? (
                <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                  <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                    <input type="date" value={editValue.from || ""} onChange={e => setEditValue(v => ({...v, from: e.target.value}))} style={{fontSize:13}} />
                    <span style={{color:G.muted,fontSize:12}}>→</span>
                    <input type="date" value={editValue.to || ""} onChange={e => setEditValue(v => ({...v, to: e.target.value}))} style={{fontSize:13}} />
                  </div>
                  <div style={{ display:"flex", gap:6 }}>
                    <button className="btn btn-primary" style={{padding:"5px 12px",fontSize:12}} onClick={() => saveField(TIMELINE_COL, { from: editValue.from, to: editValue.to })}>Zapisz</button>
                    <button className="btn btn-ghost" style={{padding:"5px 10px",fontSize:12}} onClick={() => setEditField(null)}>Anuluj</button>
                  </div>
                </div>
              ) : (
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <span style={{ fontSize:13, color: timeline.from ? G.text : G.dim }}>
                    {timeline.from ? `${fmtDate(timeline.from)} → ${fmtDate(timeline.to)}` : "—"}
                  </span>
                  <button className="btn btn-ghost" style={{padding:"3px 7px",fontSize:11}} onClick={() => { setEditField("timeline"); setEditValue({ from: timeline.from || "", to: timeline.to || "" }); }}>
                    {Icons.edit}
                  </button>
                </div>
              )}
            </FieldRow>

            {/* LINK */}
            <FieldRow label="Link">
              <a href={item.url} target="_blank" rel="noreferrer"
                style={{ color:G.accent, fontSize:13, textDecoration:"none", display:"flex", alignItems:"center", gap:4 }}>
                {Icons.link} #{item.id}
              </a>
            </FieldRow>

            {/* LAST UPDATE */}
            <FieldRow label="Aktualizacja">
              <span style={{ fontSize:13, color:G.muted }}>{relDate(item.updated_at)}</span>
            </FieldRow>
          </div>

          {/* Subitems */}
          {item.subitems && item.subitems.length > 0 && (
            <div style={{ marginBottom:24 }}>
              <div style={{ fontSize:12, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.6px", color:G.muted, marginBottom:12 }}>
                Podelementy ({item.subitems.length})
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {item.subitems.map(sub => (
                  <div key={sub.id} style={{
                    background:G.bg, borderRadius:G.radius, padding:"10px 14px",
                    display:"flex", alignItems:"center", gap:10,
                    border:`1px solid ${G.border}`,
                  }}>
                    <div style={{ width:3, height:24, borderRadius:2, background: sub.status?.hex || G.dim, flexShrink:0 }} />
                    <span style={{ fontSize:13, flex:1 }}>{sub.name}</span>
                    {sub.assignee && <Avatar name={sub.assignee} size={20} />}
                    {sub.status && (
                      <span style={{ fontSize:11, color: sub.status.hex, background: sub.status.hex+"22", padding:"2px 8px", borderRadius:10, fontWeight:600 }}>
                        {sub.status.label}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comments */}
          <div>
            <div style={{ fontSize:12, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.6px", color:G.muted, marginBottom:12 }}>
              Aktualizacje
            </div>

            {loadingComments ? (
              <div style={{ display:"flex", justifyContent:"center", padding:20 }}><Spinner /></div>
            ) : comments.length === 0 ? (
              <div style={{ color:G.dim, fontSize:13, textAlign:"center", padding:"16px 0" }}>Brak komentarzy</div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:12, marginBottom:16 }}>
                {comments.map(c => (
                  <div key={c.id} style={{ display:"flex", gap:10 }}>
                    <Avatar name={c.creator?.name || "?"} size={28} />
                    <div style={{ flex:1, background:G.bg, borderRadius:G.radius, padding:"10px 14px" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                        <span style={{ fontSize:13, fontWeight:600 }}>{c.creator?.name}</span>
                        <span style={{ fontSize:11, color:G.muted }}>{relDate(c.created_at)}</span>
                      </div>
                      <p style={{ fontSize:13, lineHeight:1.6, color:G.text }}>{c.text_body}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* New comment */}
            <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
              <Avatar name={authCtx.user.name} size={28} />
              <div style={{ flex:1 }}>
                <textarea
                  placeholder="Dodaj aktualizację..."
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  style={{ marginBottom:8 }}
                  onKeyDown={e => { if (e.key==="Enter" && (e.ctrlKey||e.metaKey)) postComment(); }}
                />
                <button className="btn btn-primary" onClick={postComment} disabled={postingComment || !newComment.trim()} style={{ fontSize:13, padding:"7px 14px" }}>
                  {postingComment ? <Spinner size={14} color="#fff" /> : Icons.comment}
                  Dodaj komentarz
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldRow({ label, children }) {
  return (
    <>
      <div style={{ padding:"10px 0 10px 0", fontSize:13, color:G.muted, fontWeight:500, display:"flex", alignItems:"flex-start", paddingTop:12 }}>
        {label}
      </div>
      <div style={{ padding:"10px 0 10px 12px", borderBottom:`1px solid ${G.border}`, display:"flex", alignItems:"flex-start", paddingTop:12 }}>
        {children}
      </div>
    </>
  );
}

// ─── TASK ROW ─────────────────────────────────────────────────────────────────
function TaskRow({ item, depth = 0, onOpen, onStatusChange, authCtx }) {
  const [statusOpen, setStatusOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const callWithToken = useCallback(async (prompt) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({
        model:"claude-sonnet-4-20250514", max_tokens:1000,
        system:"You are a monday.com API assistant. Respond with ONLY raw JSON, no markdown.",
        mcp_servers:[{ ...MCP_SERVER, authorization_token: authCtx.token }],
        messages:[{ role:"user", content: prompt }],
      }),
    });
    const data = await res.json();
    return (data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
  }, [authCtx.token]);

  async function handleStatusSelect(statusObj) {
    setStatusOpen(false); setSaving(true);
    try {
      const val = statusObj ? JSON.stringify({ label: statusObj.label }) : "{}";
      await callWithToken(`Change column value for monday.com item ID ${item.id} on board ID ${BOARD_ID}. Column ID: "${STATUS_COL}". New value: ${val}. Return {"ok":true}.`);
      onStatusChange(item.id, statusObj);
    } catch {}
    setSaving(false);
  }

  const isSubitem = depth > 0;
  const indent = depth * 28;

  return (
    <div>
      <div className="hover-row" style={{
        display:"grid",
        gridTemplateColumns: "4px 1fr 160px 160px 150px 100px",
        alignItems:"center",
        borderBottom:`1px solid ${G.border}`,
        background: isSubitem ? "#fafbfc" : G.surface,
        cursor:"pointer",
      }} onClick={() => onOpen(item)}>

        {/* Color stripe */}
        <div style={{ height:"100%", background: item.status?.hex || G.dim, minHeight:48 }} />

        {/* Name */}
        <div style={{ padding:`12px 16px 12px ${16 + indent}px`, display:"flex", alignItems:"center", gap:8 }}>
          {isSubitem && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.dim} strokeWidth="2" strokeLinecap="round">
              <path d="M3 12h9M8 7l4 5-4 5"/>
            </svg>
          )}
          <span style={{ fontSize: isSubitem ? 13 : 14, fontWeight: isSubitem ? 400 : 500, color:G.text }}>
            {item.name}
          </span>
        </div>

        {/* Status */}
        <div style={{ padding:"12px 8px", position:"relative" }} onClick={e => e.stopPropagation()}>
          <StatusBadge
            label={item.status?.label || "—"}
            hex={item.status?.hex || G.dim}
            onClick={() => setStatusOpen(s => !s)}
          />
          {saving && <Spinner size={14} />}
          {statusOpen && <StatusDropdown current={item.status} onSelect={handleStatusSelect} onClose={() => setStatusOpen(false)} />}
        </div>

        {/* Assignee */}
        <div style={{ padding:"12px 8px", display:"flex", alignItems:"center", gap:6 }}>
          {item.assignee ? (
            <><Avatar name={item.assignee} size={24} /><span style={{fontSize:12,color:G.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.assignee}</span></>
          ) : <span style={{color:G.dim,fontSize:12}}>—</span>}
        </div>

        {/* Timeline */}
        <div style={{ padding:"12px 8px" }}>
          {item.timeline?.from ? (
            <span style={{ fontSize:11, color:G.muted, display:"flex", alignItems:"center", gap:4 }}>
              {Icons.calendar} {fmtDate(item.timeline.from)}
            </span>
          ) : <span style={{color:G.dim,fontSize:12}}>—</span>}
        </div>

        {/* Actions */}
        <div className="row-actions" style={{ padding:"12px 8px", display:"flex", gap:4, opacity:0, transition:"opacity 0.15s" }}>
          <button className="btn btn-ghost" style={{padding:"4px 8px"}} onClick={e => { e.stopPropagation(); onOpen(item); }}
            title="Szczegóły">{Icons.edit}</button>
          <a href={item.url} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}
            className="btn btn-ghost" style={{padding:"4px 8px"}}>{Icons.open}</a>
        </div>
      </div>

      {/* Subitems */}
      {item.subitems && item.subitems.map(sub => (
        <TaskRow key={sub.id} item={sub} depth={depth+1} onOpen={onOpen} onStatusChange={onStatusChange} authCtx={authCtx} />
      ))}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
function App({ authCtx, onLogout }) {
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [detail, setDetail]   = useState(null);
  const [search, setSearch]   = useState("");
  const [filter, setFilter]   = useState("all");
  const [adding, setAdding]   = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const callWithToken = useCallback(async (prompt, sys) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({
        model:"claude-sonnet-4-20250514", max_tokens:1000,
        system: sys || "You are a monday.com API assistant. Respond with ONLY raw JSON, no markdown.",
        mcp_servers:[{ ...MCP_SERVER, authorization_token: authCtx.token }],
        messages:[{ role:"user", content: prompt }],
      }),
    });
    const data = await res.json();
    return (data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
  }, [authCtx.token]);

  const loadItems = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const raw = await callWithToken(
        `Get all items from monday.com board ID ${BOARD_ID}. Include column values and subitems. 
         For each item and subitem return: id, name, url, updated_at, 
         value of column "person" (author name), 
         value of column "multiple_person_mm3481f7" (assignee name),
         value of column "color_mkv68q9k" (status label and hex color),
         value of column "timerange_mkypz732" (from/to dates),
         subitems array with same fields.
         Return ONLY a JSON array: [{"id":"...","name":"...","url":"...","updated_at":"...","author":"...","assignee":"...","status":{"label":"...","hex":"..."},"timeline":{"from":"...","to":"..."},"subitems":[...]}].
         If a field is missing or null, use null.`
      );
      const parsed = parseJSON(raw);
      if (Array.isArray(parsed)) {
        // Filter: keep items assigned to current user (by name) OR items that have subitems assigned to user
        const userName = authCtx.user.name.toLowerCase();
        const filtered = parsed.filter(item => {
          const assigned = (item.assignee||"").toLowerCase().includes(userName) ||
                           (item.author||"").toLowerCase().includes(userName);
          const subAssigned = (item.subitems||[]).some(s =>
            (s.assignee||"").toLowerCase().includes(userName) ||
            (s.author||"").toLowerCase().includes(userName)
          );
          return assigned || subAssigned;
        }).map(item => ({
          ...item,
          subitems: (item.subitems||[]).filter(s =>
            (s.assignee||"").toLowerCase().includes(userName) ||
            (s.author||"").toLowerCase().includes(userName)
          ),
        }));
        setItems(filtered);
      } else {
        setError("Nie udało się pobrać zadań.");
      }
    } catch(e) {
      setError("Błąd połączenia z monday.com.");
    }
    setLoading(false);
  }, [callWithToken, authCtx.user.name]);

  useEffect(() => { loadItems(); }, [loadItems]);

  async function createItem() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const raw = await callWithToken(
        `Create a new item in monday.com board ID ${BOARD_ID} with name "${newName.replace(/"/g,'\\"')}". 
         Set column "multiple_person_mm3481f7" to current user. Return {"id":"...","url":"..."}.`
      );
      const parsed = parseJSON(raw);
      const newItem = {
        id: parsed?.id || String(Date.now()),
        name: newName,
        url: parsed?.url || `https://kamuko.monday.com/boards/${BOARD_ID}`,
        updated_at: new Date().toISOString(),
        author: authCtx.user.name, assignee: authCtx.user.name,
        status: null, timeline: null, subitems: [],
      };
      setItems(prev => [newItem, ...prev]);
      setNewName(""); setAdding(false);
    } catch {}
    setCreating(false);
  }

  function handleStatusChange(itemId, statusObj) {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) return { ...item, status: statusObj };
      return { ...item, subitems: (item.subitems||[]).map(s => s.id === itemId ? { ...s, status: statusObj } : s) };
    }));
    if (detail?.id === itemId) setDetail(d => ({ ...d, status: statusObj }));
  }

  function handleUpdate(itemId, field, value) {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) return { ...item, [field]: value };
      return { ...item, subitems: (item.subitems||[]).map(s => s.id === itemId ? { ...s, [field]: value } : s) };
    }));
  }

  // Filtered items
  const displayed = items.filter(item => {
    const q = search.toLowerCase();
    const nameMatch = item.name.toLowerCase().includes(q);
    if (filter === "done") return nameMatch && item.status?.label === "Done";
    if (filter === "stuck") return nameMatch && item.status?.label === "Stuck";
    if (filter === "active") return nameMatch && item.status?.label === "Working on it";
    return nameMatch;
  });

  const stats = {
    total: items.length,
    done: items.filter(i => i.status?.label === "Done").length,
    active: items.filter(i => i.status?.label === "Working on it").length,
    stuck: items.filter(i => i.status?.label === "Stuck").length,
  };

  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <style>{css}</style>

      {/* TOP BAR */}
      <div style={{
        background:G.surface, borderBottom:`1px solid ${G.border}`,
        padding:"0 24px", height:56, display:"flex", alignItems:"center", gap:16,
        position:"sticky", top:0, zIndex:300,
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          {Icons.monday}
          <span style={{ fontWeight:700, fontSize:16, color:G.text }}>Moje Zadania</span>
          <span style={{ color:G.dim, fontSize:13 }}>/ Zadania</span>
        </div>
        <div style={{ flex:1 }} />

        <button className="btn btn-ghost" onClick={loadItems} title="Odśwież" style={{padding:"6px 10px"}}>
          <div className={loading ? "spin" : ""} style={{display:"flex"}}>{Icons.refresh}</div>
        </button>

        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <Avatar name={authCtx.user.name} size={30} />
          <span style={{ fontSize:13, fontWeight:500 }}>{authCtx.user.name}</span>
        </div>

        <button className="btn btn-ghost" onClick={onLogout} title="Wyloguj" style={{padding:"6px 8px", color:G.muted}}>
          {Icons.logout}
        </button>
      </div>

      <div style={{ maxWidth:1200, margin:"0 auto", padding:"24px 24px" }}>

        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:12, marginBottom:24 }}>
          {[
            { label:"Wszystkie", value:stats.total, color:G.accent },
            { label:"Aktywne",   value:stats.active, color:"#fdab3d" },
            { label:"Ukończone", value:stats.done,   color:"#00c875" },
            { label:"Zablokowane",value:stats.stuck, color:"#df2f4a" },
          ].map(s => (
            <div key={s.label} className="fade-in" style={{
              background:G.surface, borderRadius:G.radius, padding:"16px 20px",
              border:`1px solid ${G.border}`, boxShadow:"0 1px 4px rgba(0,0,0,0.04)",
            }}>
              <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.7px", color:G.muted, marginBottom:8 }}>{s.label}</div>
              <div style={{ fontSize:28, fontWeight:700, color:s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div style={{ display:"flex", gap:10, alignItems:"center", marginBottom:16, flexWrap:"wrap" }}>
          <div style={{ position:"relative", flex:1, minWidth:200 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={G.muted} strokeWidth="2" style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",pointerEvents:"none"}}>
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input placeholder="Szukaj zadań..." value={search} onChange={e=>setSearch(e.target.value)}
              style={{ paddingLeft:34 }} />
          </div>

          {["all","active","done","stuck"].map(f => (
            <button key={f} className="btn btn-ghost" onClick={() => setFilter(f)}
              style={{ borderColor: filter===f ? G.accent : G.border, color: filter===f ? G.accent : G.muted, background: filter===f ? G.accentL : G.surface }}>
              {{ all:"Wszystkie", active:"Aktywne", done:"Ukończone", stuck:"Zablokowane" }[f]}
            </button>
          ))}

          <button className="btn btn-primary" onClick={() => setAdding(true)} style={{ marginLeft:"auto" }}>
            {Icons.plus} Nowe zadanie
          </button>
        </div>

        {/* Add task */}
        {adding && (
          <div className="fade-in" style={{
            background:G.surface, border:`1px solid ${G.accent}`, borderRadius:G.radius,
            padding:"14px 16px", marginBottom:12, display:"flex", gap:10, alignItems:"center",
            boxShadow:`0 0 0 3px ${G.accentL}`,
          }}>
            <input autoFocus placeholder="Nazwa nowego zadania..."
              value={newName} onChange={e=>setNewName(e.target.value)}
              onKeyDown={e=>{ if(e.key==="Enter") createItem(); if(e.key==="Escape") setAdding(false); }}
              style={{ border:"none", padding:"4px 0", fontSize:15, fontWeight:500, outline:"none", boxShadow:"none" }} />
            <button className="btn btn-primary" onClick={createItem} disabled={creating||!newName.trim()} style={{flexShrink:0}}>
              {creating ? <Spinner size={14} color="#fff" /> : Icons.check} Dodaj
            </button>
            <button className="btn btn-ghost" onClick={() => {setAdding(false);setNewName("");}} style={{flexShrink:0}}>{Icons.x}</button>
          </div>
        )}

        {/* Table */}
        <div style={{ background:G.surface, borderRadius:G.radius, border:`1px solid ${G.border}`, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.04)" }}>

          {/* Table header */}
          <div style={{
            display:"grid", gridTemplateColumns:"4px 1fr 160px 160px 150px 100px",
            background:G.bg, borderBottom:`1px solid ${G.border}`,
          }}>
            <div />
            {["Nazwa zadania","Status","Przypisanie","Timeline",""].map((h,i) => (
              <div key={i} style={{ padding:"10px 16px", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.7px", color:G.muted }}>{h}</div>
            ))}
          </div>

          {/* Body */}
          {loading ? (
            <div style={{ padding:48, display:"flex", flexDirection:"column", alignItems:"center", gap:12, color:G.muted }}>
              <Spinner size={28} />
              <span style={{ fontSize:14 }}>Ładowanie zadań z monday.com...</span>
            </div>
          ) : error ? (
            <div style={{ padding:32, textAlign:"center", color:"#cc0000", fontSize:14 }}>
              ⚠ {error} <button className="btn btn-ghost" onClick={loadItems} style={{marginLeft:8}}>Spróbuj ponownie</button>
            </div>
          ) : displayed.length === 0 ? (
            <div style={{ padding:48, textAlign:"center", color:G.muted }}>
              <div style={{ fontSize:32, marginBottom:12 }}>📋</div>
              <div style={{ fontSize:15, fontWeight:600, marginBottom:4 }}>Brak zadań</div>
              <div style={{ fontSize:13 }}>{search ? "Brak wyników wyszukiwania" : "Nie masz przypisanych zadań na tej tablicy"}</div>
            </div>
          ) : (
            <div className="fade-in">
              {displayed.map(item => (
                <TaskRow key={item.id} item={item} depth={0} onOpen={setDetail} onStatusChange={handleStatusChange} authCtx={authCtx} />
              ))}
            </div>
          )}
        </div>

        <div style={{ marginTop:12, textAlign:"right", fontSize:11, color:G.dim }}>
          {displayed.length} zadań · Tablica: Zadania (#{BOARD_ID})
        </div>
      </div>

      {/* Detail panel */}
      {detail && (
        <DetailPanel
          item={detail}
          authCtx={authCtx}
          onClose={() => setDetail(null)}
          onUpdate={(id, field, val) => { handleUpdate(id, field, val); setDetail(d => ({...d, [field]: val})); }}
        />
      )}
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function Root() {
  const [authCtx, setAuthCtx] = useState(null);

  function handleAuth(ctx) {
    setAuthCtx(ctx);
    try { sessionStorage.setItem("monday_auth", JSON.stringify(ctx)); } catch {}
  }

  function handleLogout() {
    setAuthCtx(null);
    try { sessionStorage.removeItem("monday_auth"); } catch {}
  }

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("monday_auth");
      if (saved) setAuthCtx(JSON.parse(saved));
    } catch {}
  }, []);

  if (!authCtx) return <AuthScreen onAuth={handleAuth} />;
  return <App authCtx={authCtx} onLogout={handleLogout} />;
}
