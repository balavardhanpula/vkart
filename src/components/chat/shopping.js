import axios from "../axiosInstance";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../../utils/shipping";
import { formatINR } from "../../utils/format";

export const policies = {
  Delivery:
    "Standard delivery is free from " +
    formatINR(FREE_SHIPPING_THRESHOLD) +
    ". Below that, the fee is " +
    formatINR(SHIPPING_FEE) +
    ". Check your PIN for the estimated arrival window.",
  Returns:
    "Our standard return window is seven days. For a delivered item, open My Orders and choose Return or Replacement. Check the item’s return terms before requesting a pickup.",
  Refunds:
    "For eligible refunds, VKart offers wallet credit or the original payment method. After approval, wallet credit is instant and the original method typically takes 5–7 business days.",
};

export function shoppingTool(text) {
  if (
    /\b(agent|human|customer (?:care|support)|talk to support|live support|contact support)\b/i.test(
      text
    )
  )
    return "Support";
  if (/\b(track|my orders?|order (?:status|history|id|number)|where.s my package)\b/i.test(text))
    return "Orders";
  if (/\b(coupons?|promo codes?|discount codes?)\b/i.test(text)) return "Coupons";
  if (
    /\b(refunds?|returns?|replacement|shipping policy|delivery policy|shipping fee)\b/i.test(text)
  )
    return "Policies";
  if (/\b(pin\s*code|pin|deliver(?:y|ed)?|shipping)\b/i.test(text)) return "Delivery";
  return null;
}

export async function selection(products, question = "", signal) {
  const items = products.map(({ slug, sku }) => ({ slug, ...(sku ? { sku } : {}) }));
  const { data, headers } = await axios.post(
    "/api/ai/chat/selection",
    { items, question },
    ...(signal ? [{ signal }] : [])
  );
  if (data?.products?.length !== items.length) throw new Error("Selection unavailable");
  return { ...data, receipt: headers?.["x-answer-receipt"] };
}

export async function couponsFor(subtotal, signedIn) {
  const { data } = await axios.get("/api/coupons/public");
  return Promise.all(
    data.coupons.map(async (c) => {
      const minimum = c.minOrder || 0;
      const label =
        c.code +
        " · " +
        (c.type === "percent" ? c.value + "%" : formatINR(c.value)) +
        " off" +
        (c.maxDiscount ? " up to " + formatINR(c.maxDiscount) : "");
      let status;
      if (subtotal < minimum)
        status = "Add " + formatINR(minimum - subtotal) + " to reach " + formatINR(minimum) + ".";
      else if (!signedIn) status = "Sign in to check your eligibility.";
      else if (!subtotal) status = "Add a product to check eligibility.";
      else {
        try {
          const { data: result } = await axios.post("/api/coupons/validate", {
            code: c.code,
            subtotal,
          });
          status = result.valid
            ? "Eligible · save " + formatINR(result.discount) + " in your cart."
            : "Not eligible.";
        } catch (e) {
          status = e.response?.data?.message || "Could not check eligibility.";
        }
      }
      return { label, status, description: c.description };
    })
  );
}
