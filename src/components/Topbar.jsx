import React, { useEffect, useState } from "react";

const TABS = [
  { id: "entries", label: "Entries" },
  { id: "reports", label: "Reports" },
];

const normalizePath = (path = "/") => {
  const cleaned = String(path || "/").replace(/\/+$/, "");
  return cleaned || "/";
};

export default function Topbar({
  logoSrc,
  profileImage,
  userName = "Admin",
  subtitle = "",
  activeTab,
  onTabChange,
  entriesHref = "/",
  reportsHref = "/reports",
  useLinks = true,
  onProfileClick,
  rightContent,
}) {
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const normalizedPath = normalizePath(currentPath);
  const normalizedReports = normalizePath(reportsHref);
  const isReportsPath =
    normalizedPath === normalizedReports ||
    normalizedPath.startsWith(`${normalizedReports}/`) ||
    normalizedPath === "/report" ||
    normalizedPath.startsWith("/report/");

  const resolvedActiveTab = activeTab ?? (isReportsPath ? "reports" : "entries");

  const initials = userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const getTabHref = (tabId) =>
    tabId === "reports" ? reportsHref : entriesHref;

  const handleSelectTab = (event, tabId) => {
    const targetPath = getTabHref(tabId);

    if (onTabChange) {
      if (useLinks) event.preventDefault();
      onTabChange(tabId);
      return;
    }

    if (!useLinks && typeof window !== "undefined") {
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, "", targetPath);
        setCurrentPath(targetPath);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    }
  };

  const renderTabs = (className = "") => (
    <nav
      aria-label="Primary sections"
      role="tablist"
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-1 ${className}`}
    >
      {TABS.map((tab) => {
        const isActive = resolvedActiveTab === tab.id;
        const tabClasses = `rounded-md px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-1 ${
          isActive
            ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80"
            : "text-slate-600 hover:text-slate-900"
        }`;

        if (useLinks) {
          return (
            <a
              key={tab.id}
              href={getTabHref(tab.id)}
              role="tab"
              aria-selected={isActive}
              onClick={(e) => handleSelectTab(e, tab.id)}
              className={`${tabClasses} inline-flex items-center justify-center`}
            >
              {tab.label}
            </a>
          );
        }

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={(e) => handleSelectTab(e, tab.id)}
            className={tabClasses}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-[68px] w-full max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt="Laxmi Sri Arts & Jewellers"
              className="h-15 w-12 shrink-0 rounded-xl object-contain"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 ring-1 ring-amber-200">
              <svg
                viewBox="0 0 48 48"
                role="img"
                aria-label="Laxmisri brand mark"
                className="h-8 w-8"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M24 7.5c4.2 5.1 5.7 9.2 0 14.1-5.7-4.9-4.2-9 0-14.1Z"
                  fill="#D69A22"
                />
                <path
                  d="M10.2 17.2c6.6.2 10.4 2.1 11.8 8.9-7.1 1.3-10.5-1.8-11.8-8.9Z"
                  fill="#E7B64F"
                />
                <path
                  d="M37.8 17.2c-6.6.2-10.4 2.1-11.8 8.9 7.1 1.3 10.5-1.8 11.8-8.9Z"
                  fill="#E7B64F"
                />
                <path
                  d="M7.8 29.2c6.3-2.1 10.7-1.2 14.1 4.8-6.2 4.1-10.6 2.5-14.1-4.8Z"
                  fill="#C88719"
                />
                <path
                  d="M40.2 29.2c-6.3-2.1-10.7-1.2-14.1 4.8 6.2 4.1 10.6 2.5 14.1-4.8Z"
                  fill="#C88719"
                />
                <path
                  d="M13 39.2c6.5-1.4 12.5-1.4 22 0"
                  stroke="#9A6415"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="24" cy="27" r="3.2" fill="#9A6415" />
              </svg>
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-5 tracking-tight text-slate-900 sm:text-xl">
              Laxmi Sri Art & Jewellers
            </p>
            <p className="mt-1 hidden truncate text-[11px] font-medium tracking-wide text-slate-500 sm:block">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex">{renderTabs()}</div>

        <div className="flex shrink-0 items-center gap-3">
          {rightContent}
          <div className="hidden h-8 w-px bg-slate-200 sm:block" />

          <button
            type="button"
            onClick={onProfileClick}
            disabled={!onProfileClick}
            aria-label={`User profile: ${userName}`}
            className="flex items-center gap-2 rounded-full p-1.5 text-left transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 disabled:cursor-default"
          >
            {profileImage ? (
              <img
                src={profileImage}
                alt={`${userName} profile`}
                className="h-9 w-9 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                {initials || "A"}
              </span>
            )}
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-32 truncate text-sm font-semibold text-slate-800">
                {userName}
              </span>
              <span className="block text-[11px] text-slate-500">Account</span>
            </span>
            {onProfileClick && (
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                className="hidden h-4 w-4 text-slate-400 sm:block"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.09 1.03l-4.25 4.5a.75.75 0 0 1-1.09 0l-4.25-4.5a.75.75 0 0 1 .02-1.05Z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className="flex justify-center border-t border-slate-100 bg-white px-4 py-1.5 sm:hidden">
        {renderTabs("w-full grid grid-cols-2")}
      </div>
    </header>
  );
}