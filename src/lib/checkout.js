import {loadCart, saveCart, cartItems, cartTotal} from './cart.js';
import {canBuy, money, escapeHTML as e, photo, whatsappURL, icon} from './ui.js';
import {clampQuantity} from './whatsapp.js';

export function checkoutMessage(items, subtotal, shipping, fields) {
  return [
    'Hi MA Headware! Please confirm my order:',
    ...items.map(({product:p, quantity}) =>
      quantity + ' × ' + p.name + ' · ' + p.colour + ' (' + (p.sku || p.slug) + ') — ' + money(quantity * p.price)),
    'Subtotal: ' + money(subtotal),
    shipping == null ? 'Delivery charge: please confirm' : 'Delivery: ' + money(shipping) + '\nTotal: ' + money(subtotal + shipping),
    '', fields.customer, fields.phone, fields.address + ', ' + fields.city,
    'Payment preference: ' + fields.payment,
    fields.notes && 'Notes: ' + fields.notes,
  ].filter(line => line !== undefined && line !== false).join('\n').trim();
}

export function setupCheckout(catalog, openDialog, getQuantity) {
  const {products, settings} = catalog;
  const dialog = document.querySelector('#cart');
  const title = dialog.querySelector('h2');
  const body = dialog.querySelector('#bag-items');
  const footer = dialog.querySelector('#bag-summary');
  const form = dialog.querySelector('form');
  const review = dialog.querySelector('pre');
  const count = document.querySelector('#bag-count');
  const shipping = settings.shippingCharge;
  const methods = settings.paymentMethods.filter(m => m.enabled !== false && m.title);
  for (const m of methods) form.elements.payment.add(new Option(m.title));
  if (!methods.length) form.elements.payment.add(new Option('Confirm on WhatsApp'));

  const cart = Object.create(null);
  for (const {product, id, quantity} of cartItems(loadCart(), products)) {
    if (canBuy(product)) cart[id] = clampQuantity(quantity, product);
  }

  function updateCount() {
    saveCart(cart);
    const total = Object.values(cart).reduce((a,b) => a+b, 0);
    count.textContent = total;
    document.querySelector('#cart-open').setAttribute('aria-label', 'Cart, ' + total + (total === 1 ? ' item' : ' items'));
  }
  updateCount();
  document.querySelector("#cart-open").disabled = false;

  function draw(step = 'cart', notice = '') {
    const items = cartItems(cart, products);
    const subtotal = cartTotal(cart, products);
    const editing = step === 'cart';
    const details = step === 'details';
    title.textContent = editing ? 'Your cart' : details ? 'Delivery details' : 'Review order';
    form.hidden = !details;
    review.hidden = step !== 'review';
    body.hidden = !editing;
    if (editing) {
      body.innerHTML = (notice ? '<p role="status">' + e(notice) + '</p>' : '') +
        items.map(({product:p, id, quantity}) => `
          <article class="bag-item" data-item="${e(id)}">
            ${photo(p, {sizes:'80px'})}
            <div><h3>${e(p.name)}</h3><p>${e(p.colour)}</p><strong>${money(quantity*p.price)}</strong>
            <div class="quantity-control">
              <button data-change="-1" aria-label="Decrease ${e(p.name)}" ${quantity===1?'disabled':''}>−</button>
              <span>${quantity}</span>
              <button data-change="1" aria-label="Increase ${e(p.name)}" ${quantity===clampQuantity(10,p)?'disabled':''}>+</button>
              <button class="remove-item" data-change="0">Remove</button>
            </div></div>
          </article>`).join('');
    }
    if (!items.length) {
      body.innerHTML = '<p>Your cart is empty.</p><a class="button primary" href="/shop" data-link data-shop>Shop caps</a>';
      footer.innerHTML = '';
      return;
    }
    const summary = `<div class="summary-line">Subtotal <strong>${money(subtotal)}</strong></div>
      <div class="summary-line">Delivery <strong>${shipping == null ? 'To be confirmed' : money(shipping)}</strong></div>
      ${shipping == null ? '' : '<div class="summary-line total">Total <strong>'+money(subtotal+shipping)+'</strong></div>'}`;
    let action;
    if (editing) {
      action = '<button class="button primary" data-step="details">Checkout '+icon('arrow')+'</button><button data-close>Continue shopping</button>';
    } else if (details) {
      action = '<button class="button primary" form="delivery">Review order</button><button data-step="cart">Back to cart</button>';
    } else {
      const fields = Object.fromEntries([...new FormData(form)].map(([k,v]) => [k,v.trim()]));
      review.textContent = checkoutMessage(items, subtotal, shipping, fields);
      const href = whatsappURL(settings.whatsappNumber, review.textContent);
      action = '<p>Send this message in WhatsApp. MA Headware will confirm availability and the final total before dispatch.</p>' +
        (href ? '<a class="button primary" target="_blank" rel="noreferrer" href="'+e(href)+'">Continue to WhatsApp '+icon('whatsapp')+'</a>' : '<p>WhatsApp is unavailable.</p>') +
        '<button data-step="details">Edit details</button>';
    }
    footer.innerHTML = summary + action;
    dialog.scrollTop = 0;
    if (dialog.open) title.focus();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    draw('review');
  });
  dialog.addEventListener('close', () => {
    form.reset();
    review.textContent = '';
    footer.replaceChildren();
  });
  document.addEventListener('click', event => {
    const btn = event.target.closest('button, [data-shop]');
    if (!btn) return;
    if (btn.hasAttribute('data-shop')) dialog.close();
    if (btn.id === 'cart-open' || btn.dataset.add) {
      let notice = '';
      if (btn.dataset.add) {
        const id = btn.dataset.add;
        const p = products.find(item => item.id === id);
        if (!canBuy(p)) return;
        const desired = (cart[id] || 0) + (btn.hasAttribute('data-pdp') ? getQuantity() : 1);
        cart[id] = clampQuantity(desired, p);
        if (cart[id] < desired) notice = 'Maximum quantity for ' + p.name + ' is ' + cart[id] + '.';
        updateCount();
      }
      draw('cart', notice);
      openDialog(dialog);
    } else if (btn.dataset.change) {
      const id = btn.closest('[data-item]').dataset.item;
      const delta = Number(btn.dataset.change);
      if (delta) cart[id] = clampQuantity(cart[id] + delta, products.find(p => p.id === id));
      else delete cart[id];
      updateCount();
      draw();
    } else if (btn.dataset.step) draw(btn.dataset.step);
  });
}
