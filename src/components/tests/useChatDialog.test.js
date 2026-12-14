import React from "react";
import { render, act } from "@testing-library/react";
import useChatDialog from "../chat/useChatDialog";

function Panel({ open }) {
  const root = useChatDialog(open, () => {});
  return (
    <div ref={root} data-testid="panel" style={{ overflow: "hidden" }}>
      <input aria-label="Ask" />
    </div>
  );
}

describe("useChatDialog on a phone", () => {
  let viewport;
  beforeEach(() => {
    jest.useFakeTimers();
    document.head.innerHTML =
      '<meta name="viewport" content="width=device-width, initial-scale=1">';
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    window.visualViewport = viewport;
  });
  afterEach(() => {
    jest.useRealTimers();
    delete window.visualViewport;
  });

  it("follows an overlaid keyboard and returns to full screen even if the last resize event is missed", () => {
    const { getByTestId, getByLabelText, unmount } = render(<Panel open />);
    const panel = getByTestId("panel");
    const meta = document.querySelector('meta[name="viewport"]');
    expect(meta.getAttribute("content")).toMatch(/interactive-widget=resizes-content/);
    expect(panel.style.height).toBe("");
    expect(document.body).toHaveClass("assistant-open");

    // Keyboard opens over the page
    Object.assign(viewport, { height: 420, offsetTop: 60 });
    act(() => viewport.dispatchEvent(new Event("resize")));
    expect(panel.style.height).toBe("420px");
    expect(panel.style.top).toBe("60px");

    // Keyboard closes, but the browser never sends the final resize event
    Object.assign(viewport, { height: 800, offsetTop: 0 });
    panel.scrollTop = 120;
    act(() => {
      getByLabelText("Ask").dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      jest.advanceTimersByTime(800);
    });
    expect(panel.style.height).toBe("");
    expect(panel.style.top).toBe("");
    expect(panel.scrollTop).toBe(0);

    unmount();
    expect(meta.getAttribute("content")).toBe("width=device-width, initial-scale=1");
    expect(document.body).not.toHaveClass("assistant-open");
  });
});
