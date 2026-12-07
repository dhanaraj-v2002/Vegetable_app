export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateTime(isoString, lang = 'en') {
  if (!isoString) return '';
  return new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function buildUpiUri({ upiId, shopName, orderNumber, amount }) {
  const params = new URLSearchParams({
    pa: upiId || 'venkatmarket@okaxis',
    pn: shopName || 'Venkat Vegetables Market',
    tn: `Order ${orderNumber || 'VVM'}`,
    am: Number(amount || 0).toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

export const FREE_DELIVERY_THRESHOLD = 0;
export const STANDARD_DELIVERY_FEE = 0;

export function calculateTotals(items) {
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.quantity),
    0
  );
  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const total = subtotal + deliveryFee;
  return { subtotal, deliveryFee, total };
}
