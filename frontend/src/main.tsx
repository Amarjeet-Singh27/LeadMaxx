import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import {
  ChartNoAxesCombined,
  LayoutGrid,
  Users,
  Plug,
  Target,
  Lightbulb,
  Sparkles,
  Timer,
  Calculator,
  ChartPie,
  Handshake,
  Cloud,
  Bot,
  Brain,
  ScrollText,
  LogOut,
  Menu,
} from "lucide-react";
import { Button, call, session, client, credentials } from "./ui";
import { Leads, Campaigns, Imports } from "./leads";
import { Report } from "./report";
import { Action } from "./action";
import "./style.css";
const pages = [
  ["overview", "Executive overview", LayoutGrid],
  ["leads", "Unified leads", Users],
  ["sources", "Connections & imports", Plug],
  ["campaigns", "Campaigns", Target],
  ["insights", "Insights", Lightbulb],
  ["studio", "Prompt studio", Sparkles],
  ["payback", "Spend payback", Timer],
  ["planner", "Investment planner", Calculator],
  ["budget", "Budget allocation", ChartPie],
  ["team", "Sales team", Handshake],
  ["crm", "CRM integration", Cloud],
  ["agents", "Agents & MCP", Bot],
  ["learning", "Learning & settings", Brain],
  ["audit", "Audit log", ScrollText],
] as const;
const logo = (
  <strong>
    <ChartNoAxesCombined />
    LeadMaxx
  </strong>
);
function Login() {
  const { register, handleSubmit } = useForm({
    defaultValues: { email: "", password: "" },
  });
  const [error, set] = useState("");
  return (
    <div className="login">
      <section>
        {logo}
        <h1>Welcome back</h1>
        <p>Sign in to your revenue workspace</p>
        <form
          onSubmit={handleSubmit(async (data) => {
            try {
              sessionStorage.session = JSON.stringify(
                await call("login", credentials.parse(data)),
              );
              location.assign("/");
            } catch {
              set("Check your email, password and API connection.");
            }
          })}
        >
          <label>
            Email
            <input type="email" {...register("email")} required />
          </label>
          <label>
            Password
            <input {...register("password")} type="password" required />
          </label>
          <Button>Sign in</Button>
        </form>
        <p role="alert">{error}</p>
        <small>Astar Technologies · Fictional demo</small>
      </section>
    </div>
  );
}
function Workspace() {
  const [, path, id] = useLocation().pathname.split("/");
  const [open, toggle] = useState(false);
  const a = session();
  if (!a.token) return <Login />;
  const allowed = pages.filter(
    ([p], i) =>
      a.role === "CRO" ||
      (a.role === "Ops" ? i < 5 : ["leads", "team"].includes(p)),
  );
  const page = allowed.find(([p]) => p === path);
  if (!page) return <Navigate replace to={"/" + allowed[0][0]} />;
  return (
    <>
      <aside className={open ? "open" : ""}>
        {logo}
        <small>Revenue workspace</small>
        <nav>
          {allowed.map(([p, name, Icon]) => (
            <NavLink onClick={() => toggle(false)} key={p} to={"/" + p}>
              <Icon size={17} />
              {name}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={() => {
            sessionStorage.removeItem("session");
            location.assign("/");
          }}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <button
            aria-label="Toggle navigation"
            aria-expanded={open}
            className="mobile"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
          {a.org}
          <em>Fictional data</em>
          <span className="ml-auto">
            {a.name === a.role ? a.role : a.name + " · " + a.role}
          </span>
        </header>
        <article key={path}>
          <h1>{id ? "Lead details" : page[1]}</h1>
          {path === "leads" ? (
            <Leads id={id} />
          ) : path === "sources" ? (
            <Imports />
          ) : path === "campaigns" ? (
            <Campaigns />
          ) : ["team", "crm", "agents", "audit", "learning"].includes(path) ? (
            <Action path={path} />
          ) : (
            <Report path={path} />
          )}
        </article>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Workspace />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
