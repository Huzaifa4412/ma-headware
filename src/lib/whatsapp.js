// WhatsApp hand-off: every button opens a chat with MA Headware (wa.me click-to-chat)
// with a message already written for the page the shopper is on, so the merchant
// gets the product, colour, SKU, quantity, price and page link without asking.
// No DOM or `location` here: callers pass the page URL in.
import {money, whatsappURL} from './ui.js';

export const MAX_ORDER_QUANTITY = 10;

/** "+92 331 8731586" style display for a Pakistani number; other numbers as +digits. */
export function formatPhone(number) {
  const digits = String(number || '').replace(/\D+/g, '');
  if (!digits) return '';
  const m = digits.match(/^92(\d{3})(\d{7})$/);
  return m ? '+92 ' + m[1] + ' ' + m[2] : '+' + digits;
}

const productLabel = (p) => p.name + (p.colour ? ' — ' + p.colour : '');
const isSoldOut = (p) => p.stockStatus === 'sold-out' || p.stockQuantity === 0;

export function clampQuantity(value, p) {
  const n = Math.floor(Number(value));
  const stockCap = Number.isInteger(p?.stockQuantity) && p.stockQuantity > 0 ? p.stockQuantity : MAX_ORDER_QUANTITY;
  return Math.min(Math.max(Number.isFinite(n) ? n : 1, 1), Math.min(stockCap, MAX_ORDER_QUANTITY));
}

function paymentLine(settings) {
  const titles = (settings?.paymentMethods || []).filter((m) => m && m.enabled !== false && m.title).map((m) => m.title);
  return 'Payment (' + (titles.length ? titles.join(' / ') : 'Cash on delivery') + '): ';
}

/** The order message for one product. */
export function orderMessage(p, {quantity = 1, url = '', settings = {}} = {}) {
  const qty = clampQuantity(quantity, p);
  const lines = [];

  if (isSoldOut(p)) {
    lines.push('Hi MA Headware! Is this cap coming back in stock?', '', '*' + productLabel(p) + '*');
    if (p.sku) lines.push('SKU: ' + p.sku);
    if (url) lines.push('Link: ' + url);
    return lines.join('\n');
  }

  lines.push("Hi MA Headware! I'd like to order:", '', '*' + productLabel(p) + '*');
  if (p.sku) lines.push('SKU: ' + p.sku);
  lines.push('Quantity: ' + qty);
  if (Number.isInteger(p.price)) {
    const offer = p.discount?.enabled && p.discount?.label ? ' (' + p.discount.label + ')' : '';
    lines.push(
      'Price: ' + money(p.price) + (qty > 1 ? ' each, ' + money(p.price * qty) + ' total' : '') + offer,
    );
  } else {
    lines.push('Price: please confirm');
  }
  if (url) lines.push('Link: ' + url);
  lines.push('', 'My details:', 'Name: ', 'City: ', 'Address: ', paymentLine(settings));
  return lines.join('\n');
}

export function orderLink(number, p, options) {
  return whatsappURL(number, orderMessage(p, options));
}

/** A sizing / fit question about one product. */
export function sizingLink(number, p, url = '') {
  return whatsappURL(
    number,
    'Hi MA Headware! I have a sizing question about *' + productLabel(p) + '*.' + (url ? '\nLink: ' + url : ''),
  );
}

/** The message for the floating chat button, based on the page being viewed. */
export function pageMessage({kind, title = '', url = ''} = {}) {
  if (kind === 'collection') {
    const name = /^the\s/i.test(title) ? title : 'the ' + title;
    return "Hi MA Headware! I'm looking at " + name + '.' + (url ? '\n' + url : '');
  }
  if (kind === 'shop') return "Hi MA Headware! I'd like help choosing a cap." + (url ? '\n' + url : '');
  if (kind === 'info') return 'Hi MA Headware! I have a question about ' + title.toLowerCase() + '.';
  return 'Hi MA Headware! I have a question about your caps.';
}
