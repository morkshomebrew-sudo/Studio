import { Link, useLocation, useParams } from "react-router-dom";
import "./ProjectNav.css";

const TABS = [
  { key: "overview", label: "Overview", to: (id: string) => `/project/${id}` },
  { key: "write", label: "Manuscript", to: (id: string) => `/project/${id}/write` },
  { key: "voices", label: "Characters", to: (id: string) => `/project/${id}/voices` },
  { key: "audiobook", label: "Audiobook", to: (id: string) => `/project/${id}/audiobook` },
  { key: "publish", label: "Publish", to: (id: string) => `/project/${id}/publish` },
];

/** Which tab is active, based on the current path — not exact match, since
 * sub-routes (e.g. /project/:id/chapter/:chapterId) should still highlight
 * "Manuscript". */
function activeTabKey(pathname: string, projectId: string): string {
  if (pathname === `/project/${projectId}`) return "overview";
  if (pathname.includes("/write") || pathname.includes("/chapter/")) return "write";
  if (pathname.includes("/voice") || pathname.includes("/record/")) return "voices";
  if (pathname.includes("/audiobook")) return "audiobook";
  if (pathname.includes("/publish")) return "publish";
  return "";
}

export default function ProjectNav({ title }: { title: string }) {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  if (!projectId) return null;
  const active = activeTabKey(location.pathname, projectId);

  return (
    <header className="pnav">
      <div className="pnav-top">
        <Link to="/" className="btn-quiet btn pnav-back">
          ← Projects
        </Link>
        <h1 className="pnav-title">{title}</h1>
      </div>
      <nav className="pnav-tabs">
        {TABS.map((tab) => (
          <Link key={tab.key} to={tab.to(projectId)} className={`pnav-tab ${active === tab.key ? "active" : ""}`}>
            {tab.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
