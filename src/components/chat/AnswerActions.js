import React, { useState } from "react";
import { RefreshCw, ThumbsUp, ThumbsDown, X, Pencil } from "lucide-react";
import { formatINR } from "../../utils/format";

export function SearchFilters({ search, busy, onPrompt }) {
  const [editing, setEditing] = useState(false);
  if (!search) return null;
  const { minPrice, maxPrice } = search;
  const budget = [
    minPrice != null && "From " + formatINR(minPrice),
    maxPrice != null && "Up to " + formatINR(maxPrice),
  ]
    .filter(Boolean)
    .join(" · ");
  const chips = [
    ["brand", search.brand || search.preferredBrand],
    ["colour", search.color],
    ["size", search.size && "Size " + search.size],
    ["storage", search.storageGB && search.storageGB + " GB"],
    ["RAM", search.minRamGB && search.minRamGB + " GB RAM"],
    ["5G", search.is5G && "5G"],
    ["battery", search.minBatteryMah && search.minBatteryMah + " mAh"],
    ["wireless charging", search.wirelessCharging && "Wireless charging"],
    ["noise cancellation", search.anc && "ANC"],
  ];
  const chip =
    "inline-flex items-center gap-1.5 rounded-full border border-[#c5cbbd] bg-[#edf1e8] px-3 py-2 text-xs font-semibold text-[#344634] hover:bg-[#dce5d6] disabled:opacity-60";
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Search filters">
      <button
        className={chip}
        onClick={() => setEditing(!editing)}
        aria-expanded={editing}
        aria-label="Edit budget"
      >
        <Pencil size={12} />
        {budget || "Set budget"}
      </button>
      {[["budget", budget && "Any price"], ...chips].map(([key, label]) =>
        label ? (
          <button
            className={chip}
            key={key}
            disabled={busy}
            aria-label={"Remove " + key + " filter"}
            onClick={() => onPrompt("Remove " + key + " filter")}
          >
            {label}
            {key !== "budget" && <X size={13} />}
          </button>
        ) : null
      )}
      {editing && (
        <form
          className="flex w-full gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) {
              onPrompt("Set budget to ₹" + e.currentTarget.elements.cap.value);
              setEditing(false);
            }
          }}
        >
          <input
            className="min-w-0 flex-1 rounded-xl border border-stone-300 p-2"
            type="number"
            inputMode="numeric"
            name="cap"
            aria-label="Maximum price in rupees"
            placeholder="Maximum price (₹)"
            required
            min={minPrice || 1}
            max="10000000"
            defaultValue={maxPrice ?? ""}
          />
          <button className="rounded-xl bg-[#344634] px-4 text-sm text-white" disabled={busy}>
            Apply
          </button>
        </form>
      )}
    </div>
  );
}

export function AnswerActions({ message, current, onVote, onRetry, busy }) {
  const [state, setState] = useState("");
  const { receipt, rated, replay, id } = message;
  async function submit(helpful) {
    if (state === "sending" || rated) return;
    setState("sending");
    try {
      await onVote(id, receipt, helpful);
      setState("");
    } catch {
      setState("failed");
    }
  }
  if (!receipt && !(current && replay)) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs text-[#514a43]">
      {receipt &&
        (rated ? (
          <span role="status">Thanks for your feedback</span>
        ) : (
          <>
            <span>Helpful?</span>
            {[
              [true, ThumbsUp],
              [false, ThumbsDown],
            ].map(([yes, Icon]) => (
              <button
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5"
                key={String(yes)}
                disabled={state === "sending"}
                aria-label={yes ? "Helpful" : "Not helpful"}
                onClick={() => submit(yes)}
              >
                <Icon size={16} />
              </button>
            ))}
            {state === "failed" && <span role="alert">Couldn’t save. Try again.</span>}
          </>
        ))}
      {current && replay && (
        <button
          disabled={busy}
          onClick={onRetry}
          className="ml-auto flex items-center gap-1.5 rounded-xl px-2 py-2 font-semibold hover:bg-black/5"
        >
          <RefreshCw size={14} />
          Regenerate
        </button>
      )}
    </div>
  );
}
