const { useEffect, useMemo, useState } = React;
const STORAGE_KEY = "attendance-tracker-sessions";

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeSampleSessions() {
  const daysAgo = (days) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return localDateString(date);
  };

  return [
    { id: "sample-1", date: daysAgo(0), subject: "Design systems", status: "Present", rating: 5 },
    { id: "sample-2", date: daysAgo(1), subject: "Introduction to psychology", status: "Present", rating: 4 },
    { id: "sample-3", date: daysAgo(2), subject: "Data structures & algorithms", status: "Late", rating: 3 },
    { id: "sample-4", date: daysAgo(3), subject: "Applied statistics", status: "Absent", rating: 4 }
  ];
}

function loadSessions() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === null) return { records: makeSampleSessions(), error: "" };

    const parsed = JSON.parse(saved);
    const validRecords = Array.isArray(parsed) && parsed.every((record) =>
      record &&
      typeof record.id === "string" &&
      typeof record.date === "string" &&
      typeof record.subject === "string" &&
      ["Present", "Absent", "Late"].includes(record.status) &&
      Number.isInteger(record.rating) &&
      record.rating >= 1 &&
      record.rating <= 5
    );

    if (validRecords) return { records: parsed, error: "" };
    return { records: makeSampleSessions(), error: "Saved attendance data could not be read. Sample sessions have been loaded instead." };
  } catch {
    return { records: makeSampleSessions(), error: "Browser storage is unavailable. Your changes may not be saved." };
  }
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function Icon({ name, className = "h-4 w-4" }) {
  const paths = {
    plus: <path d="M12 5v14m-7-7h14" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></>,
    close: <path d="m18 6-12 12M6 6l12 12" />,
    chart: <><path d="M4 19V5m0 14h17" /><path d="m7 14 4-4 3 2 5-6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
  };
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function formatDate(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", options).format(new Date(`${value}T12:00:00`));
}

function Rating({ value, compact = false }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${compact ? "text-xs" : "text-sm"}`} aria-label={`${value} out of 5 stars`}>
      <span className="tracking-[1px] text-[#d89b42]" aria-hidden="true">{"★".repeat(value)}<span className="text-[#e7e9e5]">{"★".repeat(5 - value)}</span></span>
      <span className="font-semibold text-[#68736b]">{value}<span className="font-normal text-[#a2aaa3]">/5</span></span>
    </span>
  );
}

function AttendanceApp() {
  const [initialData] = useState(loadSessions);
  const [sessions, setSessions] = useState(initialData.records);
  const [storageError, setStorageError] = useState(initialData.error);
  const [summaryVisible, setSummaryVisible] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ date: localDateString(new Date()), subject: "", status: "Present", rating: "5" });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
      setStorageError("");
    } catch {
      setStorageError("Could not save your changes to this browser. Check your storage settings.");
    }
  }, [sessions]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  const metrics = useMemo(() => {
    const present = sessions.filter((session) => session.status === "Present").length;
    const missed = sessions.filter((session) => session.status === "Absent" || session.status === "Late").length;
    const average = sessions.length
      ? (sessions.reduce((sum, session) => sum + session.rating, 0) / sessions.length).toFixed(1)
      : "—";
    return {
      total: sessions.length,
      present,
      missed,
      attendance: sessions.length ? `${Math.round((present / sessions.length) * 100)}%` : "—",
      average
    };
  }, [sessions]);

  const visibleSessions = useMemo(() => sessions
    .filter((session) => statusFilter === "All" || session.status === statusFilter)
    .filter((session) => !startDate || session.date >= startDate)
    .filter((session) => !endDate || session.date <= endDate)
    .sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject)), [sessions, statusFilter, startDate, endDate]);

  function openCreateModal() {
    setEditingId(null);
    setForm({ date: localDateString(new Date()), subject: "", status: "Present", rating: "5" });
    setModalOpen(true);
  }

  function openEditModal(session) {
    setEditingId(session.id);
    setForm({ date: session.date, subject: session.subject, status: session.status, rating: String(session.rating) });
    setModalOpen(true);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const entry = {
      id: editingId || makeId(),
      date: form.date,
      subject: form.subject.trim(),
      status: form.status,
      rating: Number(form.rating)
    };
    if (editingId) {
      setSessions((current) => current.map((session) => session.id === editingId ? entry : session));
    } else {
      setSessions((current) => [entry, ...current]);
    }
    setModalOpen(false);
  }

  function deleteSession(id) {
    setSessions((current) => current.filter((session) => session.id !== id));
  }

  function resetFilters() {
    setStatusFilter("All");
    setStartDate("");
    setEndDate("");
  }

  const statusStyles = {
    Present: "bg-[#edf5ee] text-[#37704e] ring-[#dbeadd]",
    Absent: "bg-[#fbefed] text-[#b05d50] ring-[#f2ded9]",
    Late: "bg-[#fbf4e8] text-[#a7792e] ring-[#f1e5cc]"
  };

  const metricCards = [
    { label: "Total sessions", value: metrics.total, note: "Sessions recorded", icon: "calendar", tint: "bg-[#eff3f0] text-[#54705d]" },
    { label: "Present", value: metrics.present, note: "Attended on time", icon: "check", tint: "bg-[#eaf4ed] text-[#44815a]" },
    { label: "Absent / late", value: metrics.missed, note: "Needs a catch-up", icon: "clock", tint: "bg-[#fbf2e7] text-[#b1833f]" },
    { label: "Attendance", value: metrics.attendance, note: "Of all sessions", icon: "chart", tint: "bg-[#edf0f8] text-[#6979a1]" },
    { label: "Avg. rating", value: metrics.average, note: "Out of 5 stars", icon: "star", tint: "bg-[#f8f1e8] text-[#b58b4f]" }
  ];

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1280px] px-5 pb-12 pt-8 sm:px-8 sm:pt-12 lg:px-12">
      <header className="mb-8 flex flex-col justify-between gap-6 sm:mb-10 sm:items-start lg:flex-row lg:items-end">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#e4e9e3] bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-[#597360]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#70a47a]"></span>
            Your learning, in focus
          </div>
          <h1 className="font-display text-[2.4rem] font-bold leading-tight tracking-[-.055em] text-ink sm:text-[2.4rem] lg:text-[2.75rem]">Attendance Report</h1>
          <p className="mt-2 text-sm text-[#7d877f] sm:text-base">A little consistency goes a long way.</p>
        </div>
        <div className="flex flex-nowrap items-center gap-2.5">
          <button type="button" onClick={() => setSummaryVisible((visible) => !visible)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#e0e5df] bg-white px-4 text-sm font-semibold text-[#556159] shadow-sm transition hover:border-[#cbd6cc] hover:bg-[#fbfcfa]">
            <Icon name="chart" className="h-4 w-4" />
            {summaryVisible ? "Hide summary" : "Show summary"}
          </button>
          <button type="button" onClick={openCreateModal} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#356f50] px-4 text-sm font-semibold text-white shadow-[0_5px_12px_rgba(47,109,79,.16)] transition hover:bg-[#285c40] focus:outline-none focus:ring-4 focus:ring-[#dceadd]">
            <Icon name="plus" className="h-[18px] w-[18px]" />
            Add Session
          </button>
        </div>
      </header>

      {storageError && (
        <div role="alert" className="mb-5 rounded-xl border border-[#f0d7cf] bg-[#fff7f4] px-4 py-3 text-sm text-[#a34f43]">{storageError}</div>
      )}

      {summaryVisible && (
        <section aria-label="Attendance summary" className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {metricCards.map((metric) => (
            <article key={metric.label} className="rounded-2xl border border-[#e8ebe6] bg-white p-4 shadow-[0_3px_14px_rgba(42,57,45,.025)] sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#78837a] sm:text-[13px]">{metric.label}</p>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${metric.tint}`}><Icon name={metric.icon} className="h-4 w-4" /></span>
              </div>
              <p className="font-display text-[1.75rem] font-bold leading-none tracking-[-.04em] text-ink sm:text-[2rem]">{metric.value}</p>
              <p className="mt-2.5 text-[11px] text-[#9aa29b] sm:text-xs">{metric.note}</p>
            </article>
          ))}
        </section>
      )}

      <section className="overflow-hidden rounded-[20px] border border-[#e5e9e3] bg-white shadow-[0_6px_26px_rgba(42,57,45,.035)]">
        <div className="flex flex-col gap-5 border-b border-[#edf0ec] px-5 py-5 sm:px-7 sm:py-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold tracking-[-.025em] text-ink">Session history</h2>
            <p className="mt-1 text-sm text-[#89928b]">Review and manage your class sessions.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <label className="flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-[#7d877f] sm:w-[155px]">
              From
              <span className="relative">
                <input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} aria-label="Filter from date" className="filter-input h-10 w-full rounded-lg border border-[#e4e8e2] bg-white px-3 pr-2 text-xs font-medium text-[#445047] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]" />
              </span>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-[#7d877f] sm:w-[155px]">
              To
              <span className="relative">
                <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} aria-label="Filter to date" className="filter-input h-10 w-full rounded-lg border border-[#e4e8e2] bg-white px-3 pr-2 text-xs font-medium text-[#445047] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]" />
              </span>
            </label>
            <label className="col-span-2 flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-[#7d877f] sm:w-[145px]">
              Status
              <span className="relative">
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status" className="h-10 w-full appearance-none rounded-lg border border-[#e4e8e2] bg-white px-3 pr-9 text-xs font-medium text-[#445047] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]">
                  <option>All</option><option>Present</option><option>Absent</option><option>Late</option>
                </select>
                <Icon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#909a92]" />
              </span>
            </label>
            <button type="button" onClick={resetFilters} className="col-span-2 h-10 whitespace-nowrap rounded-lg px-2 text-xs font-semibold text-[#587360] transition hover:bg-[#f3f7f3] sm:mb-0.5 sm:px-3">Reset filters</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="bg-[#fafbf9] text-[10px] font-bold uppercase tracking-[.12em] text-[#9aa29b]">
                <th scope="col" className="px-7 py-3.5">Date</th>
                <th scope="col" className="px-5 py-3.5">Session / subject</th>
                <th scope="col" className="px-5 py-3.5">Status</th>
                <th scope="col" className="px-5 py-3.5">Rating</th>
                <th scope="col" className="px-7 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2ef]">
              {visibleSessions.map((session) => (
                <tr key={session.id} className="group transition hover:bg-[#fcfdfb]">
                  <td className="whitespace-nowrap px-7 py-[18px] text-[13px] font-medium text-[#647067]">{formatDate(session.date)}</td>
                  <td className="px-5 py-[18px]">
                    <span className="block max-w-[310px] truncate text-sm font-semibold text-[#354139]">{session.subject}</span>
                  </td>
                  <td className="px-5 py-[18px]">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusStyles[session.status]}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75"></span>{session.status}
                    </span>
                  </td>
                  <td className="px-5 py-[18px]"><Rating value={session.rating} compact /></td>
                  <td className="px-7 py-[18px]">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => openEditModal(session)} aria-label={`Edit ${session.subject}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#829087] transition hover:bg-[#eef4ef] hover:text-[#356f50] focus:outline-none focus:ring-2 focus:ring-[#dceadd]">
                        <Icon name="edit" className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => deleteSession(session.id)} aria-label={`Delete ${session.subject}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a7a1] transition hover:bg-[#fbefed] hover:text-[#b05d50] focus:outline-none focus:ring-2 focus:ring-[#f2ded9]">
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleSessions.length === 0 && (
            <div className="px-5 py-16 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0f4f0] text-[#6e8a73]"><Icon name="calendar" className="h-5 w-5" /></span>
              <p className="text-sm font-semibold text-[#4c594f]">{sessions.length ? "No sessions match these filters" : "No sessions yet"}</p>
              <p className="mt-1 text-xs text-[#929b93]">{sessions.length ? "Try changing the date range or status." : "Add your first session to start tracking attendance."}</p>
              {sessions.length === 0 && <button type="button" onClick={openCreateModal} className="mt-4 text-xs font-bold text-[#356f50] hover:underline">Add a session</button>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#edf0ec] bg-[#fdfdfc] px-5 py-3.5 text-xs text-[#929b93] sm:px-7">
          <span>Showing <strong className="font-semibold text-[#667168]">{visibleSessions.length}</strong> of <strong className="font-semibold text-[#667168]">{sessions.length}</strong> sessions</span>
          <span className="hidden sm:inline">Saved automatically in this browser</span>
        </div>
      </section>

      <footer className="mt-6 text-center text-xs text-[#a0a8a1]">Your progress, one session at a time.</footer>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1d2821]/35 px-4 py-8 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="modal-title" className="my-auto w-full max-w-[480px] rounded-[22px] border border-white/70 bg-white p-6 shadow-[0_24px_80px_rgba(23,37,27,.2)] sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf5ee] text-[#477552]"><Icon name={editingId ? "edit" : "plus"} className="h-[18px] w-[18px]" /></div>
                <h2 id="modal-title" className="font-display text-xl font-bold tracking-[-.03em] text-ink">{editingId ? "Edit session" : "Add a session"}</h2>
                <p className="mt-1 text-sm text-[#89928b]">{editingId ? "Update the details for this session." : "Add a class to your attendance history."}</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8b958d] transition hover:bg-[#f2f4f1] hover:text-[#455149]"><Icon name="close" className="h-[18px] w-[18px]" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-xs font-semibold text-[#59655c]">
                Date
                <input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="modal-input mt-1.5 h-11 w-full rounded-xl border border-[#e2e7e1] bg-white px-3.5 text-sm font-medium text-[#465249] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]" />
              </label>
              <label className="block text-xs font-semibold text-[#59655c]">
                Session / subject name
                <input required type="text" maxLength="100" placeholder="e.g. Introduction to biology" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} className="modal-input mt-1.5 h-11 w-full rounded-xl border border-[#e2e7e1] bg-white px-3.5 text-sm font-medium text-[#465249] outline-none transition placeholder:font-normal placeholder:text-[#b0b7b1] focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-[#59655c]">
                  Status
                  <span className="relative mt-1.5 block">
                    <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="h-11 w-full appearance-none rounded-xl border border-[#e2e7e1] bg-white px-3.5 pr-9 text-sm font-medium text-[#465249] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]">
                      <option>Present</option><option>Absent</option><option>Late</option>
                    </select>
                    <Icon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f9991]" />
                  </span>
                </label>
                <label className="block text-xs font-semibold text-[#59655c]">
                  Rating <span className="font-normal text-[#98a099]">(1–5)</span>
                  <input required type="number" min="1" max="5" step="1" value={form.rating} onChange={(event) => setForm({ ...form, rating: event.target.value })} className="modal-input mt-1.5 h-11 w-full rounded-xl border border-[#e2e7e1] bg-white px-3.5 text-sm font-medium text-[#465249] outline-none transition focus:border-[#83a58b] focus:ring-2 focus:ring-[#e5f0e6]" />
                </label>
              </div>
              <div className="flex flex-col-reverse gap-2 border-t border-[#edf0ec] pt-5 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setModalOpen(false)} className="h-11 rounded-xl border border-[#e2e7e1] px-5 text-sm font-semibold text-[#667168] transition hover:bg-[#f7f9f6]">Cancel</button>
                <button type="submit" className="h-11 rounded-xl bg-[#356f50] px-5 text-sm font-semibold text-white transition hover:bg-[#285c40] focus:outline-none focus:ring-4 focus:ring-[#dceadd]">{editingId ? "Save changes" : "Add Session"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<AttendanceApp />);
