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
    // Let Chromium browsers (Chrome, Samsung Internet) shrink the page above the keyboard, so
    // the panel's CSS (inset 0, 100dvh) fits without measuring. Only while the chat is open.
    const meta = document.querySelector('meta[name="viewport"]');
    const viewportContent = meta?.getAttribute("content");
    if (meta && viewportContent && !/interactive-widget/.test(viewportContent))
      meta.setAttribute("content", viewportContent + ", interactive-widget=resizes-content");
    // Browsers that overlay the keyboard instead (iOS Safari) need the visible area measured.
    // Measure again after the keyboard animation, because the final resize event is not
    // always delivered, and fall back to the CSS size once the keyboard has gone.
    const resize = () => {
      if (!panel) return;
      const overlaid = mobile() && viewport && viewport.height < window.innerHeight - 1;
      panel.style.height = overlaid ? viewport.height + "px" : "";
      panel.style.top = overlaid ? viewport.offsetTop + "px" : "";
      // Focusing the input can scroll the clipped panel and hide its header.
      if (panel.scrollTop) panel.scrollTop = 0;
    };
    let timers = [];
    const settle = () => {
      resize();
      timers.forEach(clearTimeout);
      timers = [150, 400, 800].map((ms) => setTimeout(resize, ms));
    };
    resize();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Lets page-level overlays such as the cookie banner step aside while the chat is open.
    document.body.classList.add("assistant-open");
    viewport?.addEventListener("resize", settle);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", settle);
    panel?.addEventListener("focusin", settle);
    panel?.addEventListener("focusout", settle);
    panel?.addEventListener("scroll", resize);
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
      window.removeEventListener("resize", settle);
      viewport?.removeEventListener("resize", settle);
      viewport?.removeEventListener("scroll", resize);
      panel?.removeEventListener("focusin", settle);
      panel?.removeEventListener("focusout", settle);
      panel?.removeEventListener("scroll", resize);
      timers.forEach(clearTimeout);
      if (meta && viewportContent) meta.setAttribute("content", viewportContent);
      document.body.style.overflow = old;
      document.body.classList.remove("assistant-open");
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      else
        requestAnimationFrame(() =>
          document.querySelector(".premium-assistant-toggle")?.focus({ preventScroll: true })
        );
    };
  }, [open]);
  return root;
}
