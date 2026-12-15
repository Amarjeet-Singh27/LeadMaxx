import { Form, Table, Load, call, type Data } from "./ui";
type Version = {
  id: string;
  at: string;
  settings: { weights: number[]; threshold: number };
  report: string;
};
type Agents = { rows: Data[]; scopes: string[] };
type CRM = { mode: string; leads: Data[]; rows: Data[] };
export function Action({ path }: { path: string }) {
  return (
    <Load<Agents | CRM | Version[] | Data[]> path={path}>
      {(d) => {
        if ("scopes" in d)
          return (
            <>
              <section>
                <h2>Register agent</h2>
                <p>
                  Choose scopes separated by commas. Copy the key once and store
                  it securely.
                </p>
                <Form
                  fields={{
                    name: "",
                    days: 30,
                    scopes: "leads:read,scores:read",
                  }}
                  submit={(v) =>
                    call("agents", {
                      ...v,
                      scopes: v.scopes.split(",").map((s: string) => s.trim()),
                    })
                  }
                  label="Create key"
                >
                  {(r) => <pre>{String(r.key)}</pre>}
                </Form>
                <Table
                  rows={d.rows.map((r: Data) => ({
                    ...r,
                    action: r.revoked ? (
                      "Revoked"
                    ) : (
                      <Form
                        fields={{}}
                        label="Revoke"
                        submit={() =>
                          call("agents/" + r.id, undefined, "DELETE")
                        }
                      />
                    ),
                  }))}
                />
              </section>
              <section>
                <h2>Agent API explorer</h2>
                <p>
                  POST /api/v1/agents/auth/token with a JSON key. Send the
                  returned token as a Bearer header for 15 minutes.
                </p>
                <pre>
                  {
                    'curl -H "Authorization: Bearer $TOKEN" "$BASE/agent/leads?page=1"\nExample shape · {"total":1000,"page":1,"rows":[…]}'
                  }
                </pre>
                <Table
                  rows={[
                    "GET leads and leads/:id",
                    "GET scores",
                    "GET attribution",
                    "GET insights",
                    "POST what-if",
                    "GET budget-recommendations",
                    "POST crm/push",
                    "POST daily-update",
                    "GET skill",
                  ].map((route, i) => ({
                    route: route.replace(" ", " /api/v1/agent/"),
                    scope: d.scopes[i],
                  }))}
                />
                <h2>Streamable HTTP</h2>
                <p>
                  Connect an MCP client to{" "}
                  {location.protocol === "https:"
                    ? location.origin + "/mcp"
                    : "http://localhost:4101/mcp"}{" "}
                  using the same Bearer token. See mcp-server/mcp.json and
                  docs/mcp-setup.md.
                </p>
              </section>
            </>
          );
        if (Array.isArray(d) && path === "learning") {
          if (!d.length) return <p>No scoring settings yet.</p>;
          const versions = d as Version[];
          const v = versions[0],
            w = v.settings.weights;
          return (
            <>
              <section>
                <h2>Scoring rules</h2>
                <p>
                  Weights must total 100. Changing them rescores every lead.
                </p>
                <Form
                  key={v.id}
                  fields={{
                    fit: w[0],
                    authority: w[1],
                    engagement: w[2],
                    source: w[3],
                    threshold: v.settings.threshold,
                  }}
                  submit={(a) =>
                    call(path, {
                      settings: {
                        ...v.settings,
                        weights: [a.fit, a.authority, a.engagement, a.source],
                        threshold: a.threshold,
                      },
                    })
                  }
                  label="Save weights"
                />
                <Form
                  fields={{}}
                  submit={() => call(path, {})}
                  label="Learn from outcomes"
                />
                <pre>{v.report}</pre>
              </section>
              <section>
                <h2>Version history</h2>
                <Table
                  rows={versions.map((r) => ({
                    at: r.at,
                    version: r.id,
                    weights: r.settings.weights,
                    threshold: r.settings.threshold,
                    action: (
                      <Form
                        fields={{}}
                        label="Restore"
                        submit={() => call(path, { rollback: r.id })}
                      />
                    ),
                  }))}
                />
              </section>
            </>
          );
        }
        if ("mode" in d)
          return (
            <>
              <section>
                <h2>HubSpot · {d.mode}</h2>
                <Form
                  fields={{ action: ["verify", "pull"] }}
                  label="Run"
                  submit={(v) => call("crm/" + v.action, {})}
                >
                  {(r) => <pre>{JSON.stringify(r)}</pre>}
                </Form>
                {d.leads.length ? (
                  <Form
                    fields={{
                      qualified: d.leads.map(
                        (l: Data) =>
                          l.id +
                          " · " +
                          l.name +
                          " · " +
                          l.score +
                          " " +
                          (l.crm || ""),
                      ),
                    }}
                    label="Push qualified lead"
                    submit={(v) =>
                      call("crm/push", { id: v.qualified.split(" ")[0] })
                    }
                  >
                    {(r) => <pre>{JSON.stringify(r)}</pre>}
                  </Form>
                ) : (
                  "No qualified leads"
                )}
              </section>
              <section>
                <h2>Sync history</h2>
                <Table
                  rows={d.rows.map((r: Data) => ({
                    at: r.at,
                    action: r.type,
                    result: r.data,
                  }))}
                />
              </section>
            </>
          );
        return (
          <section>
            <Table rows={d} />
          </section>
        );
      }}
    </Load>
  );
}
