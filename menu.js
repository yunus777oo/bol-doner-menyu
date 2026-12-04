"use strict";

const products = Array.from(document.querySelectorAll(".product[data-id]"), card => ({
  id: card.dataset.id,
  name: card.querySelector("h4").textContent,
  price: Number(card.dataset.price),
}));
const storageKey = "bol-doner-cart-v1";
const maxQuantity = 99;
const decimal = new Intl.NumberFormat("az-AZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = cents => decimal.format(cents / 100) + " AZN";
const cart = new Map();
const cartDialog = document.querySelector("#cart");
const menu = document.querySelector("#menu-items");
const cartItems = document.querySelector("#cart-items");
const filters = document.querySelector("#filters");
const status = document.querySelector("#status");
const selectionDock = document.querySelector("#selection-dock");
const waiterNote = document.querySelector("#waiter-note");
const topCount = document.querySelector("#cart-count");
const dockTotal = document.querySelector("#dock-total");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionEasing = "cubic-bezier(.2,.75,.25,1)";
const runningMotion = new WeakMap();

function animate(element, frames, options) {
  if (reducedMotion.matches || typeof element?.animate !== "function") return;
  runningMotion.get(element)?.cancel();
  runningMotion.set(element, element.animate(frames, { easing: motionEasing, ...options }));
}

function pulseSelection(button, hadSelection) {
  animate(button, [
    { transform: "scale(1)" },
    { transform: "scale(.9)", offset: .29 },
    { transform: "scale(1)" },
  ], { duration: 240 });
  animate(topCount, [{ transform: "scale(.86)" }, { transform: "scale(1)" }], { duration: 220 });
  if (hadSelection) animate(dockTotal, [{ opacity: .55 }, { opacity: 1 }], { duration: 230 });
}


try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  for (const product of products) {
    const quantity = saved?.[product.id];
    if (Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity) cart.set(product.id, quantity);
  }
} catch {
  // The cart still works in memory if local storage is unavailable.
}

document.addEventListener("error", event => {
  const image = event.target;
  if (!image.matches?.(".product-photo img")) return;
  image.hidden = true;
  image.closest(".product-photo")?.classList.add("photo-fallback");
}, true);
for (const stepper of menu.querySelectorAll("[data-stepper]")) stepper.hidden = false;

function renderCart() {
  const active = document.activeElement;
  const focusedId = active?.dataset.product;
  const focusedChange = active?.dataset.change;
  const rows = products.filter(product => cart.has(product.id));
  let total = 0;
  let count = 0;
  cartItems.innerHTML = rows.map(product => {
    const quantity = cart.get(product.id);
    const subtotal = quantity * product.price;
    total += subtotal;
    count += quantity;
    return `<div class="cart-row">
      <div>
        <h3>${product.name}</h3>
        <span class="cart-unit">${quantity} × ${money(product.price)}</span>
      </div>
      <strong class="price cart-subtotal">${money(subtotal)}</strong>
      <div class="quantity" aria-label="${product.name} sayı">
        <button type="button" class="square" data-product="${product.id}" data-change="-1" aria-label="${product.name} sayını azalt">−</button>
        <span>${quantity}</span>
        <button type="button" class="square" data-product="${product.id}" data-change="1" aria-label="${product.name} sayını artır">+</button>
      </div>
    </div>`;
  }).join("") || '<p class="empty">Hələ məhsul seçməmisiniz.</p>';
  topCount.textContent = count;
  document.querySelector("#cart-summary-count").textContent = count ? `${count} ədəd məhsul` : "";
  document.querySelector("#cart-total").textContent = money(total);
  selectionDock.hidden = count === 0;
  waiterNote.hidden = count === 0;
  document.querySelector("#dock-count").textContent = "(" + count + ")";
  dockTotal.textContent = money(total);

  for (const stepper of menu.querySelectorAll("[data-stepper]")) {
    const quantity = cart.get(stepper.dataset.stepper) || 0;
    const minus = stepper.querySelector(".step-down");
    const count = stepper.querySelector(".product-count");
    const plus = stepper.querySelector(".step-up");
    const clearingFocusedButton = active === minus && quantity === 0;
    count.textContent = quantity;
    count.hidden = quantity === 0;
    minus.hidden = quantity === 0;
    stepper.classList.toggle("has-quantity", quantity > 0);
    if (clearingFocusedButton) plus.focus({ preventScroll: true });
  }

  if (focusedId) {
    const next = cartItems.querySelector(`[data-product="${focusedId}"][data-change="${focusedChange}"]`)
      || cartItems.querySelector("button")
      || cartDialog.querySelector("form button");
    next.focus();
  }
}

function changeQuantity(id, difference) {
  const product = products.find(item => item.id === id);
  const quantity = (cart.get(id) || 0) + difference;
  if (!product || quantity < 0) return false;
  if (quantity > maxQuantity) {
    status.textContent = `Bir məhsuldan ən çox ${maxQuantity} ədəd əlavə etmək olar.`;
    return;
  }
  if (quantity > 0) cart.set(id, quantity);
  else cart.delete(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(cart)));
  } catch {
    // Quantity changes remain available for the current page.
  }
  renderCart();
  status.textContent = `${product.name}. Seçimdə ${quantity} ədəd.`;
  return true;
}

filters.addEventListener("click", event => {
  const button = event.target.closest("[data-filter]");
  if (!button || button.getAttribute("aria-pressed") === "true") return;
  for (const filter of filters.querySelectorAll("[data-filter]")) {
    filter.setAttribute("aria-pressed", String(filter === button));
  }
  for (const section of menu.children) {
    section.hidden = button.dataset.filter !== section.dataset.group;
    if (!section.hidden) {
      section.querySelectorAll(".product").forEach((card, index) => {
        animate(card, [
          { opacity: .65, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 240, delay: Math.min(index, 5) * 26 });
      });
    }
  }
  if (menu.getBoundingClientRect().top < filters.getBoundingClientRect().top) {
    menu.scrollIntoView({ block: "start" });
  }
});

menu.addEventListener("click", event => {
  const button = event.target.closest("[data-menu-change]");
  if (!button) return;
  const stepper = button.closest("[data-stepper]");
  const hadSelection = !selectionDock.hidden;
  if (changeQuantity(stepper.dataset.stepper, Number(button.dataset.menuChange))) {
    pulseSelection(button.hidden ? stepper.querySelector(".step-up") : button, hadSelection);
  }
});

cartItems.addEventListener("click", event => {
  const button = event.target.closest("[data-change]");
  if (button) changeQuantity(button.dataset.product, Number(button.dataset.change));
});

for (const selector of ["#open-cart", "#open-dock-cart"]) {
  document.querySelector(selector).addEventListener("click", () => cartDialog.showModal());
}
cartDialog.addEventListener("click", event => {
  if (event.target !== cartDialog) return;
  const { left, right, top, bottom } = cartDialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    cartDialog.close();
  }
});

cartDialog.addEventListener("close", () => {
  if (selectionDock.hidden && document.activeElement === document.body) {
    document.querySelector("#open-cart").focus();
  }
});

renderCart();


waiterNote.addEventListener("click", () => {
  const rows = products.filter(product => cart.has(product.id));
  if (!rows.length) return;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 460 + 140 * rows.length;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#b3201a";
  ctx.fillRect(0, 0, 960, 165);
  function label(value, x, y, font, color, align = "left", width = 860) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, width);
  }
  label("BOL DÖNƏR", 48, 56, "800 33px Archivo, Arial", "#f2b320");
  label("Sifariş", 48, 133, "900 70px Archivo, Arial", "#ffffff");
  let y = 165;
  let total = 0;
  const lines = ["Bol Dönər · Sifariş"];
  for (const product of rows) {
    const qty = cart.get(product.id);
    const subtotal = qty * product.price;
    total += subtotal;
    label(qty + " × " + product.name, 48, y + 66, "800 54px Archivo, Arial", "#3a1e14");
    label(money(product.price) + " / ədəd", 48, y + 116, "35px Archivo, Arial", "#6f5b50");
    label(money(subtotal), 912, y + 116, "800 40px Archivo, Arial", "#3a1e14", "right");
    lines.push(qty + " × " + product.name + " — " + money(subtotal));
    y += 140;
    ctx.fillStyle = "#e7dccb";
    ctx.fillRect(48, y - 1, 864, 2);
  }
  label("Yekun", 48, y + 101, "800 54px Archivo, Arial", "#3a1e14");
  label(money(total), 912, y + 101, "900 64px Archivo, Arial", "#b3201a", "right", 630);
  label("WhatsApp", 48, y + 209, "32px Archivo, Arial", "#6f5b50");
  label("051 562 14 60", 48, y + 260, "800 45px Archivo, Arial", "#3a1e14");
  lines.push("Yekun: " + money(total));
  const png = canvas.toDataURL("image/png");
  const image = document.querySelector("#receipt-image");
  image.src = png;
  image.alt = lines.join(". ") + ". WhatsApp 051 562 14 60";
  document.querySelector("#save-receipt").href = png;
  document.querySelector("#send-order").href = "https://wa.me/994515621460?text=" + encodeURIComponent(lines.join("\n"));
  document.querySelector("#receipt").showModal();
});


