import { SearchFilters, AnswerActions } from "./AnswerActions";
import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lightbulb, Sparkles } from "lucide-react";
import ProductSuggestion from "./ProductSuggestion";
import { Bone, SkeletonRegion } from "../ui/Skeleton";

// Holds the answer's place while it is ranked and re-checked, shaped like the final answer.
function PendingAnswer({ count = 2 }) {
  return (
    <SkeletonRegion label="Preparing your answer" className="w-full min-w-0 space-y-3">
      <div className="space-y-2 rounded-2xl rounded-tl-sm border border-black/[0.06] bg-[#fffdf8] p-4">
        <Bone className="h-3.5 w-11/12" />
        <Bone className="h-3.5 w-2/3" />
      </div>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-3 rounded-2xl border border-black/[0.06] bg-[#fffdf8] p-3">
          <Bone className="h-16 w-16 shrink-0" rounded="rounded-xl" />
          <div className="flex-1 space-y-2 py-1">
            <Bone className="h-3.5 w-3/4" />
            <Bone className="h-3 w-1/3" />
            <Bone className="h-4 w-1/4" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

const container = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

// "Try 'x'" / "Or 'x'" bullets are clickable suggestions; the quoted part is what gets sent
const isSuggestion = (point) => /try '|or '/i.test(point);
const promptFrom = (point) => point.replace(/^(Try|Or)\s*['"](.*)['"]\s*$/i, "$2");

// One answer from the assistant: greeting, summary with bullets, the reason for the top pick,
// product cards, alternatives and a follow-up question.
export default function BotMessage({
  message,
  onPrompt,
  onOpenProduct,
  onAddProduct,
  onCompare,
  onRetry,
  onVote,
  current,
  busy,
}) {
  const [chosen, setChosen] = React.useState([]);
  const { structured, products: ranked = [] } = message;
  const keyOf = (p) => JSON.stringify([p._id, p.sku]);
  const products = ranked.concat((message.retained || []).filter((p) => chosen.includes(keyOf(p))));
  const selected = chosen.map((key) => products.find((p) => keyOf(p) === key)).filter(Boolean);
  if (message.pending) return <PendingAnswer count={message.placeholders} />;
  if (!structured) return null;
  const { greeting, response, recommendation, alternatives, followUp } = structured;

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="visible"
      className="space-y-3 min-w-0 w-full"
    >
      {greeting && (
        <div className="space-y-3 py-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#805032]">
            <Sparkles size={15} />
            Personal shopper
          </div>
          <h3 className="font-editorial text-3xl leading-tight text-[#283b2e]">
            What are you looking for?
          </h3>
          <p className="text-sm leading-relaxed text-[#504e47]">{response?.summary}</p>
          <div className="grid gap-2 pt-2">
            {[
              "Gaming phones under ₹30,000",
              "Lightweight laptops for coding",
              "Wireless earbuds under ₹5,000",
              "Running shoes for daily use",
            ].map((q) => (
              <button
                key={q}
                disabled={busy}
                onClick={() => onPrompt(q)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#dedbd3] bg-[#fffdf8] px-4 py-3.5 text-left text-sm font-semibold text-[#344634] hover:border-[#75846c]"
              >
                {q}
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </div>
      )}
      {current && structured.search && !message.pending && (
        <SearchFilters search={structured.search} busy={busy} onPrompt={onPrompt} />
      )}
      {!greeting && response && (
        <motion.div variants={item} className="relative group">
          <div className="rounded-2xl rounded-tl-sm border border-black/[0.06] bg-[#fffdf8] p-3.5 sm:p-4 text-[#1d1c19] shadow-sm">
            <p className="text-sm font-medium leading-relaxed text-[#433f38]">{response.summary}</p>

            {response.points?.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {response.points.map((point, i) => (
                  <motion.li
                    key={i}
                    variants={item}
                    className="flex items-start gap-2 border-t border-black/[0.05] pt-2 text-xs text-[#6f6b62]"
                  >
                    <div className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#a85d37]" />
                    {isSuggestion(point) ? (
                      <button
                        type="button"
                        onClick={() => onPrompt(promptFrom(point))}
                        className="text-left text-xs font-semibold text-[#a85d37] hover:underline"
                      >
                        {point}
                      </button>
                    ) : (
                      <span className="leading-snug">{point}</span>
                    )}
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      )}

      {structured.comparison && (
        <div
          className="max-w-full overflow-x-auto rounded-xl border border-black/10 bg-white"
          tabIndex={0}
          role="region"
          aria-label="Selected product specifications"
        >
          <table className="w-full text-left text-xs text-[#433f38]">
            <caption className="sr-only">Product comparison</caption>
            <thead className="bg-[#f5eee5]">
              <tr>
                <th scope="col" className="p-2">
                  Feature
                </th>
                {structured.comparison.titles.map((title, i) => (
                  <th key={i} scope="col" className="min-w-28 p-2 align-top">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {structured.comparison.rows.map((row) => (
                <tr key={row.label} className="border-t border-black/5">
                  <th scope="row" className="p-2 font-medium">
                    {row.label}
                  </th>
                  {row.values.map((value, i) => (
                    <td key={i} className="p-2 tabular-nums">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {recommendation?.reason && (
        <motion.div
          variants={item}
          className="flex gap-2.5 rounded-xl border border-[#a85d37]/15 bg-[#eee8df] p-3 text-xs text-[#5f5a52]"
        >
          <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#a85d37]" />
          <p className="font-medium leading-relaxed">
            <span className="mb-0.5 block font-bold text-[#1d1c19]">Why this pick?</span>
            {recommendation.reason}
          </p>
        </motion.div>
      )}

      {current && chosen.length > selected.length && (
        <p role="status">A selected variant could no longer be confirmed.</p>
      )}
      {products?.length > 0 && (
        <motion.div variants={item} className="pt-1 grid gap-2 sm:gap-2.5">
          {products.map((product, i) => (
            <div key={keyOf(product)}>
              {current && products.length > 1 && (
                <label className="flex items-center gap-1.5 p-1 text-xs font-medium text-[#714326]">
                  <input
                    type="checkbox"
                    className="accent-[#904c27]"
                    checked={chosen.includes(keyOf(product))}
                    onChange={() =>
                      setChosen((prev) =>
                        prev.includes(keyOf(product))
                          ? prev.filter((n) => n !== keyOf(product))
                          : [...prev, keyOf(product)]
                      )
                    }
                  />{" "}
                  Compare {product.title}
                </label>
              )}
              {i >= ranked.length && <p>Kept for comparison</p>}
              <ProductSuggestion
                product={product}
                position={i + 1}
                onRelated={current && i < ranked.length && structured.search ? onPrompt : undefined}
                busy={busy}
                isTopPick={recommendation?.productIndex === i + 1}
                onOpen={onOpenProduct}
                onAdd={onAddProduct}
              />
            </div>
          ))}
          {current && selected.length > 1 && (
            <button
              disabled={busy}
              className="rounded-xl bg-[#25221e] py-2 text-xs text-white"
              onClick={() => onCompare(selected)}
            >
              Compare selected ({selected.length})
            </button>
          )}
        </motion.div>
      )}

      {alternatives?.length > 0 && (
        <motion.div variants={item} className="flex flex-wrap gap-1.5 pt-1">
          <span className="mb-0.5 w-full text-[9px] font-bold uppercase tracking-wider text-[#8e887e]">
            Also consider:
          </span>
          {alternatives.map((alt, i) => (
            <button
              key={i}
              onClick={() => onPrompt(alt)}
              className="rounded-full border border-black/[0.08] bg-transparent px-2.5 py-1 text-[11px] text-[#5f5a52] transition-colors hover:bg-black/[0.04]"
            >
              {alt}
            </button>
          ))}
        </motion.div>
      )}

      {current && !message.pending && followUp && (
        <motion.button
          variants={item}
          disabled={busy}
          onClick={() => onPrompt(followUp)}
          className="group mt-1 flex w-full items-center justify-between rounded-full bg-[#1d1c19] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-black"
        >
          <span>{followUp}</span>
          <ArrowRight
            size={14}
            className="text-[#d7d1c7] transition-transform group-hover:translate-x-1"
          />
        </motion.button>
      )}
      {current && !message.pending && structured.search && ranked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            [
              ranked.length > 1 ? "Compare first two" : "Similar options",
              ranked.length > 1
                ? "Compare the first and second options"
                : "Show similar options to #1",
            ],
            ["Lower price", "Show cheaper options than #1"],
            [
              ["mobiles", "tablets", "laptops"].includes(ranked[0].category)
                ? "Audio accessories"
                : null,
              "Show Bluetooth accessories for #1",
            ],
          ]
            .filter(([label, prompt]) => label && prompt !== followUp)
            .map(([label, prompt]) => (
              <button
                className="rounded-full border border-[#c9c8bc] bg-[#fffdf8] px-3 py-2 text-xs font-semibold text-[#344634]"
                disabled={busy}
                key={label}
                onClick={() => onPrompt(prompt)}
              >
                {label}
              </button>
            ))}
        </div>
      )}
      <AnswerActions
        message={message}
        current={current}
        busy={message.pending}
        onVote={onVote}
        onRetry={onRetry}
      />
    </motion.div>
  );
}
