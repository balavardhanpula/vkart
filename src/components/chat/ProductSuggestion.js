import React from "react";
import { useSelector } from "react-redux";
import PickDetails from "./PickDetails";
import { motion } from "framer-motion";
import { ImageOff, ChevronRight, ShoppingCart, Sparkles, Heart } from "lucide-react";
import { formatINR } from "../../utils/format";

// One product the assistant suggests: tap to open it, or add it to the bag from the card.
export default function ProductSuggestion({
  product,
  isTopPick,
  onOpen,
  onAdd,
  position,
  onRelated,
  busy,
}) {
  const [failed, setFailed] = React.useState(null);
  const saved = useSelector((s) => s.wishlist?.some((w) => w.slug === product.slug));
  return (
    <motion.div
      whileHover={{ scale: 1.01, y: -1 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onOpen(product)}
      className={`relative flex cursor-pointer gap-2.5 sm:gap-3.5 rounded-xl border bg-[#fffdf8] p-2.5 sm:p-3 transition-all
        ${
          isTopPick
            ? "border-[#a85d37]/30 ring-1 ring-[#a85d37]/10 shadow-sm"
            : "border-black/[0.06] hover:border-black/15 shadow-xs"
        }`}
    >
      <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-lg border border-black/[0.05] bg-[#eeeae2] p-1">
        {product.thumbnail && product.thumbnail !== failed ? (
          <img
            src={product.thumbnail}
            alt={product.title}
            className="w-full h-full object-contain mix-blend-multiply"
            onError={() => setFailed(product.thumbnail)}
          />
        ) : (
          <ImageOff aria-label="Image unavailable" size={20} className="text-[#70665a]" />
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <div className="flex justify-between items-start gap-1.5">
          <h4 className="text-sm font-bold text-[#1d1c19]">
            <button
              className="text-left hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(product);
              }}
            >
              {product.title}
            </button>
          </h4>
          {isTopPick && !product.advice && (
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#a85d37] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
              <Sparkles size={7} /> Top Pick
            </span>
          )}
        </div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-[#655e54] mt-0.5">
          {product.brand ? `${product.brand} · ` : ""}
          {product.category || "VKart"}
        </p>
        {product.options && (
          <p className="mt-0.5 text-xs text-[#5f5b52]">
            {Object.entries(product.options)
              .map(([key, value]) => key + ": " + value)
              .join(" · ")}
          </p>
        )}
        {product.reason && !isTopPick && (
          <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-[#5f5b52]">
            {product.reason}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <span className="text-base font-bold text-[#1d1c19]">{formatINR(product.price)}</span>
          <span
            className={`text-xs font-bold ${product.stock > 0 ? "text-[#5f6a52]" : "text-[#864525]"}`}
          >
            {product.stock > 0 ? "In stock" : "Out of stock"}
          </span>
        </div>
        <PickDetails
          advice={product.advice}
          position={position}
          category={product.category}
          onRelated={onRelated}
          busy={busy}
        />
      </div>

      <div className="self-center flex flex-col items-center gap-1">
        <button
          onClick={(e) => onAdd(e, product)}
          className="grid h-10 w-10 place-items-center rounded-full bg-[#1d1c19] text-white transition-colors hover:bg-black active:scale-95"
          disabled={product.stock === 0}
          title="Add to bag"
          aria-label={`Add ${product.title} to bag`}
        >
          <ShoppingCart size={12} />
        </button>
        <button
          type="button"
          aria-label={saved ? "Saved " + product.title : "Wishlist options for " + product.title}
          onClick={(e) => onAdd(e, product)}
          className="grid h-10 w-10 place-items-center rounded-full border border-black/10 text-[#884725]"
        >
          <Heart size={15} fill={saved ? "currentColor" : "none"} />
        </button>
        <ChevronRight size={12} className="text-[#aaa49a]" />
      </div>
    </motion.div>
  );
}
