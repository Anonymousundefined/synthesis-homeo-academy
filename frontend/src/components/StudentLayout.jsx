const NAV_ITEMS = [
  {
    id: "home",
    label: "Home",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
      </svg>
    ),
  },
  {
    id: "batches",
    label: "Batches",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="6" rx="1.5" />
        <rect x="3" y="14" width="18" height="6" rx="1.5" />
      </svg>
    ),
  },
  {
    id: "classroom",
    label: "Classroom",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4" width="19" height="14" rx="2" />
        <polygon points="10 8.5 15.5 11 10 13.5 10 8.5" fill="currentColor" stroke="none" />
        <path d="M8 21h8" />
      </svg>
    ),
  },
  {
    id: "explore",
    label: "Explore",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    ),
  },
  {
    id: "profile",
    label: "Profile",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </svg>
    ),
  },
];

export default function StudentLayout({
  enrolledCount,
  activeSection,
  onSelectSection,
  children,
}) {
  return (
    <div className="student-topnav-shell">
      <header className="unified-navbar" aria-label="Student Top Navigation">
        <button
          type="button"
          className="nav-brand-btn"
          onClick={() => onSelectSection("home")}
        >
          <span className="logo-badge">SH</span>
          <div className="nav-brand-text">
            <span className="nav-brand-title">Synthesis Homeo Academy</span>
            <span className="nav-brand-tagline">Homeopathy Learning Portal</span>
          </div>
        </button>

        <nav className="nav-icon-group">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-icon-tab ${isActive ? "nav-icon-tab-active" : ""}`}
                onClick={() => onSelectSection(item.id)}
              >
                <span className="nav-svg-wrap">
                  {item.svg}
                  {item.id === "batches" && enrolledCount > 0 && (
                    <span className="nav-dot-badge">{enrolledCount}</span>
                  )}
                </span>
                <span className="nav-tiny-label">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="student-topnav-main">{children}</main>
    </div>
  );
}
