import React, { useEffect, useMemo, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const statuses = [
  "New",
  "Contacted",
  "Interested",
  "Follow Up",
  "Quotation Sent",
  "Won",
  "Lost",
];

const navItems = ["Dashboard", "Leads", "WhatsApp", "SMS", "Automations", "Sales Team", "Reports"];

const workflowSteps = [
  "IndiaMART Enquiry",
  "Push API",
  "MERN CRM",
  "Duplicate Check",
  "New Lead",
  "Auto Assign Salesman",
  "WhatsApp Message",
  "Customer Reply?",
];

const demoLeads = [
  {
    _id: "demo-1",
    name: "Amit Sharma",
    mobile: "9876543210",
    product: "Memory Foam Pillow",
    quantity: "Need 500 pcs",
    city: "Delhi",
    state: "Delhi",
    source: "IndiaMART",
    assignedTo: { name: "Unassigned" },
    whatsapp: { status: "not sent" },
    sms: { status: "not sent" },
    status: "New",
  },
  {
    _id: "demo-2",
    name: "Priya Traders",
    mobile: "9988776655",
    product: "Hotel Linen Set",
    quantity: "Bulk enquiry",
    city: "Mumbai",
    state: "Maharashtra",
    source: "IndiaMART",
    assignedTo: { name: "Sales Team" },
    whatsapp: { status: "pending" },
    sms: { status: "not sent" },
    status: "Follow Up",
  },
];

const demoStats = {
  total: demoLeads.length,
  newLeads: 1,
  followUps: 1,
  won: 0,
  indiaMart: demoLeads.length,
};

function Card({ label, value }) {
  return (
    <div className="card">
      <span>{label}</span>
      <strong>{value ?? "-"}</strong>
    </div>
  );
}

function EmptyRow({ children, colSpan = 9 }) {
  return (
    <tr>
      <td colSpan={colSpan} className="empty">{children}</td>
    </tr>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState("Dashboard");
  const [stats, setStats] = useState({});
  const [leads, setLeads] = useState([]);
  const [users, setUsers] = useState([]);
  const [automations, setAutomations] = useState([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);

    try {
      const [statsRes, leadsRes, usersRes, automationsRes] = await Promise.all([
        fetch(`${API}/api/leads/stats`),
        fetch(`${API}/api/leads?${params.toString()}`),
        fetch(`${API}/api/users`),
        fetch(`${API}/api/automations`),
      ]);

      if (!statsRes.ok || !leadsRes.ok) {
        throw new Error("Backend API did not respond correctly");
      }

      const leadData = await leadsRes.json();
      setStats(await statsRes.json());
      setLeads(leadData.items || []);
      setUsers(usersRes.ok ? await usersRes.json() : []);
      setAutomations(automationsRes.ok ? await automationsRes.json() : []);
    } catch (err) {
      console.error(err);
      setStats(demoStats);
      setLeads(demoLeads);
      setUsers([]);
      setAutomations([]);
      setError(`Backend se connect nahi ho pa raha. Demo data dikha raha hoon. API: ${API}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [status]);

  async function updateStatus(id, nextStatus) {
    if (id.startsWith("demo-")) {
      setLeads((current) =>
        current.map((lead) => (lead._id === id ? { ...lead, status: nextStatus } : lead))
      );
      return;
    }

    try {
      const res = await fetch(`${API}/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Status update failed");
      await load();
    } catch (err) {
      console.error(err);
      setError("Status update nahi hua. Backend connection check karein.");
    }
  }

  async function triggerSms(id) {
    if (id.startsWith("demo-")) {
      setLeads((current) =>
        current.map((lead) =>
          lead._id === id
            ? {
                ...lead,
                sms: {
                  ...(lead.sms || {}),
                  firstMessageSent: true,
                  lastMessageAt: new Date().toISOString(),
                  status: "mocked",
                },
              }
            : lead
        )
      );
      setError("Demo lead ke liye SMS mocked hai. Real lead par backend SMS trigger chalega.");
      return;
    }

    try {
      const res = await fetch(`${API}/api/leads/${id}/sms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("SMS trigger failed");
      const data = await res.json();
      setError(data.message || "SMS trigger ho gaya.");
      await load();
    } catch (err) {
      console.error(err);
      setError("SMS trigger nahi hua. Backend connection ya SMS config check karein.");
    }
  }

  const rows = useMemo(() => leads, [leads]);
  const whatsappSent = rows.filter((lead) => lead.whatsapp?.firstMessageSent).length;
  const smsSent = rows.filter((lead) => lead.sms?.firstMessageSent).length;
  const assignedLeads = rows.filter((lead) => lead.assignedTo?.name).length;

  return (
    <div className="app">
      <aside>
        <div className="brand">LeadFlow CRM</div>
        <div className="brandSub">IndiaMART Automation</div>

        <nav>
          {navItems.map((item) => (
            <button
              key={item}
              className={activeView === item ? "active" : ""}
              onClick={() => setActiveView(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="integration">
          <span className="dot"></span>
          Live Sync Ready
        </div>
      </aside>

      <main>
        <header>
          <div>
            <h1>{activeView}</h1>
            <p>{getSubtitle(activeView)}</p>
          </div>
          <button className="primary" onClick={load}>Refresh</button>
        </header>

        {error && <div className="notice">{error}</div>}

        {activeView === "Dashboard" && (
          <>
            <StatsCards stats={stats} />
            <LeadTable
              loading={loading}
              rows={rows.slice(0, 10)}
              q={q}
              status={status}
              setQ={setQ}
              setStatus={setStatus}
              load={load}
              updateStatus={updateStatus}
              triggerSms={triggerSms}
              title="Lead Inbox"
              subtitle="Newest IndiaMART enquiries first"
            />
          </>
        )}

        {activeView === "Leads" && (
          <LeadTable
            loading={loading}
            rows={rows}
            q={q}
            status={status}
            setQ={setQ}
            setStatus={setStatus}
            load={load}
            updateStatus={updateStatus}
            triggerSms={triggerSms}
            title="All Leads"
            subtitle="Search, filter, and update sales status"
          />
        )}

        {activeView === "WhatsApp" && (
          <WhatsAppView rows={rows} whatsappSent={whatsappSent} />
        )}

        {activeView === "SMS" && (
          <SmsView rows={rows} smsSent={smsSent} triggerSms={triggerSms} />
        )}

        {activeView === "Automations" && (
          <AutomationsView automations={automations} />
        )}

        {activeView === "Sales Team" && (
          <SalesTeamView users={users} assignedLeads={assignedLeads} />
        )}

        {activeView === "Reports" && (
          <>
            <StatsCards stats={stats} />
            <ReportsView rows={rows} users={users} automations={automations} />
          </>
        )}
      </main>
    </div>
  );
}

function getSubtitle(view) {
  const subtitles = {
    Dashboard: "Real-time IndiaMART leads and WhatsApp follow-ups",
    Leads: "Manage enquiries and update each lead stage",
    WhatsApp: "Track template delivery and buyer replies",
    SMS: "Trigger buyer SMS updates and track delivery state",
    Automations: "Review lead assignment and follow-up rules",
    "Sales Team": "See sales users and assigned workload",
    Reports: "Quick sales and automation summary",
  };
  return subtitles[view];
}

function StatsCards({ stats }) {
  return (
    <section className="cards">
      <Card label="Total Leads" value={stats.total} />
      <Card label="New Leads" value={stats.newLeads} />
      <Card label="Follow-ups" value={stats.followUps} />
      <Card label="Won" value={stats.won} />
      <Card label="IndiaMART" value={stats.indiaMart} />
    </section>
  );
}

function LeadTable({
  loading,
  rows,
  q,
  status,
  setQ,
  setStatus,
  load,
  updateStatus,
  triggerSms,
  title,
  subtitle,
}) {
  return (
    <section className="panel">
      <div className="toolbar">
        <div>
          <h2>{title}</h2>
          <small>{subtitle}</small>
        </div>

        <div className="filters">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search name, mobile, product..."
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button onClick={load}>Search</button>
        </div>
      </div>

      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Lead</th>
              <th>Product</th>
              <th>Location</th>
              <th>Source</th>
              <th>Assigned</th>
              <th>WhatsApp</th>
              <th>SMS</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <EmptyRow>Loading...</EmptyRow>
            ) : rows.length === 0 ? (
              <EmptyRow>No leads yet. Send a test webhook.</EmptyRow>
            ) : rows.map((lead) => (
              <tr key={lead._id}>
                <td>
                  <strong>{lead.name || "Unknown"}</strong>
                  <span>{lead.mobile || "No mobile"}</span>
                </td>
                <td>
                  <strong>{lead.product || "-"}</strong>
                  <span>{lead.quantity || lead.message || ""}</span>
                </td>
                <td>{[lead.city, lead.state].filter(Boolean).join(", ") || "-"}</td>
                <td><span className="pill source">{lead.source || "IndiaMART"}</span></td>
                <td>{lead.assignedTo?.name || "Unassigned"}</td>
                <td>
                  <span className={`pill ${lead.whatsapp?.status || "muted"}`}>
                    {lead.whatsapp?.status || "not sent"}
                  </span>
                </td>
                <td>
                  <span className={`pill ${lead.sms?.status || "muted"}`}>
                    {lead.sms?.status || "not sent"}
                  </span>
                </td>
                <td>
                  <select
                    value={lead.status || "New"}
                    onChange={(e) => updateStatus(lead._id, e.target.value)}
                  >
                    {statuses.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td>
                  <button
                    className="miniButton"
                    disabled={!lead.mobile}
                    onClick={() => triggerSms(lead._id)}
                  >
                    Send SMS
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function WhatsAppView({ rows, whatsappSent }) {
  return (
    <>
      <section className="cards compactCards">
        <Card label="Messages Sent" value={whatsappSent} />
        <Card label="Not Sent" value={rows.length - whatsappSent} />
        <Card label="Replies" value={rows.filter((lead) => lead.customerRepliedAt).length} />
      </section>
      <section className="panel">
        <div className="toolbar">
          <div>
            <h2>WhatsApp Queue</h2>
            <small>Lead message status from WhatsApp webhooks</small>
          </div>
        </div>
        <SimpleLeadStatus rows={rows} mode="whatsapp" />
      </section>
    </>
  );
}

function SmsView({ rows, smsSent, triggerSms }) {
  const failed = rows.filter((lead) => lead.sms?.status === "failed").length;

  return (
    <>
      <section className="cards compactCards">
        <Card label="SMS Sent" value={smsSent} />
        <Card label="Not Sent" value={rows.length - smsSent} />
        <Card label="Failed" value={failed} />
      </section>
      <section className="panel">
        <div className="toolbar">
          <div>
            <h2>SMS Queue</h2>
            <small>Manual and automation-triggered SMS status</small>
          </div>
        </div>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Mobile</th>
                <th>SMS</th>
                <th>Last Activity</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={5}>No leads available.</EmptyRow>
              ) : rows.map((lead) => (
                <tr key={lead._id}>
                  <td><strong>{lead.name || "Unknown"}</strong></td>
                  <td>{lead.mobile || "-"}</td>
                  <td><span className={`pill ${lead.sms?.status || "muted"}`}>{lead.sms?.status || "not sent"}</span></td>
                  <td>{lead.sms?.lastMessageAt ? new Date(lead.sms.lastMessageAt).toLocaleString() : "-"}</td>
                  <td>
                    <button
                      className="miniButton"
                      disabled={!lead.mobile}
                      onClick={() => triggerSms(lead._id)}
                    >
                      Send SMS
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function AutomationsView({ automations }) {
  return (
    <>
      <WorkflowPanel />
      <section className="panel">
        <div className="toolbar">
          <div>
            <h2>Automation Rules</h2>
            <small>Default rules are created when backend starts</small>
          </div>
        </div>
        <div className="list">
          {automations.length === 0 ? (
            <div className="emptyBlock">No automation rules found.</div>
          ) : automations.map((rule) => (
            <div className="listItem" key={rule._id}>
              <div>
                <strong>{rule.name}</strong>
                <span>{rule.trigger} {rule.source ? `- ${rule.source}` : ""}</span>
                <div className="actionChips">
                  {(rule.actions || []).map((action) => (
                    <span key={`${rule._id}-${action._id || action.type}`}>
                      {action.type}{action.delayMinutes ? ` +${action.delayMinutes}m` : ""}
                    </span>
                  ))}
                </div>
              </div>
              <span className={`pill ${rule.active ? "activeRule" : "muted"}`}>
                {rule.active ? "active" : "inactive"}
              </span>
              <span>{rule.actions?.length || 0} actions</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function WorkflowPanel() {
  return (
    <section className="panel workflowPanel">
      <div className="toolbar">
        <div>
          <h2>IndiaMART Automation Flow</h2>
          <small>Lead capture, assignment, messaging, reply handling, and closure</small>
        </div>
      </div>
      <div className="workflow">
        {workflowSteps.map((step, index) => (
          <React.Fragment key={step}>
            <div className="workflowStep">{step}</div>
            {index < workflowSteps.length - 1 && <div className="workflowArrow">↓</div>}
          </React.Fragment>
        ))}
        <div className="workflowBranches">
          <div>
            <span className="branchLabel yes">YES</span>
            <div className="workflowStep">Salesman Notify</div>
            <div className="workflowArrow">↓</div>
            <div className="workflowStep">Contact</div>
            <div className="workflowArrow">↓</div>
            <div className="workflowStep">Quotation</div>
            <div className="workflowArrow">↓</div>
            <div className="workflowStep">Won / Lost</div>
          </div>
          <div>
            <span className="branchLabel no">NO</span>
            <div className="workflowStep">2 Hour Follow-up</div>
            <div className="workflowArrow">↓</div>
            <div className="workflowStep">Sales Reminder</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SalesTeamView({ users, assignedLeads }) {
  return (
    <>
      <section className="cards compactCards">
        <Card label="Team Users" value={users.length} />
        <Card label="Assigned Leads" value={assignedLeads} />
        <Card label="Active Users" value={users.filter((user) => user.active).length} />
      </section>
      <section className="panel">
        <div className="toolbar">
          <div>
            <h2>Sales Users</h2>
            <small>Add users from API or backend seed data</small>
          </div>
        </div>
        <div className="list">
          {users.length === 0 ? (
            <div className="emptyBlock">No sales users yet.</div>
          ) : users.map((user) => (
            <div className="listItem" key={user._id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email || user.phone || "No contact saved"}</span>
              </div>
              <span className="pill source">{user.role}</span>
              <span className={`pill ${user.active ? "activeRule" : "muted"}`}>
                {user.active ? "active" : "inactive"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function ReportsView({ rows, users, automations }) {
  const won = rows.filter((lead) => lead.status === "Won").length;
  const lost = rows.filter((lead) => lead.status === "Lost").length;

  return (
    <section className="panel">
      <div className="toolbar">
        <div>
          <h2>Report Snapshot</h2>
          <small>Based on currently loaded leads</small>
        </div>
      </div>
      <div className="reportGrid">
        <div><span>Win rate</span><strong>{rows.length ? `${Math.round((won / rows.length) * 100)}%` : "0%"}</strong></div>
        <div><span>Lost leads</span><strong>{lost}</strong></div>
        <div><span>Team size</span><strong>{users.length}</strong></div>
        <div><span>Active automations</span><strong>{automations.filter((rule) => rule.active).length}</strong></div>
      </div>
    </section>
  );
}

function SimpleLeadStatus({ rows, mode }) {
  return (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>
            <th>Lead</th>
            <th>Mobile</th>
            <th>{mode === "whatsapp" ? "WhatsApp" : "Status"}</th>
            <th>Last Activity</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow colSpan={4}>No leads available.</EmptyRow>
          ) : rows.map((lead) => {
            const channel = mode === "sms" ? lead.sms : lead.whatsapp;
            return (
              <tr key={lead._id}>
                <td><strong>{lead.name || "Unknown"}</strong></td>
                <td>{lead.mobile || "-"}</td>
                <td><span className="pill">{channel?.status || "not sent"}</span></td>
                <td>{channel?.lastMessageAt ? new Date(channel.lastMessageAt).toLocaleString() : "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
