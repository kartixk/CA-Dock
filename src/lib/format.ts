// India-first formatting. Becomes firm-configurable with Settings (Phase 8).
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const date = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export const formatINR = (amount: number) => inr.format(amount);
export const formatDate = (value: Date) => date.format(value);
