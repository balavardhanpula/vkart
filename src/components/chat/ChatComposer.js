import React from "react";
import { ArrowUp, Square } from "lucide-react";
export default function ChatComposer({
  value,
  onChange,
  onSend,
  isLoading,
  cooldown,
  onStop,
  stage,
}) {
  const blocked = isLoading || cooldown > 0 || !value.trim();
  return (
    <div className="premium-assistant-input relative shrink-0 border-t border-black/10 bg-[#fffdf8] p-3">
      {isLoading && (
        <div
          role="status"
          className="mb-2 flex items-center gap-2 px-2 text-xs font-semibold text-[#344634]"
        >
          <span className="h-2 w-2 rounded-full bg-[#597253] motion-safe:animate-pulse" />
          {stage}
        </div>
      )}
      <div className="flex items-center gap-2 rounded-3xl border border-[#c9c5bb] bg-white p-1.5 pl-4 focus-within:border-[#41593f]">
        <input
          type="text"
          value={value}
          aria-label="Ask about products"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && !blocked) onSend();
          }}
          placeholder="Ask anything about products..."
          className="min-w-0 flex-1 bg-transparent text-base text-[#25221e] outline-none placeholder:text-[#6b655e]"
        />
        <button
          onClick={isLoading ? onStop : onSend}
          disabled={!isLoading && blocked}
          aria-label={isLoading ? "Stop generating" : "Send message"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#314538] text-white disabled:bg-[#e4e7df] disabled:text-[#596454]"
        >
          {isLoading ? (
            <Square size={15} fill="currentColor" />
          ) : cooldown > 0 ? (
            <span className="text-xs">{cooldown}s</span>
          ) : (
            <ArrowUp size={20} />
          )}
        </button>
      </div>
    </div>
  );
}
