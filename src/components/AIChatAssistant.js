import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import ShoppingPanel from "./chat/ShoppingPanel";
import { closeChat, openChat } from "../redux/uiSlice";

import useChatDialog from "./chat/useChatDialog";
import "./chat/assistant.css";
import BotMessage from "./chat/BotMessage";
import ChatComposer from "./chat/ChatComposer";
import ChatHeader from "./chat/ChatHeader";
import ChatLauncher from "./chat/ChatLauncher";
import useChat from "./chat/useChat";
import useChatScroll from "./chat/useChatScroll";

const AIChatAssistant = () => {
  const auth = useSelector((s) => s.auth);
  const id = auth?.user?._id || auth?.user?.id || auth?.user?.username;
  const owner = auth?.isAuthenticated ? (id ? "user:" + id : null) : "guest";
  const orders = React.useRef(false);
  return <Conversation key={owner || "signed-in"} owner={owner} orders={orders} />;
};
const Conversation = ({ owner, orders }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isOpen = useSelector((state) => state.ui.isChatOpen);
  const chatPrompt = useSelector((state) => state.ui.chatPrompt);

  const slug = location.pathname.match(/^\/products\/([^/]+)\/?$/)?.[1];
  const page = slug
    ? { slug, sku: new URLSearchParams(location.search).get("variant") || undefined }
    : null;
  const chat = useChat(chatPrompt, page, owner, orders.current ? { name: "Orders" } : null);
  React.useEffect(() => {
    orders.current = chat.tool?.name === "Orders";
  }, [orders, chat.tool]);
  const close = (fromBack = false) => {
    if (!fromBack && window.history.state?.vkartAssistant) window.history.back();
    dispatch(closeChat());
  };
  const root = useChatDialog(isOpen, close);

  React.useEffect(() => {
    if (!isOpen) {
      chat.setTool(null);
      chat.setShowHistory(false);
    }
  }, [isOpen, chat.setTool, chat.setShowHistory]);
  const { endRef, setBotRef } = useChatScroll({
    isOpen: isOpen && !chat.tool && !chat.showHistory,
    messages: chat.messages,
    isLoading: chat.isLoading,
    intentRef: chat.scrollIntent,
  });

  const showDesktopLauncher = location.pathname === "/";
  const hideLauncher = ["/cart", "/checkout"].some((path) => location.pathname.startsWith(path));

  const openProduct = (product) => {
    dispatch(closeChat());
    const variant = product.sku ? `?variant=${encodeURIComponent(product.sku)}` : "";
    navigate(`/products/${product.slug}${variant}`, {
      replace: !!window.history.state?.vkartAssistant,
    });
  };

  const addProduct = (e, product) => {
    e.stopPropagation();
    chat.setTool({ name: "Product", product });
  };

  return (
    <div className="premium-assistant fixed inset-0 z-[100] pointer-events-none flex items-end justify-center md:block md:pb-0">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => close()}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-[65] md:bg-transparent pointer-events-auto"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!isOpen && !hideLauncher && (
          <ChatLauncher onOpen={() => dispatch(openChat())} large={showDesktopLauncher} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            ref={root}
            tabIndex={-1}
            className="premium-assistant-panel pointer-events-auto fixed bottom-5 right-5 z-[70] flex flex-col overflow-hidden bg-[#fffdf8] shadow-2xl md:rounded-3xl md:border md:border-black/10"
            role="dialog"
            aria-modal="true"
            aria-label="Ask VKart product concierge"
          >
            <ChatHeader
              onClose={() => close()}
              onNew={() => chat.switchChat()}
              onHistory={() => chat.setShowHistory((v) => !v)}
              historyOpen={chat.showHistory}
            />
            {chat.showHistory ? (
              <section className="flex-1 space-y-3 overflow-y-auto p-5">
                <h3 className="font-editorial text-2xl">Recent chats</h3>
                <p className="text-sm text-stone-600">Up to 10 previous chats stay in this tab.</p>
                <button
                  className="w-full rounded-xl bg-[#e8eee5] p-4 text-left font-semibold"
                  onClick={() => chat.setShowHistory(false)}
                >
                  Back to this chat
                </button>
                {chat.archives.length === 0 && (
                  <p className="text-sm">Start a new chat to keep this one here.</p>
                )}
                {chat.archives.map((thread, i) => (
                  <button
                    key={thread[0].id}
                    onClick={() => chat.switchChat(i)}
                    className="block w-full truncate rounded-xl border border-stone-200 bg-white p-4 text-left text-sm"
                  >
                    {thread.find((m) => m.type === "user")?.text ||
                      thread.at(-1)?.structured?.response?.summary ||
                      "Product selection"}
                  </button>
                ))}
              </section>
            ) : chat.tool ? (
              <ShoppingPanel
                tool={chat.tool}
                onDone={() => chat.setTool(null)}
                onUse={chat.useSelection}
              />
            ) : (
              <>
                <div className="chat-tools shrink-0">
                  <div className="flex gap-1 overflow-x-auto shrink-0 px-3 py-2 bg-[#fffdf8]">
                    {page && (
                      <button
                        disabled={chat.isLoading}
                        className="shrink-0 rounded-full bg-[#824623] px-3 py-2 text-xs text-white"
                        onClick={() => chat.compare([page], "About this variant")}
                      >
                        This product
                      </button>
                    )}
                    {["Delivery", "Coupons", "Orders", "Policies", "Support"].map((name) => (
                      <button
                        type="button"
                        key={name}
                        className="shrink-0 rounded-full border border-black/10 px-3 py-2 text-xs font-medium text-[#574538] hover:bg-[#f6f3ed]"
                        onClick={() => chat.openTool(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  <label className="flex shrink-0 items-center gap-2 border-b border-black/5 bg-[#fffdf8] px-4 py-2 text-xs text-[#514a43]">
                    <input
                      type="checkbox"
                      className="accent-[#904c27]"
                      checked={chat.personalize}
                      onChange={(e) => chat.setPersonalize(e.target.checked)}
                    />
                    Use recently viewed brands and categories in this chat
                  </label>
                </div>

                <div
                  role="log"
                  aria-label="Chat messages"
                  className="premium-assistant-messages min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 bg-[#f6f3ed]"
                >
                  {chat.messages.map((msg) => (
                    <div
                      key={msg.id}
                      ref={msg.type === "bot" ? (node) => setBotRef(msg.id, node) : null}
                      className={`flex flex-col ${msg.type === "user" ? "items-end" : "items-start"}`}
                    >
                      {msg.type === "user" ? (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="max-w-[82%] px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl rounded-tr-sm bg-[#1d1c19] text-white text-xs sm:text-sm leading-relaxed shadow-sm font-medium"
                        >
                          {msg.text}
                        </motion.div>
                      ) : (
                        <BotMessage
                          message={msg}
                          current={msg === chat.messages.at(-1)}
                          busy={chat.isLoading || chat.cooldown > 0}
                          onPrompt={chat.sendMessage}
                          onOpenProduct={openProduct}
                          onAddProduct={addProduct}
                          onCompare={chat.compare}
                          onRetry={chat.regenerate}
                          onVote={chat.vote}
                        />
                      )}
                    </div>
                  ))}

                  <div ref={endRef} className="h-2" />
                </div>

                <ChatComposer
                  stage={chat.loadingText}
                  onStop={chat.stop}
                  value={chat.input}
                  onChange={chat.setInput}
                  onSend={() => chat.sendMessage(chat.input)}
                  isLoading={chat.isLoading}
                  cooldown={chat.cooldown}
                />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AIChatAssistant;
