import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { addToCart } from "../../redux/cartSlice";
import {
  cartLineFrom,
  wishlistItemFrom,
  toggleSaved,
  findSaved,
  variantLabel,
} from "../shop/shopItems";
import { formatINR } from "../../utils/format";
import { showToast } from "../../utils/toast";
import { cartTotals } from "../cart/cartMath";
import { fetchDelivery } from "../shop/catalogApi";
import { deliveryWindow, placeLabel } from "../shop/DeliveryCheck";
import { LiveChatPanel } from "../support/SupportChatWidget";
import axios from "../axiosInstance";
import { couponsFor, policies, selection } from "./shopping";

const button =
  "rounded-xl bg-[#25221e] px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50";
const control = "w-full rounded-xl border border-black/15 bg-white p-3 text-sm";
const empty = [];

function ProductActions({ product, onDone, onUse }) {
  const [card, setCard] = useState(null);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(true);
  const lock = useRef(false);
  const dispatch = useDispatch();
  const store = useStore();
  const wishlist = useSelector((s) => s.wishlist || empty);
  const cart = useSelector((s) => s.cart || empty);
  const saved = findSaved(wishlist, product.slug);
  const inCart = cart.some((line) => line.sku === card?.sku);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    selection([product])
      .then((data) => {
        if (!cancelled) setCard(data.products[0]);
      })
      .catch(() => {
        if (!cancelled)
          setNotice("This option couldn’t be verified. Refresh the product before adding it.");
      })
      .finally(() => {
        if (!cancelled) setPending(false);
      });
    return () => {
      cancelled = true;
      alive.current = false;
    };
  }, [product]);

  async function act(action, sku = card.sku) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setNotice("");
    try {
      const data = await selection([{ slug: card.slug, sku }]);
      if (!alive.current) return;
      const current = data.products[0];
      setCard(current);
      if (action === "choose") return;
      if (current.sku !== card.sku || current.price !== card.price || current._id !== card._id) {
        setNotice("This option changed. Review the new price and confirm again.");
        return;
      }
      if (action === "use") {
        onUse(data);
        return;
      }
      const p = { ...current, id: current._id };
      if (action === "save") {
        const list = store.getState().wishlist || [];
        if (!findSaved(list, p.slug)) toggleSaved(dispatch, list, wishlistItemFrom(p, current));
        setNotice("Saved to wishlist.");
        return;
      }
      if (store.getState().cart.some((line) => line.sku === current.sku)) {
        setNotice("Already in your bag.");
        return;
      }
      dispatch(addToCart(cartLineFrom(p, current, current.thumbnail)));
      showToast("Added to cart", "success");
      onDone();
    } catch {
      if (alive.current) {
        setCard(null);
        setNotice("This option is unavailable or could not be verified. Please try again.");
      }
    } finally {
      lock.current = false;
      if (alive.current) setPending(false);
    }
  }
  return (
    <>
      <h3 className="font-semibold">{product.title}</h3>
      {card && (
        <>
          <label className="block">
            Available variants
            <select
              className={control + " mt-2"}
              disabled={pending}
              value={card.sku}
              onChange={(e) => act("choose", e.target.value)}
            >
              {card.choices.map((c) => (
                <option key={c.sku} value={c.sku}>
                  {variantLabel(c) || c.sku} · {formatINR(c.price)}
                </option>
              ))}
            </select>
          </label>
          <p className="font-semibold">{formatINR(card.price)} · In stock</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={pending || inCart} onClick={() => act("cart")}>
              {inCart ? "Already in bag" : "Confirm add to bag"}
            </button>
            <button className={button} disabled={pending || !!saved} onClick={() => act("save")}>
              {saved ? "Saved to wishlist" : "Save to wishlist"}
            </button>
            <button className={button} disabled={pending} onClick={() => act("use")}>
              Use this variant in chat
            </button>
          </div>
        </>
      )}
      {pending && <p role="status">Checking price and availability…</p>}
      {notice && <p role="status">{notice}</p>}
    </>
  );
}

function Delivery({ initial, category }) {
  const [pin, setPin] = useState(initial);
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  async function check(e) {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setResult("Enter a valid six-digit PIN code.");
      return;
    }
    setLoading(true);
    try {
      const r = await fetchDelivery(pin, category);
      setResult(
        r.valid && r.serviceable
          ? placeLabel(r.place) + " · " + deliveryWindow(r.days)
          : r.reason || "Delivery is unavailable here."
      );
    } catch {
      setResult("Couldn’t check delivery. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={check} className="space-y-3">
      <input
        aria-label="Delivery PIN code"
        placeholder="Six-digit PIN code"
        inputMode="numeric"
        className={control}
        disabled={loading}
        value={pin}
        onChange={(e) => {
          setResult("");
          setPin(e.target.value.trim());
        }}
      />
      <button className={button} disabled={loading}>
        Check delivery
      </button>
      <p role="status">{result}</p>
    </form>
  );
}

function AccountResults({ name, signedIn, subtotal }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      if (name === "Coupons") return couponsFor(subtotal, signedIn);
      const { data } = await axios.get("/api/profile/orders/paged", { params: { limit: 8 } });
      return data.items.map((o) => ({
        label: "Order " + o.orderId,
        status: String(o.stage).replaceAll("_", " "),
        description: o.products?.[0]?.name,
      }));
    }
    load()
      .then((items) => {
        if (active) setRows(items);
      })
      .catch(() => {
        if (active) setError("Couldn’t load " + name.toLowerCase() + ". Please try again.");
      });
    return () => {
      active = false;
    };
  }, [name, signedIn, subtotal]);
  return (
    <>
      {name === "Coupons" && (
        <p>Bag subtotal · {formatINR(subtotal)}. Apply your chosen code in the bag.</p>
      )}
      {error ||
        (!rows
          ? "Checking…"
          : !rows.length
            ? "Nothing to show yet."
            : rows.map((row) => (
                <div key={row.label} className="rounded-xl border border-black/10 bg-white p-3">
                  <strong>{row.label}</strong>
                  <p>{row.description}</p>
                  <p className="mt-1 text-[#824623]">{row.status}</p>
                </div>
              )))}
    </>
  );
}

function Support({ context }) {
  const [consent, setConsent] = useState(false);
  const [summary, setSummary] = useState(context);
  if (consent)
    return (
      <div className="flex min-h-72 flex-1 flex-col">
        <LiveChatPanel category="OTHER" contextSummary={summary} />
      </div>
    );
  return (
    <>
      <p>
        Review the note you want to share with a support agent. Your AI conversation stays private.
      </p>
      <textarea
        aria-label="Note for support"
        className={control}
        maxLength={250}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
      />
      <button className={button} onClick={() => setConsent(true)}>
        {summary.trim() ? "Share note and open support" : "Open support without a note"}
      </button>
    </>
  );
}

export default function ShoppingPanel({ tool, onDone, onUse }) {
  const auth = useSelector((s) => s.auth);
  const subtotal = useSelector((s) => cartTotals(s.cart).subtotal);
  const signedIn = !!auth?.isAuthenticated;
  const { name, product } = tool;
  const requiresAuth = ["Orders", "Support"].includes(name);
  return (
    <section
      aria-label={name}
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-[#faf8f4] p-4 text-sm text-[#433f38]"
    >
      <div className="flex items-center justify-between">
        <button className="font-semibold text-[#884725]" onClick={onDone}>
          ← Back to chat
        </button>
        <strong>{name}</strong>
      </div>
      {requiresAuth && !signedIn ? (
        <p>Sign in to access {name.toLowerCase()}.</p>
      ) : (
        <>
          {name === "Product" && <ProductActions product={product} onDone={onDone} onUse={onUse} />}
          {name === "Delivery" && (
            <Delivery initial={tool.pin || ""} category={product?.category} />
          )}
          {name === "Policies" &&
            Object.entries(policies).map(([title, text]) => (
              <div key={title}>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            ))}
          {["Orders", "Coupons"].includes(name) && (
            <AccountResults
              key={name + String(auth?.user?._id || auth?.user?.username || signedIn) + subtotal}
              name={name}
              signedIn={signedIn}
              subtotal={subtotal}
            />
          )}
          {name === "Support" && (
            <Support
              key={auth?.user?._id || auth?.user?.username}
              context={
                product
                  ? "Help with " + (product.title || product.slug) + " " + (product.sku || "")
                  : ""
              }
            />
          )}
        </>
      )}
    </section>
  );
}
