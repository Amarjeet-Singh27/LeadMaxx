import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  Load,
  Form,
  Table,
  call,
  save,
  session,
  channels,
  type Data,
} from "./ui";
type Touch = {
  at: string;
  campaign: { name: string; channel: string; stage: string; kind: string };
};
type Lead = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string | null;
  industry: string;
  title: string;
  size: number | null;
  profile: string;
  status: string;
  owner?: { name: string };
  score: number;
  good: boolean;
  at: string;
  touches: Touch[];
  reasons: {
    points: number[];
    negative: string[];
    positive: string[];
    version: string;
    scored: string;
  };
};
const statuses = ["New", "Qualified", "Contacted", "Rejected", "Opportunity"];
export function Leads({ id }: { id?: string }) {
  const [filters, set] = useState<Record<string, string | number>>({ page: 1 });
  const query = new URLSearchParams(
    Object.entries(filters).map(([k, v]) => [k, String(v)]),
  ).toString();
  const rep = session().role === "Rep";
  if (id)
    return (
      <Load<Lead> path={"leads/" + id}>
        {(l) => (
          <>
            <Link to="/leads">← All leads</Link>
            <section>
              <h2>
                {l.name} · {l.company}
              </h2>
              <p>
                {l.title} · {l.industry} · {l.size || "Unknown"} staff ·{" "}
                {l.email.split("@")[1]} · {l.profile}
              </p>
              <p>
                {l.email} · {l.phone} · {l.owner?.name || "Unassigned"} ·{" "}
                {l.status}
              </p>
              <Form
                fields={{
                  status: [l.status, ...statuses.filter((x) => x !== l.status)],
                }}
                label="Update status"
                submit={(d) => call("leads/" + id, d, "PATCH")}
              />
              {!rep && (
                <Load path="owners">
                  {(owners) => (
                    <Form
                      fields={{
                        owner: owners.map((o: Data) => o.name + " · " + o.id),
                      }}
                      label="Assign"
                      submit={(d) =>
                        call(
                          "leads/" + id,
                          { ownerId: d.owner.split(" · ").pop() },
                          "PATCH",
                        )
                      }
                    />
                  )}
                </Load>
              )}
            </section>
            <section>
              <h2>
                Score {l.score} / 100 · {l.good ? "Good" : "Below threshold"}
              </h2>
              <p>
                Fit, authority, engagement and source points —{" "}
                {l.reasons.points.join(" / ")}
              </p>
              <p>Strengths · {l.reasons.positive.join(", ") || "None"}</p>
              <p>Gaps · {l.reasons.negative.join(", ") || "None"}</p>
              <small>
                {l.reasons.version} · {l.reasons.scored}
              </small>
            </section>
            <section>
              <h2>Marketing history</h2>
              <Table
                rows={l.touches.map((t) => ({
                  date: t.at.slice(0, 10),
                  campaign: t.campaign.name,
                  stage: t.campaign.stage,
                  class: t.campaign.kind,
                }))}
              />
            </section>
          </>
        )}
      </Load>
    );
  function change(k: string, v: string) {
    const d = { ...filters, [k]: v, page: 1 };
    if (!v) delete (d as Data)[k];
    set(d);
  }
  return (
    <section>
      <div className="line">
        <input
          aria-label="Search leads"
          placeholder="Search people or companies"
          onChange={(e) => change("search", e.target.value)}
        />
        {Object.entries({
          channel: ["", ...channels],
          status: ["", ...statuses],
          stage: ["", "TOFU", "MOFU", "BOFU"],
          sort: ["score", "at", "name"],
        }).map(([k, options]) => (
          <select
            aria-label={k}
            key={k}
            onChange={(e) => change(k, e.target.value)}
          >
            {options.map((v) => (
              <option key={v} value={v}>
                {v || "All " + k}
              </option>
            ))}
          </select>
        ))}
        {!rep && (
          <Button
            onClick={() =>
              call("export?" + query, undefined, "GET", "leads.xlsx").catch(
                alert,
              )
            }
          >
            Export Excel
          </Button>
        )}
      </div>
      <Load<{ rows: Lead[]; total: number; page: number }>
        path={"leads?" + query}
      >
        {(d) => (
          <>
            <Table
              rows={d.rows.map((l) => ({
                name: <Link to={"/leads/" + l.id}>{l.name}</Link>,
                company: l.company,
                score: <b>{l.score}</b>,
                status: l.status,
                owner: l.owner?.name,
                source: [
                  ...new Set(l.touches.map((t) => t.campaign.channel)),
                ].join(", "),
                stage: [
                  ...new Set(l.touches.map((t) => t.campaign.stage)),
                ].join(", "),
                created: l.at.slice(0, 10),
              }))}
            />
            <div className="line">
              {d.total} leads · Page {d.page}
              <Button
                variant="outline"
                disabled={d.page === 1}
                onClick={() => set({ ...filters, page: d.page - 1 })}
              >
                Previous
              </Button>
              <Button
                disabled={d.page * 20 >= d.total}
                onClick={() => set({ ...filters, page: d.page + 1 })}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </Load>
    </section>
  );
}
export function Imports() {
  const [payload, set] = useState<FormData>();
  const [summary, show] = useState<{
    count: number;
    invalid: number;
    results: Data[];
  }>();
  async function send(form: FormData, commit: boolean) {
    form.set("commit", String(commit));
    show(undefined);
    set(undefined);
    const r = await call("imports", form);
    show(r);
    if (!commit) set(form);
  }
  return (
    <>
      <section>
        <h2>Sample connectors</h2>
        <p>
          Preview a local file for the selected source. No live ad accounts are
          connected.
        </p>
        <Form
          fields={{ source: channels }}
          label="Preview sync"
          submit={(d) => {
            const f = new FormData();
            f.set("source", d.source);
            f.set("kind", "leads");
            return send(f, false);
          }}
        >
          {() => null}
        </Form>
        <h2>Upload CSV or Excel</h2>
        <Form
          fields={{ kind: ["leads", "spend", "outcomes"], file: "file" }}
          label="Preview upload"
          submit={(d) => {
            const f = new FormData();
            f.set("file", d.file);
            f.set("kind", d.kind);
            return send(f, false);
          }}
        >
          {() => null}
        </Form>
        <div className="line">
          {[
            "sample-leads.xlsx",
            "offline-spend.xlsx",
            "offline-events.xlsx",
            "duplicate-leads.csv",
            "invalid-leads.csv",
            "deal-outcomes.csv",
          ].map((f) => (
            <button
              key={f}
              onClick={() =>
                call("samples/" + f, undefined, "GET", f).catch(alert)
              }
            >
              {f}
            </button>
          ))}
        </div>
      </section>
      {summary && (
        <section>
          <h2>
            {payload ? "Preview" : "Import completed"} · {summary.count} rows ·{" "}
            {summary.invalid} invalid
          </h2>
          <Table rows={summary.results} />
          <div className="line">
            {payload && (
              <Form
                fields={{}}
                label="Confirm valid rows"
                submit={() => send(payload, true)}
              />
            )}
            <Button
              variant="outline"
              onClick={() =>
                save(
                  new Blob([
                    JSON.stringify(
                      summary.results.filter((r: Data) => r.detail),
                    ),
                  ]),
                  "errors.json",
                )
              }
            >
              Download errors
            </Button>
          </div>
        </section>
      )}
      <section>
        <h2>Sync history</h2>
        <Load<{ at: string; type: string; data: Data }[]> path="history">
          {(rows) => (
            <Table
              rows={rows.map((r) => ({
                at: r.at,
                source: r.data.source,
                status: r.type,
                count: r.data.count,
                invalid: r.data.invalid,
              }))}
            />
          )}
        </Load>
      </section>
    </>
  );
}
export function Campaigns() {
  return (
    <section>
      <h2>Create or retag by name</h2>
      <Form
        fields={{
          name: "",
          channel: channels,
          stage: ["TOFU", "MOFU", "BOFU"],
          kind: ["ATL", "BTL", "TTL"],
        }}
        label="Save campaign"
        submit={(d) => call("campaigns", d)}
      />
      <Load path="campaigns">
        {(rows) => (
          <Table
            rows={rows.map(({ name, channel, stage, kind }: Data) => ({
              name,
              channel,
              stage,
              kind,
            }))}
          />
        )}
      </Load>
    </section>
  );
}
