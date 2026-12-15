import type { analyze } from "../../backend/src/analytics";
import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import { Load, Table, Form, call, channels, money, type Data } from "./ui";
function Plot({ rows, metric }: { rows: Data[]; metric?: string }) {
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="#e8edf2" />
      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
      <YAxis
        width={65}
        fontSize={11}
        tickFormatter={(n) =>
          Intl.NumberFormat("en", { notation: "compact" }).format(n)
        }
        axisLine={false}
        tickLine={false}
      />
      <Tooltip />
      <Legend />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={270}>
      {metric ? (
        <BarChart data={rows}>
          {axes}
          <Bar
            isAnimationActive={false}
            dataKey={metric}
            fill="#078779"
            radius={[5, 5, 0, 0]}
          />
        </BarChart>
      ) : (
        <AreaChart data={rows}>
          {axes}
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="revenue"
            stroke="#078779"
            fill="#078779"
            fillOpacity={0.09}
            strokeWidth={3}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="spend"
            stroke="#e78835"
            fill="#e78835"
            fillOpacity={0.06}
            strokeWidth={2}
          />
        </AreaChart>
      )}
    </ResponsiveContainer>
  );
}
function Cards({ data }: { data: Record<string, string | number | null> }) {
  return (
    <div className="cards">
      {Object.entries(data).map(([k, v]) => (
        <section key={k}>
          <small>{k}</small>
          <h2>
            {v == null
              ? "—"
              : /spend|pipeline|revenue/i.test(k)
                ? money(Number(v))
                : v.toLocaleString("en-IN")}
          </h2>
        </section>
      ))}
    </div>
  );
}
export function Report({ path }: { path: string }) {
  const [model, set] = useState("linear"),
    [from, start] = useState("2025-01-01"),
    [to, end] = useState("2026-03-31");
  if (["planner", "budget", "studio"].includes(path))
    return (
      <section>
        <p>
          {path === "studio"
            ? "Try “Which campaign generated the highest ROI?”"
            : "Indicative estimates from historical performance. Saturation reduces returns. Revenue recovery excludes margin and is uncertain."}
        </p>
        <Form<
          Record<string, string | string[] | number>,
          {
            explanation: string;
            mode: string;
            metric?: string;
            kpis?: Record<string, number>;
            rows: Data[];
          }
        >
          fields={
            path === "studio"
              ? { prompt: "Compare Google Ads and LinkedIn Ads revenue" }
              : path === "planner"
                ? {
                    channel: channels,
                    amount: 1000000,
                    months: 3,
                    efficiency: 1,
                  }
                : { budget: 3000000, minPercent: 5, maxPercent: 50 }
          }
          label="Run analysis"
          submit={(d) => call(path, d)}
        >
          {(d) => (
            <>
              <h2>{d.explanation}</h2>
              <p>{d.mode}</p>
              {d.kpis && <Cards data={d.kpis} />}
              {d.metric && (
                <Plot
                  rows={d.rows}
                  metric={
                    d.metric === "revenue" && d.rows[0]?.spend != null
                      ? undefined
                      : d.metric
                  }
                />
              )}
              <Table rows={d.rows} />
            </>
          )}
        </Form>
      </section>
    );
  return (
    <>
      <div className="line">
        <label>
          Attribution
          <select value={model} onChange={(e) => set(e.target.value)}>
            <option value="linear">Linear multi-touch</option>
            <option value="first">First touch</option>
            <option value="last">Last touch</option>
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Through
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <Load<ReturnType<typeof analyze>>
        path={"attribution?" + new URLSearchParams({ model, from, to })}
      >
        {(d) =>
          path === "payback" ? (
            <section>
              <h2>Revenue recovery by spend cohort</h2>
              <p>
                Each row represents one month of investment. Green intensity
                tracks recovery. Profit is excluded.
              </p>
              <Table
                rows={d.cohorts.map(({ timeline: _timeline, ...r }) => ({
                  ...r,
                  ratio: (
                    <span
                      style={{
                        padding: 7,
                        background:
                          "rgba(11,166,134," +
                          Math.min(0.55, (r.ratio || 0) * 0.35) +
                          ")",
                      }}
                    >
                      {r.ratio}×
                    </span>
                  ),
                }))}
              />
              <h2>Recovery by cohort · cumulative %</h2>
              <Table
                rows={d.cohorts.map((c) => {
                  let balance = 0;
                  return {
                    cohort: c.month,
                    ...Object.fromEntries(
                      d.months.map((m) => {
                        balance = c.timeline[m.name] ?? balance;
                        const pct = Math.round((balance * 100) / c.spend);
                        return [
                          m.name,
                          m.name < c.month ? null : (
                            <span
                              style={{
                                display: "block",
                                padding: 6,
                                background:
                                  "rgba(11,166,134," +
                                  Math.min(0.55, pct * 0.004) +
                                  ")",
                              }}
                            >
                              {pct}%
                            </span>
                          ),
                        ];
                      }),
                    ),
                  };
                })}
              />
              <h2>Cumulative recovered revenue</h2>
              <Plot rows={d.recovery} metric="recovered" />
            </section>
          ) : (
            <>
              {path === "overview" && (
                <>
                  <Cards
                    data={{
                      "Marketing spend": d.total.spend,
                      "Unique leads": d.total.leads,
                      Qualified: d.total.good,
                      "Open pipeline": d.total.pipeline,
                      "Won revenue": d.total.revenue,
                      "Marketing ROI":
                        d.total.roi == null ? "—" : d.total.roi + "%",
                    }}
                  />
                  <div className="charts">
                    <section>
                      <h2>Revenue vs spend</h2>
                      <Plot rows={d.months} />
                    </section>
                    <section>
                      <h2>Lead funnel</h2>
                      {d.stages.map((s) => (
                        <div className="my-5" key={s.name}>
                          {s.name} · {s.leads}
                          <div className="track">
                            <div
                              style={{
                                width:
                                  (s.leads * 100) / (d.total.leads || 1) + "%",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                      <small>Distinct leads per stage can overlap</small>
                    </section>
                  </div>
                  <section>
                    <h2>Channel performance</h2>
                    <Table rows={d.channels} />
                  </section>
                </>
              )}
              <section>
                <h2>Financial insights</h2>
                {d.insights.slice(0, path === "overview" ? 3 : 100).map((s) => (
                  <div key={s.title} className="insight">
                    <b>{s.title}</b> · {s.severity} · {money(s.impact)}
                    <p>
                      {s.explanation} {s.action}
                    </p>
                    <small>{s.at}</small>
                  </div>
                ))}
                {!d.insights.length && "No shortfalls detected."}
              </section>
              {path === "overview" &&
                (["campaigns", "industries", "stages"] as const).map((k) => (
                  <section key={k}>
                    <h2 className="capitalize">{k}</h2>
                    <Table rows={d[k]} />
                  </section>
                ))}
            </>
          )
        }
      </Load>
    </>
  );
}
