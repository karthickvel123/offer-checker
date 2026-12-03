export function checkoutOffer(method: string, offerId?: string) {
  if (method === "card") return { offerId: "", orderOptions: {} };
  if (method !== "upi" || !/^offer_[A-Za-z0-9]+$/.test(offerId ?? ""))
    throw new Error("A planned UPI case requires a valid Test Mode offer ID.");
  return { offerId: offerId!, orderOptions: { offers: [offerId!] } };
}

export function checkoutDisplay(method: "upi" | "card") {
  return {
    display: {
      blocks: { planned: { name: method === "card" ? "Card test control" : "UPI offer check", instruments: [{ method }] } },
      sequence: ["block.planned"],
      preferences: { show_default_blocks: false },
    },
  };
}
