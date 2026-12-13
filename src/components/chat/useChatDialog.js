import { useEffect, useRef } from "react";
export default function useChatDialog(open, close) {
  const root = useRef(null);
  const dismiss = useRef(close);
  dismiss.current = close;
  useEffect(() => {
    if (!open) return;
    const panel = root.current;
    const previous = document.activeElement;
    const viewport = window.visualViewport;
    const mobile = () => window.innerWidth < 768;
    const resize = () => {
      if (!panel) return;
      panel.style.height = mobile() ? (viewport?.height || window.innerHeight) + "px" : "";
      panel.style.top = mobile() ? (viewport?.offsetTop || 0) + "px" : "";
    };
    resize();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    const keyboard = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss.current();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = [
        ...panel.querySelectorAll('button:enabled,input:enabled,summary,a[href],[tabindex="0"]'),
      ].filter((el) => el.getClientRects().length);
      if (!nodes.length) return;
      const index = nodes.indexOf(document.activeElement);
      if (index === -1 || (e.shiftKey ? index === 0 : index === nodes.length - 1)) {
        e.preventDefault();
        nodes[e.shiftKey ? nodes.length - 1 : 0].focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    panel?.focus({ preventScroll: true });
    const back = () => {
      if (!history.state?.vkartAssistant) dismiss.current(true);
    };
    if (mobile() && !history.state?.vkartAssistant)
      history.pushState({ ...history.state, vkartAssistant: true }, "", location.href);
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("keydown", keyboard);
      window.removeEventListener("resize", resize);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      document.body.style.overflow = old;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      else
        requestAnimationFrame(() =>
          document.querySelector(".premium-assistant-toggle")?.focus({ preventScroll: true })
        );
    };
  }, [open]);
  return root;
}
