import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import "@testing-library/jest-dom";
import AIChatAssistant from "../AIChatAssistant";
import axios from "../axiosInstance";
import uiReducer, { openChat, askChat } from "../../redux/uiSlice";
import cartReducer from "../../redux/cartSlice";
import { showToast } from "../../utils/toast";

jest.mock("../axiosInstance");
jest.mock("../../utils/toast", () => ({ showToast: jest.fn() }));

jest.mock("framer-motion", () => {
  const mockReact = require("react");
  const stripMotionProps = (props) => {
    const {
      initial,
      animate,
      exit,
      variants,
      transition,
      whileHover,
      whileTap,
      whileInView,
      viewport,
      custom,
      ...validProps
    } = props;
    return validProps;
  };
  return {
    motion: new Proxy(
      {},
      {
        get:
          (_target, tagName) =>
          ({ children, ...props }) =>
            mockReact.createElement(tagName, stripMotionProps(props), children),
      }
    ),
    AnimatePresence: ({ children }) => <>{children}</>,
  };
});

// Placeholder rank token: the widget passes it through unchanged
const RANK_TOKEN = "test-rank-token";

function CurrentProductLink() {
  const location = useLocation();
  return <output data-testid="chat-link">{location.pathname + location.search}</output>;
}

describe("AIChatAssistant Component", () => {
  let store;

  beforeAll(() => {
    // jsdom doesn't implement scrollIntoView; the component auto-scrolls
    // the message list on open and after each new message.
    Element.prototype.scrollIntoView = jest.fn();
  });

  beforeEach(() => {
    axios.post.mockReset();
    showToast.mockClear();
    sessionStorage.clear();
    store = configureStore({
      reducer: { ui: uiReducer, cart: cartReducer },
    });
  });

  const renderAssistant = (openOnMount = true, initialPath = "/") => {
    if (openOnMount) store.dispatch(openChat());
    return render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[initialPath]}>
          <AIChatAssistant />
          <CurrentProductLink />
        </MemoryRouter>
      </Provider>
    );
  };

  test("shows the floating launcher when closed, and opens the panel on click", () => {
    renderAssistant(false);
    const launcher = screen.getByRole("button", { name: /product concierge ask vkart/i });
    expect(launcher).toBeInTheDocument();

    fireEvent.click(launcher);
    expect(store.getState().ui.isChatOpen).toBe(true);
  });

  test("renders the chat panel with an initial greeting when open", () => {
    renderAssistant();
    expect(
      screen.getByRole("dialog", { name: /ask vkart product concierge/i })
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/ask anything about products/i)).toBeInTheDocument();
  });

  test("closes the panel via the header close button", () => {
    renderAssistant();
    fireEvent.click(screen.getByRole("button", { name: /close product concierge/i }));
    expect(store.getState().ui.isChatOpen).toBe(false);
  });

  test("disables sending while the input is empty", () => {
    renderAssistant();
    expect(screen.getByRole("button", { name: /send message/i })).toBeDisabled();
  });

  test("sends only ordered variant references and search filters, then renders the live comparison", async () => {
    const search = { query: "phone", maxPrice: 29999 };
    const picks = [
      { _id: "b", sku: "blue" },
      { _id: "a", sku: "white" },
    ];
    sessionStorage.setItem(
      "vkart_chat_history",
      JSON.stringify([
        { type: "bot", structured: { greeting: "Hi" } },
        {
          type: "bot",
          structured: { search, response: { summary: "Two matches" } },
          products: picks.map((p) => ({ ...p, title: p.sku, price: 10, stock: 1 })),
        },
      ])
    );
    axios.post.mockResolvedValueOnce({
      data: {
        structured: {
          response: { summary: "Live results" },
          comparison: {
            titles: ["Blue", "White"],
            rows: [
              { label: "Price", values: ["₹23,000", "₹24,000"] },
              { label: "Storage", values: ["128 GB", "Unknown"] },
            ],
          },
        },
        products: [],
      },
    });
    renderAssistant();
    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "Compare both" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    expect(await screen.findByRole("table", { name: "Product comparison" })).toHaveTextContent(
      "₹23,000"
    );
    expect(screen.getByRole("cell", { name: "Unknown" })).toBeInTheDocument();
    expect(axios.post.mock.calls[0][1].history).toEqual([
      { role: "assistant", content: "Two matches", search, picks },
    ]);
  });

  test("clears the remembered picks and budget after a conversation reset", async () => {
    sessionStorage.setItem(
      "vkart_chat_history",
      JSON.stringify([
        {
          type: "bot",
          structured: {
            search: { query: "laptop", maxPrice: 60000 },
            response: { summary: "Laptop" },
          },
        },
        { type: "bot", structured: { outcome: "reset", response: { summary: "Start again" } } },
      ])
    );
    axios.post.mockResolvedValueOnce({
      data: { structured: { response: { summary: "Fresh search" } }, products: [] },
    });
    renderAssistant();
    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "phones" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("Fresh search");
    expect(axios.post.mock.calls[0][1].history).toEqual([]);
  });

  test.each(["default", "enabled", "disabled"])("keeps recent brands opt-in (%s)", async (mode) => {
    localStorage.setItem(
      "vkart:recently-viewed",
      JSON.stringify([
        { slug: "not-sent", title: "Private", brand: "Samsung", category: "mobiles", price: 123 },
      ])
    );
    axios.post.mockResolvedValueOnce({
      data: { structured: { outcome: "reset", response: { summary: "New chat" } }, products: [] },
    });
    renderAssistant();
    const box = () => screen.getByRole("checkbox", { name: /recently viewed/i });
    expect(box()).not.toBeChecked();
    if (mode !== "default") fireEvent.click(box());
    if (mode === "disabled") fireEvent.click(box());
    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "phone" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("New chat");
    const body = axios.post.mock.calls[0][1];
    if (mode === "enabled")
      expect(body.preferences).toEqual([{ brand: "Samsung", category: "mobiles" }]);
    else expect(body).not.toHaveProperty("preferences");
    expect(box()).not.toBeChecked();
    localStorage.removeItem("vkart:recently-viewed");
  });

  test("shows the value explanation, verified feedback and conditional savings without opening the product", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: { response: { summary: "One match" } },
        products: [
          {
            _id: "phone",
            title: "Test phone",
            slug: "phone",
            stock: 1,
            price: 7000,
            thumbnail: "phone.jpg",
            advice: {
              badges: ["Best value"],
              benefits: ["RAM 8 GB"],
              tradeoffs: ["Lower storage"],
              prime: "Eligible Prime members · ₹6,000",
              sale: "Sale applied",
              review: "4 verified reviews",
              valueReason: "Highest RAM per rupee",
            },
          },
        ],
      },
    });
    renderAssistant();
    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "phones" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    expect(await screen.findByText("Best value")).toBeInTheDocument();
    fireEvent.click(screen.getByText(/why this pick & reviews/i));
    expect(screen.getByText(/4 verified reviews/)).toBeVisible();
    expect(screen.getByText(/Eligible Prime/)).toBeVisible();
    expect(screen.getByText(/Highest RAM/)).toBeVisible();
    expect(store.getState().ui.isChatOpen).toBe(true);
  });
  test("targets the selected card for related options without opening its product page", async () => {
    sessionStorage.setItem(
      "vkart_chat_history",
      JSON.stringify([
        {
          type: "bot",
          structured: { search: { query: "phones" }, response: { summary: "Phones" } },
          products: ["A", "B"].map((title) => ({
            _id: title,
            sku: title,
            title,
            price: 500,
            category: "mobiles",
            advice: {},
          })),
        },
      ])
    );
    axios.post.mockResolvedValueOnce({
      data: { structured: { response: { summary: "Other phones" } }, products: [] },
    });
    renderAssistant();
    fireEvent.click(screen.getByRole("button", { name: "Similar for option 2" }));
    await screen.findByText("Other phones");
    expect(axios.post.mock.calls[0][1].message).toBe("Show similar options to #2");
    expect(screen.queryByRole("button", { name: "Similar for option 2" })).not.toBeInTheDocument();
    expect(store.getState().ui.isChatOpen).toBe(true);
  });

  test("sends a message and renders the mocked API response", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: {
          response: { summary: "TEST_FIXTURE_RESPONSE_TEXT", points: [] },
        },
        products: [],
      },
    });
    renderAssistant();

    const input = screen.getByPlaceholderText(/ask anything about products/i);
    fireEvent.change(input, { target: { value: "Best gaming phone" } });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        "/api/ai/chat",
        expect.objectContaining({ message: "Best gaming phone" })
      );
    });
    expect(await screen.findByText("TEST_FIXTURE_RESPONSE_TEXT")).toBeInTheDocument();
    // Input is cleared after sending; re-query since the placeholder swap
    // (cooldown text) replaces the DOM node rather than mutating it in place.
    expect(screen.getByPlaceholderText(/ask anything about products|wait \d/i)).toHaveValue("");
  });

  test("clears the input immediately and shows a loading indicator while waiting", async () => {
    let resolveRequest;
    axios.post.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "Best laptop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByText(/our ai is searching/i)).toBeInTheDocument();

    resolveRequest({
      data: { structured: { response: { summary: "done", points: [] } }, products: [] },
    });
    await waitFor(() => {
      expect(screen.queryByText(/our ai is searching/i)).not.toBeInTheDocument();
    });
  });

  test("shows a fallback message when the API request fails", async () => {
    axios.post.mockRejectedValueOnce(new Error("network down"));
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "Best headphones" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByText(/having a little trouble connecting/i)).toBeInTheDocument();
  });

  test("clicking a recommended product navigates to its page and closes the chat", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: { response: { summary: "Here you go", points: [] } },
        products: [
          { _id: "prod1", title: "Gaming Phone X", price: 25000, thumbnail: "x.png", stock: 3 },
        ],
      },
    });
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "gaming phone" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByText("Gaming Phone X")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Gaming Phone X"));

    expect(store.getState().ui.isChatOpen).toBe(false);
  });

  test("adds a single-variant product with its sku", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: { response: { summary: "Here you go", points: [] } },
        products: [
          {
            _id: "aaaaaaaaaaaaaaaaaaaaaaaa",
            catalog: "v2",
            slug: "yoga-mat",
            sku: "BFT-MAT-1",
            variantCount: 1,
            title: "Yoga Mat",
            price: 2499,
            thumbnail: "m.webp",
            stock: 1,
          },
        ],
      },
    });
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "yoga mat" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("Yoga Mat");

    expect(axios.post).toHaveBeenCalledWith(
      "/api/ai/chat",
      expect.objectContaining({ message: "yoga mat", twoPhase: true })
    );
    fireEvent.click(screen.getByRole("button", { name: /add yoga mat to bag/i }));
    expect(store.getState().cart[0]).toMatchObject({
      catalog: "v2",
      productId: "aaaaaaaaaaaaaaaaaaaaaaaa",
      sku: "BFT-MAT-1",
      quantity: 1,
    });
  });

  test("waits for the model's picks and shows only the final answer", async () => {
    let finishRank;
    axios.post
      .mockResolvedValueOnce({
        data: {
          structured: { response: { summary: "Here are the top matches.", points: [] } },
          products: [
            {
              _id: "p1",
              catalog: "v2",
              slug: "phone-a",
              title: "Phone A",
              price: 30000,
              thumbnail: "a.webp",
              stock: 1,
            },
          ],
          rank: { token: RANK_TOKEN },
        },
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishRank = resolve;
          })
      );
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "phone" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    // While the model ranks: a waiting message, and no first-pass results on screen
    expect(await screen.findByText(/our ai is picking the best matches/i)).toBeInTheDocument();
    expect(screen.queryByText("Phone A")).not.toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      "/api/ai/chat",
      expect.objectContaining({ twoPhase: true })
    );
    expect(axios.post).toHaveBeenLastCalledWith(
      "/api/ai/chat/rank",
      { token: RANK_TOKEN },
      expect.anything()
    );

    finishRank({
      data: {
        reranked: true,
        structured: { response: { summary: "Phone B has the bigger battery.", points: [] } },
        products: [
          {
            _id: "p2",
            catalog: "v2",
            slug: "phone-b",
            title: "Phone B",
            price: 28000,
            thumbnail: "b.webp",
            stock: 1,
            reason: "Biggest battery",
          },
        ],
      },
    });
    expect(await screen.findByText("Phone B has the bigger battery.")).toBeInTheDocument();
    expect(screen.getByText("Phone B")).toBeInTheDocument();
    expect(screen.queryByText("Phone A")).not.toBeInTheDocument();
    expect(screen.queryByText(/our ai is picking/i)).not.toBeInTheDocument();
  });

  test.each(["failed", "empty"])(
    "discards initial results when final ranking is %s",
    async (mode) => {
      axios.post.mockResolvedValueOnce({
        data: {
          structured: { response: { summary: "Here are the top matches.", points: [] } },
          products: [
            {
              _id: "p1",
              catalog: "v2",
              slug: "phone-a",
              title: "Phone A",
              price: 30000,
              thumbnail: "a.webp",
              stock: 1,
            },
          ],
          rank: { token: RANK_TOKEN },
        },
      });
      if (mode === "failed") axios.post.mockRejectedValueOnce(new Error("busy"));
      else
        axios.post.mockResolvedValueOnce({
          data: {
            structured: { response: { summary: "No eligible options" } },
            products: [],
            reranked: false,
          },
        });
      renderAssistant();

      fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
        target: { value: "phone" },
      });
      fireEvent.click(screen.getByRole("button", { name: /send message/i }));

      expect(
        await screen.findByText(mode === "failed" ? /trouble connecting/i : "No eligible options")
      ).toBeInTheDocument();
      expect(screen.queryByText("Phone A")).not.toBeInTheDocument();
      await waitFor(() => expect(screen.queryByText(/our ai is/i)).not.toBeInTheDocument());
    }
  );

  test("sends multi-variant products to their page to pick a variant", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: { response: { summary: "Here you go", points: [] } },
        products: [
          {
            _id: "bbbbbbbbbbbbbbbbbbbbbbbb",
            catalog: "v2",
            slug: "phone-x",
            sku: "PX-128",
            options: { Storage: "128 GB" },
            variantCount: 3,
            title: "Phone X",
            price: 20000,
            thumbnail: "p.webp",
            stock: 1,
          },
        ],
      },
    });
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "phone" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("Phone X");
    expect(screen.getByText("Storage: 128 GB")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /add phone x to bag/i }));
    expect(store.getState().cart).toHaveLength(0);
    expect(store.getState().ui.isChatOpen).toBe(false);
    expect(screen.getByTestId("chat-link")).toHaveTextContent("/products/phone-x?variant=PX-128");
    expect(showToast).toHaveBeenCalledWith("Choose a variant to add it to your bag", "info");
  });

  test("adds a recommended product to the cart without navigating", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        structured: { response: { summary: "Here you go", points: [] } },
        products: [
          {
            _id: "cccccccccccccccccccccccc",
            catalog: "v2",
            slug: "gaming-phone-x",
            sku: "GPX-1",
            variantCount: 1,
            title: "Gaming Phone X",
            price: 25000,
            thumbnail: "x.png",
            stock: 3,
          },
        ],
      },
    });
    renderAssistant();

    fireEvent.change(screen.getByPlaceholderText(/ask anything about products/i), {
      target: { value: "gaming phone" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("Gaming Phone X");

    fireEvent.click(screen.getByRole("button", { name: /add gaming phone x to bag/i }));

    expect(store.getState().cart).toHaveLength(1);
    expect(store.getState().ui.isChatOpen).toBe(true); // did not close/navigate
    expect(showToast).toHaveBeenCalledWith("Added to cart", "success");
  });

  test("hides the floating launcher on the cart and checkout pages", () => {
    renderAssistant(false, "/cart");
    expect(
      screen.queryByRole("button", { name: /product concierge ask vkart/i })
    ).not.toBeInTheDocument();
  });

  test("sends a question handed over from search", async () => {
    axios.post.mockResolvedValueOnce({
      data: { structured: { response: { summary: "Here you go", points: [] } }, products: [] },
    });
    renderAssistant(false);
    act(() => {
      store.dispatch(askChat("best earbuds under 5000"));
    });

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        "/api/ai/chat",
        expect.objectContaining({ message: "best earbuds under 5000" })
      );
    });
    expect(store.getState().ui.isChatOpen).toBe(true);
    expect(store.getState().ui.chatPrompt).toBeNull();
  });
});
