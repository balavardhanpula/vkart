import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import axios from "../axiosInstance";
import { selection, shoppingTool } from "./shopping";
import { readRecent } from "../shop/recentlyViewed";
import { clearChatPrompt } from "../../redux/uiSlice";
import { buildHistory, loadChats, saveChats, greetingMessage, withMessageId } from "./messages";

const FAILURE = {
  structured: {
    response: {
      summary: "I'm having a little trouble connecting right now. Please try again in a moment.",
      points: [],
    },
  },
};

// The conversation: messages, sending a question, the model's two-phase answer, and the cooldown.
export default function useChat(chatPrompt, page, owner, initialTool) {
  const dispatch = useDispatch();
  const [initial] = useState(() => loadChats(owner));
  const [messages, setMessages] = useState(initial[0]);
  const [archives, setArchives] = useState(initial.slice(1));
  const [showHistory, setShowHistory] = useState(false);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  // Consent lasts for the mounted chat only. No product IDs or page history are transmitted.
  const [personalize, setPersonalize] = useState(false);
  const [tool, setTool] = useState(initialTool);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [cooldown, setCooldown] = useState(0);
  // Tells the scroll hook what to do after the next message lands
  const scrollIntent = useRef({ type: "none", id: null });

  useEffect(() => saveChats(owner, [messages, ...archives]), [messages, archives, owner]);
  const stop = () => {
    active.current?.abort();
    active.current = null;
    setMessages((prev) => prev.filter((m) => !m.pending));
    setIsLoading(false);
    setLoadingText("");
    setCooldown(0);
  };
  const switchChat = (index = -1) => {
    stop();
    const clean = messages.filter((m) => !m.pending);
    setArchives(
      [
        ...(clean.some((m) => !m.structured?.greeting) ? [clean] : []),
        ...archives.filter((_, i) => i !== index),
      ].slice(0, 10)
    );
    setMessages(archives[index] || [greetingMessage()]);
    setInput("");
    setPersonalize(false);
    setTool(null);
    setShowHistory(false);
    scrollIntent.current = { type: "bottom" };
  };
  const vote = async (id, receipt, helpful) => {
    try {
      await axios.post("/api/ai/chat/feedback", { receipt, helpful });
    } catch (error) {
      if (error.response?.status !== 409) throw error;
    }
    const mark = (chat) => chat.map((m) => (m.id === id ? { ...m, rated: true } : m));
    setMessages(mark);
    setArchives((prev) => prev.map(mark));
  };

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const appendBotMessage = (payload) => {
    const botMessage = withMessageId({ type: "bot", ...payload });
    scrollIntent.current = { type: "bot", id: botMessage.id };
    setMessages((prev) => [...prev, botMessage]);
    return botMessage.id;
  };

  // Phase two of an answer: the model's picks and reasons for the search results.
  // An empty final answer supersedes the initial pool, which may now be out of stock.
  const fetchRanking = async (token, signal) => {
    try {
      const { data, headers } = await axios.post(
        "/api/ai/chat/rank",
        { token },
        {
          timeout: 30000,
          signal,
          responseType: "text",
          headers: { Accept: "application/x-ndjson" },
          onDownloadProgress: ({ event }) => {
            if (signal.aborted) return;
            const chunk = event?.target?.responseText;
            if (chunk?.includes('{"type":"validating"}\n'))
              setLoadingText("Checking prices and availability…");
          },
        }
      );
      // Accept legacy JSON while the backend preview rolls out. Commit only a complete answer.
      const lines =
        typeof data === "string"
          ? data
              .trim()
              .split("\n")
              .map((line) => JSON.parse(line))
          : [data];
      const answer = lines.at(-1);
      if (
        (answer?.type === "answer" || (lines.length === 1 && !answer?.type)) &&
        typeof answer?.structured?.response?.summary === "string" &&
        Array.isArray(answer.products) &&
        answer.products.every(
          (p) => p?._id && typeof p.title === "string" && Number.isFinite(p.price)
        )
      )
        return { ...answer, receipt: headers?.["x-answer-receipt"] };
    } catch {
      /* The first pass has not been revalidated. */
    }
    return FAILURE;
  };

  const recent =
    messages
      .slice(messages.findLastIndex((m) => m.structured?.outcome === "reset") + 1)
      .findLast((m) => m.products?.length || m.structured?.search)?.products || [];
  const openTool = (name, pin) => setTool({ name, pin, product: page || recent[0] });
  const useSelection = ({ structured, products, receipt }) => {
    setTool(null);
    appendBotMessage({ structured, products, receipt });
  };
  async function compare(products, question = "Compare selected variants") {
    if (active.current) return;
    const request = (active.current = new AbortController());
    setIsLoading(true);
    setLoadingText("Checking selected variants…");
    try {
      const result = await selection(products, question, request.signal);
      if (!request.signal.aborted) useSelection(result);
    } catch {
      if (request.signal.aborted) return;
      appendBotMessage({
        structured: {
          response: { summary: "I couldn’t confirm those variants. Please refresh the selection." },
        },
      });
    } finally {
      if (active.current === request) {
        active.current = null;
        setIsLoading(false);
        setLoadingText("");
      }
    }
  }
  const sendMessage = async (raw) => {
    const text = String(raw || "").trim();
    if (!text || cooldown > 0 || isLoading) return;

    const name = shoppingTool(text);
    if (name) {
      setInput("");
      openTool(name, text.match(/\b\d{5,7}\b/)?.[0]);
      return;
    }
    if (
      /\b(add (?:.{1,40} )?to (?:my )?(bag|cart)|wish ?list|save this|choose variant)\b/i.test(text)
    ) {
      setInput("");
      const ordinal = text.match(/\b(first|second|third|fourth)\b/i)?.[1];
      const position = ordinal
        ? ["first", "second", "third", "fourth"].indexOf(ordinal.toLowerCase())
        : 0;
      const product = ordinal ? recent[position] : page || (recent.length === 1 ? recent[0] : null);
      if (product) setTool({ name: "Product", product });
      else
        appendBotMessage({
          structured: {
            response: { summary: "Please select a product using the bag button on its card." },
          },
        });
      return;
    }
    if (
      page &&
      /\b(this (?:product|item|model|variant|phone|laptop)|its (?:price|specs|battery|camera)|in stock|warranty|does it|is it|what is this|its storage|this one)\b/i.test(
        text
      ) &&
      !/\b(compare|cheaper|similar|accessories)\b/i.test(text)
    ) {
      setInput("");
      setMessages((prev) => [...prev, withMessageId({ type: "user", text })]);
      await compare([page], text);
      return;
    }
    return search(text, messages);
  };
  // Replay only the read-only search. Never route regeneration through shopping tools.
  const regenerate = () => {
    const last = messages.at(-1);
    if (!last?.replay || active.current) return;
    const previous = messages.slice(0, -2);
    return search(last.replay, previous);
  };
  const search = async (text, previous) => {
    if (active.current) return;
    const request = (active.current = new AbortController());
    const history = buildHistory(previous);
    setInput("");
    scrollIntent.current = { type: "bottom", id: null };
    setMessages([...previous, withMessageId({ type: "user", text })]);
    setIsLoading(true);
    setLoadingText("Searching the catalog…");
    setCooldown(3); // keeps people from spamming the model

    try {
      const preferences = personalize
        ? readRecent()
            .filter((p) => p.brand && p.category)
            .slice(0, 4)
            .map(({ brand, category }) => ({ brand, category }))
        : [];
      const res = await axios.post(
        "/api/ai/chat",
        {
          ...(preferences.length ? { preferences } : {}),
          message: text,
          history,
          twoPhase: true,
          // Ignored by the current API; older deployments answer from the right catalog only when asked
          catalog: "v2",
        },
        { signal: request.signal }
      );
      if (request.signal.aborted) return;
      const { structured, products, rank } = res.data;
      if (structured?.outcome === "reset") setPersonalize(false);

      // Show the answer once, in its final order, after ranking and the price and stock
      // re-check. A placeholder holds its place so the conversation doesn't jump.
      if (rank?.token) {
        setLoadingText("Found matches. Picking the best for you…");
        const id = appendBotMessage({
          pending: true,
          placeholders: Math.min(Math.max(products?.length || 0, 1), 3),
        });
        const answer = await fetchRanking(rank.token, request.signal);
        if (request.signal.aborted) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === id
              ? {
                  id,
                  type: "bot",
                  structured: answer.structured,
                  products: answer.products,
                  retained: answer.alternatives,
                  receipt: answer.receipt,
                  replay: text,
                }
              : m
          )
        );
      } else {
        appendBotMessage({
          structured,
          products,
          receipt: res.headers?.["x-answer-receipt"],
          replay: structured?.outcome === "reset" ? null : text,
        });
      }
    } catch (error) {
      if (!request.signal.aborted) appendBotMessage({ ...FAILURE, replay: text });
    } finally {
      if (active.current === request) {
        active.current = null;
        setIsLoading(false);
        setLoadingText("");
      }
    }
  };

  // A question handed over from search: send it, or leave it in the box while a reply is loading
  useEffect(() => {
    if (!chatPrompt?.text) return;
    dispatch(clearChatPrompt());
    if (isLoading || cooldown > 0) setInput(chatPrompt.text);
    else sendMessage(chatPrompt.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatPrompt]);

  return {
    messages,
    tool,
    setTool,
    openTool,
    compare,
    useSelection,
    personalize,
    setPersonalize,
    input,
    setInput,
    isLoading,
    loadingText,
    cooldown,
    sendMessage,
    stop,
    regenerate,
    vote,
    archives,
    showHistory,
    setShowHistory,
    switchChat,
    scrollIntent,
  };
}
