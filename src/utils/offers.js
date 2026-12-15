export const PROMO_OFFERS = [
  {
    code: 'REELIST50',
    title: 'Flat ₹50 Off',
    desc: 'Save ₹50 on orders ₹300 and above',
    minOrder: 300,
    type: 'flat',
    value: 50,
    maxDiscount: 50,
    badge: 'Popular',
  },
  {
    code: 'FIRST100',
    title: '20% Off Up to ₹100',
    desc: 'Instant 20% discount on movie tickets & snacks',
    minOrder: 150,
    type: 'percent',
    value: 20,
    maxDiscount: 100,
    badge: 'Welcome',
  },
  {
    code: 'HDFC15',
    title: 'Bank Offer • 15% Off',
    desc: '15% instant off up to ₹120 on orders ₹400+',
    minOrder: 400,
    type: 'percent',
    value: 15,
    maxDiscount: 120,
    badge: 'Bank',
  },
  {
    code: 'SNACK25',
    title: '25% Off Snacks',
    desc: 'Save 25% on Grab a Bite combos (up to ₹75)',
    minOrder: 1,
    appliesTo: 'snacks',
    type: 'percent',
    value: 25,
    maxDiscount: 75,
    badge: 'Food',
  },
];

/**
 * Evaluates a promo or bank code against seat & snack subtotals.
 */
export function evaluatePromoCode(rawCode, { seatSubtotal = 0, snacksSubtotal = 0 } = {}) {
  const code = String(rawCode || '').trim().toUpperCase();
  const grossTotal = Math.max(0, Number(seatSubtotal) || 0) + Math.max(0, Number(snacksSubtotal) || 0);

  if (!code) {
    return { valid: false, code: '', discountInr: 0, finalTotal: grossTotal, label: '', reason: 'Enter a promo code.' };
  }

  const offer = PROMO_OFFERS.find((o) => o.code === code);
  if (!offer) {
    return {
      valid: false,
      code,
      discountInr: 0,
      finalTotal: grossTotal,
      label: '',
      reason: `Promo code "${code}" is invalid or expired.`,
    };
  }

  if (offer.appliesTo === 'snacks') {
    if (snacksSubtotal <= 0) {
      return {
        valid: false,
        code,
        discountInr: 0,
        finalTotal: grossTotal,
        label: offer.title,
        reason: 'Add at least 1 snack combo to apply SNACK25.',
      };
    }
    const rawDiscount = Math.round((snacksSubtotal * offer.value) / 100);
    const discountInr = Math.min(offer.maxDiscount, rawDiscount, grossTotal);
    return {
      valid: true,
      code,
      discountInr,
      finalTotal: Math.max(0, grossTotal - discountInr),
      label: offer.title,
      reason: '',
    };
  }

  if (grossTotal < offer.minOrder) {
    return {
      valid: false,
      code,
      discountInr: 0,
      finalTotal: grossTotal,
      label: offer.title,
      reason: `${offer.code} requires a minimum order of ₹${offer.minOrder}.`,
    };
  }

  const rawDiscount =
    offer.type === 'flat' ? offer.value : Math.round((grossTotal * offer.value) / 100);
  const discountInr = Math.min(offer.maxDiscount, rawDiscount, grossTotal);

  return {
    valid: true,
    code,
    discountInr,
    finalTotal: Math.max(0, grossTotal - discountInr),
    label: offer.title,
    reason: '',
  };
}
