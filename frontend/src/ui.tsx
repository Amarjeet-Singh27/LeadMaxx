import React, { useState } from "react";
import { cva } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { useQuery, QueryClient } from "@tanstack/react-query";
import { z } from "zod";
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium",
  {
    variants: { variant: { default: "primary", outline: "secondary" } },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  asChild,
  variant,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: "outline" | "default";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={buttonVariants({ variant })} {...props} />;
}
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30000 } },
});
export const session = () =>
  JSON.parse(sessionStorage.session || "{}") as {
    token: string;
    role: string;
    name: string;
    org: string;
  };
export const channels = [
  "Meta Ads",
  "Google Ads",
  "LinkedIn Ads",
  "Website forms",
  "Offline events",
];
export const money = (v: number) =>
  "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
export async function call(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  filename?: string,
) {
  const file = body instanceof FormData;
  const r = await fetch("/api/v1/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + session().token,
      ...(!file && body ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  if (r.status === 401 && session().token) {
    sessionStorage.removeItem("session");
    location.reload();
  }
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Request failed (" + r.status + ")",
    );
  if (filename) return save(await r.blob(), filename);
  return r.json();
}
export function save(data: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export type Data = Record<string, unknown>;
export function Load<T = Data[]>({
  path,
  children,
}: {
  path: string;
  children: (d: T) => React.ReactNode;
}) {
  const q = useQuery<T>({ queryKey: [path], queryFn: () => call(path) });
  return q.error ? (
    <p role="alert">{q.error.message}</p>
  ) : q.isPending ? (
    <p>Loading…</p>
  ) : (
    children(q.data)
  );
}
export function Table({ rows }: { rows: Data[] }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {Object.keys(rows[0]).map((k) => (
              <th key={k}>{k.replace(/([a-z])([A-Z])/g, "$1 $2")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {Object.entries(r).map(([k, v]) => (
                <td key={k}>
                  {v == null
                    ? "—"
                    : React.isValidElement(v)
                      ? v
                      : typeof v === "object"
                        ? JSON.stringify(v)
                        : typeof v === "number" &&
                            /spend|revenue|cost|amount|pipeline|cpl|budget|allocation|impactINR|recovered|remaining|averageDeal|cac/i.test(
                              k,
                            )
                          ? money(v)
                          : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No records in this view.</p>
  );
}
type Fields = Record<string, string | string[] | number>;
type Input<F extends Fields> = {
  [K in keyof F]: F[K] extends number
    ? number
    : K extends "file"
      ? File
      : string;
};
export function Form<F extends Fields, R = Data>({
  fields,
  submit,
  label,
  children,
}: {
  fields: F;
  submit: (d: Input<F>) => Promise<unknown>;
  label: string;
  children?: (d: R) => React.ReactNode;
}) {
  const [state, set] = useState<{
    busy?: boolean;
    error?: string;
    done?: boolean;
    result?: unknown;
  }>({});
  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const entries = new FormData(e.currentTarget);
          set({ busy: true });
          try {
            const input = Object.fromEntries(
              Object.entries(fields).map(([k, v]) => [
                k,
                typeof v === "number" ? Number(entries.get(k)) : entries.get(k),
              ]),
            );
            const result = await submit(input as Input<F>);
            set({ result, done: true });
            client.invalidateQueries();
          } catch (e) {
            set({ error: String(e) });
          }
        }}
      >
        {Object.entries(fields).map(([k, v]) => (
          <label key={k}>
            {k}
            {Array.isArray(v) ? (
              <select name={k}>
                {v.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              <input
                required
                name={k}
                type={
                  typeof v === "number"
                    ? "number"
                    : v === "file"
                      ? "file"
                      : "text"
                }
                step={typeof v === "number" ? "any" : undefined}
                defaultValue={v === "file" ? undefined : v}
                accept={v === "file" ? ".xlsx,.csv" : undefined}
              />
            )}
          </label>
        ))}
        <Button disabled={state.busy}>{state.busy ? "Working…" : label}</Button>
      </form>
      {state.error && <p role="alert">{state.error}</p>}
      {state.done &&
        (children ? children(state.result as R) : <p role="status">Saved</p>)}
    </>
  );
}
export const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
