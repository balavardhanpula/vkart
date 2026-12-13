import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, RefreshCw } from "lucide-react";
import axios from "../../axiosInstance";

const count = (n) => n.toLocaleString("en-IN");
const time = (ms) =>
  ms == null ? "—" : ms < 1000 ? Math.round(ms) + " ms" : (ms / 1000).toFixed(2) + " s";
function Timing({ label, data }) {
  return (
    <tr className="border-t border-stone-200">
      <th className="py-3 text-left font-medium" scope="row">
        {label}
      </th>
      <td>{time(data.median)}</td>
      <td>{time(data.p95)}</td>
      <td>{count(data.samples)}</td>
    </tr>
  );
}

export default function AssistantMetrics({ range }) {
  const days = parseInt(range, 10);
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["admin", "assistant-metrics", days],
    queryFn: async ({ signal }) =>
      (await axios.get("/api/ai/metrics", { params: { days }, signal })).data,
    retry: false,
    gcTime: 0,
  });
  return (
    <section
      aria-label="Ask VKart analytics"
      className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="rounded-2xl bg-[#304539] p-3 text-[#f5d3a6]">
          <Sparkles size={19} />
        </span>
        <div>
          <h2 className="font-editorial text-xl text-[#273c30]">Ask VKart</h2>
          <p className="text-xs text-stone-600">Assistant activity · Last {days} days</p>
        </div>
        <button
          className="ml-auto rounded-xl border p-2"
          aria-label="Refresh assistant metrics"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
        </button>
      </div>
      {isError ? (
        <p role="alert" className="mt-4 text-sm text-red-800">
          Couldn’t load assistant metrics. Try refreshing.
        </p>
      ) : data ? (
        <Summary data={data} />
      ) : (
        <p role="status">Loading metrics…</p>
      )}
    </section>
  );
}
function Summary({ data }) {
  const { usage: u, feedback, outcomes, failures } = data;
  const total = feedback.helpful + feedback.unhelpful;
  const share = total ? Math.round((100 * feedback.helpful) / total) : null;
  const tiles = [
    ["Gemini calls", count(u.calls), "Includes retries"],
    [
      "Reported tokens",
      u.reported ? count(u.input + u.output) : "—",
      u.reported + " of " + u.calls + " calls reported",
    ],
    [
      "Estimated cost",
      u.priced ? "$" + u.usd.toFixed(5) : "—",
      u.priced + " of " + u.calls + " calls priced",
    ],
    [
      "Helpful votes",
      total ? share + "%" : "—",
      feedback.helpful + " helpful · " + feedback.unhelpful + " unhelpful",
    ],
  ];
  return (
    <>
      <dl className="my-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map(([label, value, note]) => (
          <div key={label} className="rounded-2xl bg-[#f5f6f1] p-3 sm:p-4">
            <dt className="text-xs font-medium text-stone-600">{label}</dt>
            <dd className="my-1 break-words text-xl font-semibold tabular-nums text-[#273c30]">
              {value}
            </dd>
            <dd className="text-xs text-stone-600">{note}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <table className="w-full text-right text-xs tabular-nums sm:text-sm">
            <caption className="pb-3 text-left font-semibold">Response time</caption>
            <thead className="text-xs text-stone-600">
              <tr>
                <th className="text-left">Stage</th>
                <th>Median</th>
                <th>p95</th>
                <th>Samples</th>
              </tr>
            </thead>
            <tbody>
              <Timing label="First cards" data={data.first} />
              <Timing label="Full answer" data={data.complete} />
            </tbody>
          </table>
          <p className="text-xs text-stone-600">
            Server timings include the wait between search and ranking.
          </p>
        </div>
        <div className="space-y-3 text-sm">
          <h3 className="font-semibold">Search outcomes</h3>
          <div className="flex flex-wrap gap-2">
            {[
              ["No match", "no_match"],
              ["Partial", "incomplete"],
              ["Unavailable", "unavailable"],
              ["Unranked", "unranked"],
              ["Stopped", "cancelled"],
            ].map(([label, key]) => (
              <span className="rounded-lg border px-2 py-1 text-xs" key={key}>
                {label} <strong>{outcomes[key] || 0}</strong>
              </span>
            ))}
          </div>
          <h3 className="font-semibold">Failures by stage</h3>
          {Object.keys(failures).length ? (
            <div className="flex flex-wrap gap-2">
              {Object.entries(failures).map(([stage, n]) => (
                <span
                  key={stage}
                  className="rounded-lg bg-amber-50 px-2 py-1 text-xs capitalize text-amber-900"
                >
                  {stage} · {n}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-600">No stage failures recorded.</p>
          )}
        </div>
      </div>
    </>
  );
}
