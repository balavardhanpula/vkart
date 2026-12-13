import React from "react";

export default function PickDetails({ advice, position, category, onRelated, busy }) {
  if (!advice) return null;
  const actions = [
    ["Similar", "Show similar options to #"],
    ["Cheaper", "Show cheaper options than #"],
  ];
  if (["mobiles", "laptops", "tablets"].includes(category))
    actions.push(["Bluetooth audio", "Show Bluetooth accessories for #"]);
  return (
    <div className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[#524b44]">
      {advice.badges?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {advice.badges.map((label) => (
            <span
              key={label}
              className="rounded-full bg-[#f2e5d8] px-2 py-0.5 text-[10px] font-semibold text-[#784221]"
            >
              {label}
            </span>
          ))}
        </div>
      )}
      {advice.sale && <p className="font-semibold text-[#41613e]">{advice.sale}</p>}
      {advice.prime && <p>{advice.prime}</p>}
      <details onClick={(e) => e.stopPropagation()} className="cursor-auto">
        <summary className="cursor-pointer py-1 font-semibold text-[#884725]">
          Why this pick &amp; reviews
        </summary>
        <div className="space-y-1.5 border-t border-black/10 pt-1.5">
          {advice.benefits?.length > 0 && (
            <p>
              <strong>Strengths</strong> · {advice.benefits.join(" · ")}
            </p>
          )}
          {advice.tradeoffs?.length > 0 && (
            <p>
              <strong>Trade-offs</strong> · {advice.tradeoffs.join(" · ")}
            </p>
          )}
          {advice.valueReason && <p>{advice.valueReason}</p>}
          <p>{advice.review || "No verified review summary available."}</p>
        </div>
      </details>
      {onRelated && (
        <div className="flex flex-wrap gap-1 pt-1">
          {actions.map(([label, prompt]) => (
            <button
              type="button"
              key={label}
              disabled={busy}
              aria-label={label + " for option " + position}
              className="rounded-full border border-[#884725]/25 bg-white px-2.5 py-1.5 font-medium text-[#784221] hover:bg-[#f2e5d8] disabled:opacity-50"
              onClick={(event) => {
                event.stopPropagation();
                onRelated(prompt + position);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
