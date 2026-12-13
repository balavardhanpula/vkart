import React from "react";
import { Sparkles, History, SquarePen, X } from "lucide-react";
export default function ChatHeader({ onClose, onNew, onHistory, historyOpen }) {
  return (
    <header className="premium-assistant-header flex shrink-0 items-center gap-2 bg-[#314538] px-4 py-3 text-[#fffdf8]">
      <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/20 bg-white/10 text-[#f5d3a6]">
        <Sparkles size={20} />
      </span>
      <div className="mr-auto">
        <h2 className="font-editorial text-xl leading-tight">Ask VKart</h2>
        <p className="text-xs text-[#e1ebdd]">Shopping assistant</p>
      </div>
      {[
        [History, "Chat history", onHistory],
        [SquarePen, "New chat", onNew],
        [X, "Close product concierge", onClose],
      ].map(([Icon, label, action], index) => (
        <button
          key={label}
          aria-label={label}
          title={label}
          aria-expanded={index === 0 ? historyOpen : undefined}
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15"
          onClick={action}
        >
          <Icon size={19} />
        </button>
      ))}
    </header>
  );
}
