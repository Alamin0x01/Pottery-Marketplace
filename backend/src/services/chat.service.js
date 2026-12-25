import { z } from 'zod';
import { potteryGuide } from './potteryGuide.js';
import { BD_DISTRICTS } from '../utils/districts.js';

export const chatBody = z.strictObject({
  question: z.string().trim().min(1).max(400).regex(/^[^\p{Cc}]+$/u),
  productId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/).optional(),
});

const subjects = [
  [/ফুলদানি|vases?\b/, /vase/],
  [/টব|planter|flower ?pot/, /planter|flower ?pot/],
  [/কলস|কলশ|পানির পাত্র|water pot|kolshi/, /water pot|kolshi/],
  [/বাটি|bowl/, /bowl/],
  [/কাপ|cups?\b/, /cup/],
  [/জার|বয়াম|বয়াম|jar/, /jar/],
  [/প্রদীপ|diya|lamp/, /diya|lamp/],
  [/রান্না|হাঁড়ি|হাঁড়ি|cooking|curry/, /cooking|curry|cookware/],
  [/বাগান|garden/, /garden/],
  [/সজ্জা|সাজা|decoration|decor\b/, /home decoration/],
  [/টেরাকোটা|terracotta/, /terracotta/],
  [/প্লেট|থালা|plate\b/, /plate/],
  [/মগ|mugs?\b/, /mug/],
  [/\bpots?\b|পাত্র/, /\bpot\b/],
];
const digits = (s) => s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
const districtNames = { ঢাকা: 'Dhaka', মুন্সিগঞ্জ: 'Munshiganj', যশোর: 'Jashore', চট্টগ্রাম: 'Chattogram', খুলনা: 'Khulna', সিলেট: 'Sylhet', রাজশাহী: 'Rajshahi' };

export function interpret(question) {
  const q = digits(question.toLowerCase().normalize('NFC')).replace(/(?<=\d),(?=\d{3})/g, '');
  const lang = /[\u0980-\u09ff]/.test(question) ? 0 : 1;
  const guide = potteryGuide.find((entry) => entry.verbatim && entry.topic.test(q))
    ?? potteryGuide.find((entry) => entry.topic.test(q));
  const district = BD_DISTRICTS.find((name) => q.includes(name.toLowerCase()))
    ?? Object.entries(districtNames).find(([name]) => q.includes(name))?.[1];
  const subject = subjects.find(([match]) => match.test(q))?.[1];
  const amounts = (q.match(/\d+/g) ?? []).map(Number);
  const [n, end] = amounts;
  let minPrice, maxPrice;
  if (end !== undefined && /between|\bto\b|থেকে|[-–]/.test(q)) {
    minPrice = Math.min(n, end);
    maxPrice = Math.max(n, end);
  } else if (n !== undefined) {
    if (/under|below|less than|কমে|নিচে|এর কম|টাকার কম/.test(q)) maxPrice = n - 1;
    else if (/above|over|বেশি/.test(q)) minPrice = n + 1;
    else if (/within|up to|at most|budget|taka|tk\b|bdt|৳|টাকা|মধ্যে|বাজেট/.test(q)) maxPrice = n;
  }
  const cheap = /cheapest|lowest|সস্তা|কম দাম/.test(q);
  const relevant = Boolean(subject || district || cheap || minPrice != null || maxPrice != null ||
    /pottery|clay|product|price|stock|available|sell|handmade|মাটি|পণ্য|দাম|স্টক|কী আছে|পাওয়া|পাওয়া/.test(q));
  return { q, lang, guide, district, subject, minPrice, maxPrice, cheap, relevant };
}

export function retrieve(items, intent) {
  const { q, district, subject, minPrice, maxPrice, cheap } = intent;
  const exact = items.filter((p) => q.includes(p.name.toLowerCase()));
  const candidates = (exact.length ? exact : items).filter((p) => p.available && p.stock > 0 &&
    (!district || p.seller.district === district) &&
    (minPrice == null || p.price >= minPrice) && (maxPrice == null || p.price <= maxPrice));
  const matches = exact.length ? candidates : candidates.filter((p) =>
    !subject || subject.test((p.name + ' ' + p.category + ' ' + p.tags.join(' ')).toLowerCase()));
  if (cheap || maxPrice != null) matches.sort((a, b) => a.price - b.price);
  return matches.slice(0, cheap ? 1 : 3).map(({ id, name, price, stock, category, material, seller, thumbUrl }) =>
    ({ id, name, price, stock, category, material, district: seller.district, thumbUrl }));
}

export function createChat({ catalog, describe }) {
  return async ({ question, productId }) => {
    const intent = interpret(question);
    const { lang, guide, relevant, q } = intent;
    const bn = lang === 0;
    const reply = (answer, products = [], source = null, generated = false) =>
      ({ answer, products, source, generated, language: bn ? 'bn' : 'en' });
    if (/\d(?:[\s-]*\d){7}|@|https?:|ORD-[A-Z0-9]+/i.test(q)) {
      return reply(bn ? 'ব্যক্তিগত তথ্য দেবেন না। অর্ডার দেখতে My orders খুলুন।' : 'Please leave out private details. For order updates, open My orders.');
    }
    if (guide) {
      const source = guide.title[lang];
      const text = guide.text[lang];
      if (guide.verbatim) return reply(text, [], source);
      const answer = await describe?.({ language: bn ? 'Bengali' : 'English', topic: source, guide: text });
      return reply(answer || text, [], source, Boolean(answer));
    }
    if (!relevant) return reply(bn ? 'মাটির পণ্য, দাম, যত্ন বা অর্ডার নিয়ে প্রশ্ন করুন।' : 'Ask about pottery, prices, care or ordering on Mati.');
    let products;
    const followUp = productId && !intent.subject && /\b(it|this|that|its)\b|এটা|এটির|এটার|ওটার|এই পণ্য/.test(q);
    if (followUp) {
      try { products = retrieve([await catalog.get(productId)], intent); }
      catch (err) { if (err.status !== 404) throw err; products = []; }
    } else {
      const { items } = await catalog.list({ limit: 48, sort: intent.cheap || intent.maxPrice != null ? 'price_asc' : 'newest' });
      products = retrieve(items, intent);
    }
    if (!products.length) return reply(bn ? 'দেখা পণ্যগুলোর মধ্যে মিল পাইনি। অন্য নাম বা বাজেট দিয়ে খুঁজুন।' : 'No match in the items checked. Try another product name or budget.');
    const facts = products.map((p) => ({ name: p.name, category: p.category, material: p.material, district: p.district }));
    const intro = await describe?.({ language: bn ? 'Bengali' : 'English', topic: 'Matching pottery', products: facts });
    const format = (n) => n.toLocaleString(bn ? 'bn-BD' : 'en-BD');
    const lines = products.map((p) => bn
      ? p.name + ' — ৳' + format(p.price) + ', মজুত ' + format(p.stock) + 'টি।'
      : p.name + ' — ৳' + format(p.price) + ', ' + format(p.stock) + ' in stock.');
    return reply([intro, ...lines].filter(Boolean).join('\n'), products, bn ? 'মাটির দোকান' : 'Mati catalogue', Boolean(intro));
  };
}
