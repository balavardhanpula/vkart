import { shoppingTool } from "../chat/shopping";

describe("shoppingTool", () => {
  it.each([
    "track pants under 1000",
    "men track pants",
    "human hair trimmer",
    "phones with fast delivery",
    "laptop with free shipping",
    "replacement earbuds for iphone",
    "which phone has fewer returns",
    "phones under 100000",
    "safety pin",
  ])("keeps the product search %s in chat", (text) => {
    expect(shoppingTool(text)).toBeNull();
  });

  it.each([
    ["Where is my order?", "Orders"],
    ["track my order", "Orders"],
    ["order status", "Orders"],
    ["What is the refund policy?", "Policies"],
    ["how do i return this", "Policies"],
    ["shipping charges", "Policies"],
    ["talk to an agent", "Support"],
    ["customer care", "Support"],
    ["any coupons?", "Coupons"],
    ["check delivery to 500081", "Delivery"],
    ["pincode 500081", "Delivery"],
    ["can you deliver to hyderabad", "Delivery"],
  ])("opens a tool for the service request %s", (text, tool) => {
    expect(shoppingTool(text)).toBe(tool);
  });
});
