// Initial normalized tables matching the ER Diagram exactly:
// 1. Category(Category_ID PK, CategoryName)
// 2. Food(Food_ID PK, Category_ID FK, FoodName, Price)
// 3. Customer(Customer_ID PK, Name, Phone, Address)
// 4. Orders(Order_ID PK, Customer_ID FK, OrderDate, TotalAmount)
// 5. OrderDetail(OrderDetail_ID PK, Order_ID FK, Food_ID FK, UnitPrice)

const SEED_CATEGORIES = [
  { Category_ID: 1, CategoryName: "อาหารจานเดียว" },
  { Category_ID: 2, CategoryName: "กับข้าว" },
  { Category_ID: 3, CategoryName: "เครื่องดื่ม" }
];

const SEED_FOODS = [
  { Food_ID: 1, Category_ID: 1, FoodName: "ข้าวกะเพราไก่", Price: 55.0 },
  { Food_ID: 2, Category_ID: 1, FoodName: "ผัดไทยกุ้งสด", Price: 69.0 },
  { Food_ID: 3, Category_ID: 1, FoodName: "ข้าวผัดหมู", Price: 50.0 },
  { Food_ID: 4, Category_ID: 2, FoodName: "ต้มยำกุ้ง", Price: 89.0 },
  { Food_ID: 5, Category_ID: 3, FoodName: "ชาไทย", Price: 35.0 },
  { Food_ID: 6, Category_ID: 3, FoodName: "น้ำมะนาว", Price: 30.0 }
];

// Display-only metadata kept separate so the 5 tables remain pure
const FOOD_META = {
  1: { emoji: "🍛", desc: "กะเพราไก่รสเข้มข้น เสิร์ฟพร้อมข้าวสวย", originalPrice: 65, recommended: true, badge: "ขายดี" },
  2: { emoji: "🍤", desc: "เส้นเหนียวนุ่ม ผัดกับซอสสูตรพิเศษ", originalPrice: 85, recommended: true, badge: "ลดพิเศษ" },
  3: { emoji: "🍚", desc: "ข้าวผัดหอมกระทะ ใส่หมูและผัก", recommended: false },
  4: { emoji: "🍲", desc: "ต้มยำรสจัดจ้าน หอมสมุนไพรไทย", originalPrice: 109, recommended: true, badge: "แนะนำ" },
  5: { emoji: "🧋", desc: "ชาไทยหอมหวาน เย็นสดชื่น", recommended: true, badge: "คู่หูสุดคุ้ม" },
  6: { emoji: "🍋", desc: "น้ำมะนาวเปรี้ยวหวาน ดื่มง่าย", recommended: false }
};

// Frontend-only promotion helpers used when calculating Orders.TotalAmount
const PROMOS = {
  AROY10: {
    code: "AROY10",
    title: "ลด 10% ทั้งออเดอร์",
    minSpend: 100,
    type: "percent",
    value: 10,
    maxDiscount: 50,
    description: "ลด 10% สูงสุด ฿50 เมื่อสั่งอาหารครบ ฿100"
  },
  FREE30: {
    code: "FREE30",
    title: "ส่วนลดทันที ฿30",
    minSpend: 150,
    type: "fixed",
    value: 30,
    description: "ลดทันที ฿30 เมื่อสั่งอาหารครบ ฿150"
  },
  COMBO20: {
    code: "COMBO20",
    title: "เซตอิ่มคู่ลด ฿20",
    minSpend: 80,
    requireCombo: true,
    type: "fixed",
    value: 20,
    description: "ลด ฿20 เมื่อสั่งอาหาร + เครื่องดื่ม ครบ ฿80"
  }
};

const STORAGE_KEYS = {
  db: "foodOrderingDB",
  cart: "demoCart",
  promo: "demoPromo",
  messages: "demoMessages"
};

function createEmptyDB() {
  return {
    Customer: [],
    Category: SEED_CATEGORIES.map(c => ({ ...c })),
    Food: SEED_FOODS.map(f => ({ ...f })),
    Orders: [],
    OrderDetail: []
  };
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function loadDB() {
  const saved = readStorage(STORAGE_KEYS.db, null);
  if (
    !saved ||
    !Array.isArray(saved.Customer) ||
    !Array.isArray(saved.Category) ||
    !Array.isArray(saved.Food) ||
    !Array.isArray(saved.Orders) ||
    !Array.isArray(saved.OrderDetail)
  ) {
    const fresh = createEmptyDB();
    writeStorage(STORAGE_KEYS.db, fresh);
    return fresh;
  }
  const hasExtraSeedFoods =
    saved.Food.length === 9 &&
    saved.Food.some(f => f.Food_ID === 7 && f.FoodName === "ข้าวไข่เจียวหมูสับ");
  if (hasExtraSeedFoods && !saved.OrderDetail.some(d => Number(d.Food_ID) > 6)) {
    saved.Food = SEED_FOODS.map(f => ({ ...f }));
    writeStorage(STORAGE_KEYS.db, saved);
  }
  return saved;
}

function saveDB() {
  writeStorage(STORAGE_KEYS.db, db);
}

function nextId(rows, pkField) {
  return rows.reduce((max, row) => Math.max(max, Number(row[pkField]) || 0), 0) + 1;
}

function todayISODate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const money = n => "฿" + Number(n || 0).toLocaleString("th-TH");
const moneyFloat = n => "฿" + Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let db = loadDB();
let cart = readStorage(STORAGE_KEYS.cart, {});
let appliedPromo = String(readStorage(STORAGE_KEYS.promo, "") || "").toUpperCase();
let activeCategoryId = 0; // 0 = ทั้งหมด
let toastTimer = null;

// Clean unknown Food_IDs from cart
Object.keys(cart).forEach(id => {
  if (!db.Food.some(f => f.Food_ID === Number(id)) || Number(cart[id]) <= 0) {
    delete cart[id];
  }
});

function getCategoryName(categoryId) {
  const cat = db.Category.find(c => c.Category_ID === Number(categoryId));
  return cat ? cat.CategoryName : "-";
}

function showToast(message) {
  let toast = document.querySelector("#toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function getCartEntries() {
  return Object.entries(cart)
    .map(([id, qty]) => {
      const food = db.Food.find(f => f.Food_ID === Number(id));
      return food ? { food, qty: Number(qty) } : null;
    })
    .filter(item => item && item.qty > 0);
}

function evaluatePromo(code, entries, subtotal) {
  if (!code) {
    return { valid: false, discount: 0, message: "", tone: "" };
  }
  const promo = PROMOS[code.toUpperCase()];
  if (!promo) {
    return {
      valid: false,
      discount: 0,
      message: `ไม่พบโค้ดส่วนลด "${code}"`,
      tone: "err"
    };
  }
  if (!entries.length) {
    return {
      valid: false,
      discount: 0,
      message: `เตรียมใช้โค้ด ${promo.code} แล้ว (${promo.description})`,
      tone: "warn"
    };
  }
  if (subtotal < promo.minSpend) {
    const need = promo.minSpend - subtotal;
    return {
      valid: false,
      discount: 0,
      message: `โค้ด ${promo.code} ต้องสั่งเพิ่มอีก ${money(need)} เพื่อรับส่วนลด`,
      tone: "warn"
    };
  }
  if (promo.requireCombo) {
    const hasDrink = entries.some(e => e.food.Category_ID === 3);
    const hasFood = entries.some(e => e.food.Category_ID !== 3);
    if (!hasDrink || !hasFood) {
      return {
        valid: false,
        discount: 0,
        message: `โค้ด ${promo.code} ใช้ได้เมื่อมีทั้งอาหารและเครื่องดื่มในตะกร้า`,
        tone: "warn"
      };
    }
  }
  let discount =
    promo.type === "percent"
      ? Math.round((subtotal * promo.value) / 100)
      : promo.value;
  if (promo.maxDiscount) {
    discount = Math.min(discount, promo.maxDiscount);
  }
  discount = Math.min(discount, subtotal);
  return {
    valid: true,
    discount,
    message: `ใช้โค้ด ${promo.code} สำเร็จ! ประหยัด ${money(discount)} (หักจาก TotalAmount)`,
    tone: "ok"
  };
}

function getOrderTotals() {
  const entries = getCartEntries();
  const count = entries.reduce((sum, e) => sum + e.qty, 0);
  const subtotal = entries.reduce((sum, e) => sum + e.food.Price * e.qty, 0);
  const promoResult = evaluatePromo(appliedPromo, entries, subtotal);
  const discount = promoResult.valid ? promoResult.discount : 0;
  // Orders.TotalAmount is Int in the ER diagram
  const totalAmount = Math.max(0, Math.round(subtotal - discount));
  return { entries, count, subtotal, promoResult, discount, totalAmount };
}

function renderFoodCard(food) {
  const meta = FOOD_META[food.Food_ID] || { emoji: "🍽️", desc: "", recommended: false };
  const categoryName = getCategoryName(food.Category_ID);
  const hasDiscount = meta.originalPrice && meta.originalPrice > food.Price;
  const percentOff = hasDiscount
    ? Math.round(((meta.originalPrice - food.Price) / meta.originalPrice) * 100)
    : 0;

  const badges = [];
  if (hasDiscount) {
    badges.push(`<span class="badge sale">ลด ${percentOff}%</span>`);
  }
  if (meta.badge) {
    badges.push(`<span class="badge">${escapeHtml(meta.badge)}</span>`);
  }

  return `
    <article class="food-card">
      ${badges.length ? `<div class="food-badges">${badges.join("")}</div>` : ""}
      <div class="food-emoji" aria-hidden="true">${meta.emoji}</div>
      <div class="food-info">
        <span class="food-category">${escapeHtml(categoryName)}</span>
        <h3>${escapeHtml(food.FoodName)}</h3>
        <p>${escapeHtml(meta.desc)}</p>
        <div class="food-bottom">
          <div class="price-wrap">
            <span class="price">${money(food.Price)}</span>
            ${hasDiscount ? `<span class="old-price">${money(meta.originalPrice)}</span>` : ""}
          </div>
          <button class="add-btn" type="button" onclick="addToCart(${food.Food_ID})">+ เพิ่ม</button>
        </div>
      </div>
    </article>
  `;
}

function renderCategoryFilters() {
  const container = document.querySelector("#category-filters");
  if (!container) return;
  const buttons = [
    `<button class="pill-btn ${activeCategoryId === 0 ? "active" : ""}" type="button" onclick="setCategory(0)">ทั้งหมด</button>`,
    ...db.Category.map(
      c =>
        `<button class="pill-btn ${activeCategoryId === c.Category_ID ? "active" : ""}" type="button" onclick="setCategory(${c.Category_ID})">${escapeHtml(c.CategoryName)}</button>`
    )
  ];
  container.innerHTML = buttons.join("");
}

function setCategory(categoryId) {
  activeCategoryId = Number(categoryId) || 0;
  renderCategoryFilters();
  renderMenu();
}

function renderRecommended() {
  const target = document.querySelector("#recommended-list");
  if (!target) return;
  const recommended = db.Food.filter(f => (FOOD_META[f.Food_ID] || {}).recommended);
  target.innerHTML = recommended.map(renderFoodCard).join("");
}

function renderMenu() {
  const target = document.querySelector("#menu-list");
  if (!target) return;
  const searchInput = document.querySelector("#search");
  const q = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const filtered = db.Food.filter(f => {
    const categoryName = getCategoryName(f.Category_ID);
    const meta = FOOD_META[f.Food_ID] || {};
    const matchCategory = activeCategoryId === 0 || f.Category_ID === activeCategoryId;
    const matchSearch =
      !q ||
      (f.FoodName + " " + categoryName + " " + (meta.desc || "")).toLowerCase().includes(q);
    return matchCategory && matchSearch;
  });

  target.innerHTML = filtered.length
    ? filtered.map(renderFoodCard).join("")
    : '<p class="empty-state">ไม่พบเมนูที่ค้นหา ลองเปลี่ยนคำค้นหรือเลือกหมวดหมู่ "ทั้งหมด"</p>';
}

function updateCartBadge() {
  const badge = document.querySelector("#cart-count");
  if (!badge) return;
  const count = getCartEntries().reduce((sum, e) => sum + e.qty, 0);
  badge.textContent = count;
}

function renderCart() {
  updateCartBadge();
  const cartList = document.querySelector("#cart-list");
  if (!cartList) return;

  const { entries, subtotal, promoResult, discount, totalAmount } = getOrderTotals();

  cartList.innerHTML = entries.length
    ? entries
        .map(
          ({ food, qty }) => `
      <div class="cart-item">
        <div>
          <strong>${escapeHtml(food.FoodName)}</strong><br>
          <small>UnitPrice: ${moneyFloat(food.Price)} × ${qty} แถว OrderDetail = ${money(food.Price * qty)}</small>
        </div>
        <div class="cart-item-actions">
          <div class="qty">
            <button type="button" aria-label="ลดจำนวน" onclick="changeQty(${food.Food_ID}, -1)">−</button>
            <b>${qty}</b>
            <button type="button" aria-label="เพิ่มจำนวน" onclick="changeQty(${food.Food_ID}, 1)">+</button>
          </div>
          <button class="remove-btn" type="button" aria-label="ลบรายการ" onclick="removeItem(${food.Food_ID})">ลบ</button>
        </div>
      </div>`
        )
        .join("")
    : '<p class="empty-state">ยังไม่มีสินค้าในตะกร้า เลือกเมนูอาหารด้านบนเพื่อเริ่มสั่งซื้อ</p>';

  const subtotalEl = document.querySelector("#subtotal");
  const discountEl = document.querySelector("#discount");
  const discountRow = document.querySelector("#discount-row");
  const totalEl = document.querySelector("#total");
  const promoInput = document.querySelector("#promo-input");
  const promoStatus = document.querySelector("#promo-status");
  const clearPromoBtn = document.querySelector("#clear-promo-btn");

  if (subtotalEl) subtotalEl.textContent = money(subtotal);
  if (discountEl) discountEl.textContent = "-" + money(discount);
  if (discountRow) discountRow.classList.toggle("hidden", discount <= 0);
  if (totalEl) totalEl.textContent = money(totalAmount);
  if (promoInput && document.activeElement !== promoInput) {
    promoInput.value = appliedPromo;
  }
  if (clearPromoBtn) {
    clearPromoBtn.classList.toggle("hidden", !appliedPromo);
  }
  if (promoStatus) {
    promoStatus.className = "promo-status" + (promoResult.tone ? " " + promoResult.tone : "");
    promoStatus.textContent = promoResult.message;
  }
}

function addToCart(foodId) {
  const food = db.Food.find(f => f.Food_ID === Number(foodId));
  if (!food) return;
  cart[food.Food_ID] = (cart[food.Food_ID] || 0) + 1;
  writeStorage(STORAGE_KEYS.cart, cart);
  renderCart();
  showToast(`เพิ่ม "${food.FoodName}" ลงตะกร้าแล้ว`);
}

function changeQty(foodId, delta) {
  cart[foodId] = (cart[foodId] || 0) + delta;
  if (cart[foodId] <= 0) {
    delete cart[foodId];
  }
  writeStorage(STORAGE_KEYS.cart, cart);
  renderCart();
}

function removeItem(foodId) {
  delete cart[foodId];
  writeStorage(STORAGE_KEYS.cart, cart);
  renderCart();
}

function usePromoFromHome(code) {
  const normalized = String(code || "").toUpperCase();
  if (!PROMOS[normalized]) return;
  appliedPromo = normalized;
  writeStorage(STORAGE_KEYS.promo, appliedPromo);

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(normalized).catch(() => {});
  }
  showToast(`เลือกโค้ด ${normalized} แล้ว! ไปใช้ได้ที่หน้าสั่งซื้อ`);
}

function applyPromo(code) {
  const promoInput = document.querySelector("#promo-input");
  const normalized = String(code ?? (promoInput ? promoInput.value : ""))
    .trim()
    .toUpperCase();
  const promoStatus = document.querySelector("#promo-status");

  if (!normalized) {
    appliedPromo = "";
    writeStorage(STORAGE_KEYS.promo, "");
    renderCart();
    return;
  }
  if (!PROMOS[normalized]) {
    if (promoStatus) {
      promoStatus.className = "promo-status err";
      promoStatus.textContent = `ไม่พบโค้ด "${normalized}" ลองใช้ AROY10, FREE30 หรือ COMBO20`;
    }
    return;
  }
  appliedPromo = normalized;
  writeStorage(STORAGE_KEYS.promo, appliedPromo);
  if (promoInput) promoInput.value = normalized;
  renderCart();
  showToast(`บันทึกโค้ดส่วนลด ${normalized} แล้ว`);
}

function clearPromo() {
  appliedPromo = "";
  writeStorage(STORAGE_KEYS.promo, "");
  const promoInput = document.querySelector("#promo-input");
  if (promoInput) promoInput.value = "";
  renderCart();
}

function renderHistory() {
  const target = document.querySelector("#order-history");
  if (!target) return;
  const clearBtn = document.querySelector("#clear-history-btn");
  if (clearBtn) clearBtn.classList.toggle("hidden", db.Orders.length === 0);

  if (!db.Orders.length) {
    target.innerHTML = '<p class="empty-state">ยังไม่มีรายการสั่งซื้อในตาราง Orders</p>';
    return;
  }

  target.innerHTML = db.Orders
    .slice()
    .reverse()
    .map(order => {
      const customer = db.Customer.find(c => c.Customer_ID === order.Customer_ID) || {};
      const details = db.OrderDetail.filter(d => d.Order_ID === order.Order_ID);
      const rawSum = details.reduce((s, d) => s + Number(d.UnitPrice), 0);
      const diff = rawSum - Number(order.TotalAmount);

      const detailRows = details
        .map(d => {
          const food = db.Food.find(f => f.Food_ID === d.Food_ID) || {};
          const catName = getCategoryName(food.Category_ID);
          return `
            <div class="detail-line">
              <span>OrderDetail_ID #${d.OrderDetail_ID} · <b>${escapeHtml(food.FoodName || "Food #" + d.Food_ID)}</b> <small class="muted">(${escapeHtml(catName)})</small></span>
              <span>${moneyFloat(d.UnitPrice)}</span>
            </div>`;
        })
        .join("");

      return `
        <article class="history-card">
          <div class="history-top">
            <strong>Order_ID #${order.Order_ID}</strong>
            <span class="status-badge">OrderDate: ${escapeHtml(order.OrderDate)}</span>
          </div>
          <div class="history-meta">
            <div>Customer_ID: <b>#${order.Customer_ID}</b></div>
            <div>Name: <b>${escapeHtml(customer.Name || "-")}</b></div>
            <div>Phone: ${escapeHtml(customer.Phone ?? "-")}</div>
            <div>Address: ${escapeHtml(customer.Address || "-")}</div>
          </div>
          <div class="history-items">
            <b>OrderDetail (${details.length} แถว):</b>
            <div class="detail-list">${detailRows}</div>
          </div>
          <div class="history-bottom">
            <span class="muted">
              ผลรวม UnitPrice ${money(rawSum)}
              ${diff > 0 ? ` · ส่วนลดโปรโมชั่น −${money(diff)}` : ""}
            </span>
            <strong>TotalAmount: ${money(order.TotalAmount)}</strong>
          </div>
        </article>`;
    })
    .join("");
}

function renderContactMessages() {
  const target = document.querySelector("#recent-messages");
  if (!target) return;
  const messages = readStorage(STORAGE_KEYS.messages, []);
  if (!messages.length) {
    target.innerHTML = "";
    return;
  }
  target.innerHTML = `
    <div style="margin-top:18px;">
      <p class="eyebrow">SENT LOG (จำลอง)</p>
      ${messages
        .slice(-3)
        .reverse()
        .map(
          m => `
        <div class="contact-item" style="margin-top:8px;">
          <div class="contact-icon">📨</div>
          <div>
            <strong>${escapeHtml(m.topic)} — ${escapeHtml(m.name)}</strong>
            <span>${escapeHtml(m.message)} (${escapeHtml(m.date)})</span>
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// Event bindings
const searchInput = document.querySelector("#search");
if (searchInput) {
  searchInput.addEventListener("input", renderMenu);
}

const applyPromoBtn = document.querySelector("#apply-promo-btn");
if (applyPromoBtn) {
  applyPromoBtn.addEventListener("click", () => applyPromo());
}

const clearPromoBtn = document.querySelector("#clear-promo-btn");
if (clearPromoBtn) {
  clearPromoBtn.addEventListener("click", clearPromo);
}

const promoInput = document.querySelector("#promo-input");
if (promoInput) {
  promoInput.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyPromo();
    }
  });
}

const clearHistoryBtn = document.querySelector("#clear-history-btn");
if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener("click", () => {
    if (!confirm("ต้องการล้างข้อมูลจำลองในตาราง Customer, Orders และ OrderDetail ทั้งหมดหรือไม่?")) return;
    db.Customer = [];
    db.Orders = [];
    db.OrderDetail = [];
    saveDB();
    renderHistory();
    showToast("ล้างข้อมูลคำสั่งซื้อเรียบร้อยแล้ว");
  });
}

const NAME_PATTERN = /^[A-Za-z\u0E01-\u0E3A\u0E40-\u0E4E\s.'-]+$/;
const HAS_LETTER_PATTERN = /[A-Za-z\u0E01-\u0E3A\u0E40-\u0E4E]/;
const PHONE_INT_PATTERN = /^[0-9]{9,10}$/;

const orderForm = document.querySelector("#order-form");
if (orderForm) {
  const nameInput = orderForm.querySelector('input[name="Name"]');
  const phoneInput = orderForm.querySelector('input[name="Phone"]');

  // Enforce String (letters only, no digits) for Name
  if (nameInput) {
    nameInput.addEventListener("input", () => {
      const cleaned = nameInput.value.replace(/[^A-Za-z\u0E01-\u0E3A\u0E40-\u0E4E\s.'-]/g, "");
      if (nameInput.value !== cleaned) {
        nameInput.value = cleaned;
      }
    });
  }

  // Enforce Int (digits only, max 10 digits) for Phone
  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      const cleaned = phoneInput.value.replace(/\D/g, "").slice(0, 10);
      if (phoneInput.value !== cleaned) {
        phoneInput.value = cleaned;
      }
    });
  }

  orderForm.addEventListener("submit", e => {
    e.preventDefault();
    const feedback = document.querySelector("#order-feedback");
    const totals = getOrderTotals();

    if (!totals.entries.length) {
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML =
          "<strong>ยังไม่มีอาหารในตะกร้า</strong>กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการก่อนยืนยันการสั่งซื้อ";
      }
      return;
    }

    const data = Object.fromEntries(new FormData(orderForm).entries());
    const name = String(data.Name || "").trim();
    const phoneDigits = String(data.Phone || "").trim();
    const address = String(data.Address || "").trim();

    if (!name || !NAME_PATTERN.test(name) || !HAS_LETTER_PATTERN.test(name)) {
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML =
          "<strong>ชื่อไม่ถูกต้อง</strong>กรุณากรอกชื่อเป็นตัวอักษร (String) เท่านั้น ห้ามใส่ตัวเลข";
      }
      return;
    }

    if (!PHONE_INT_PATTERN.test(phoneDigits)) {
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML =
          "<strong>เบอร์โทรศัพท์ไม่ถูกต้อง</strong>กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลขจำนวนเต็ม (Int) 9–10 หลักเท่านั้น";
      }
      return;
    }

    // Auto-generate Customer_ID, Order_ID, OrderDate, and OrderDetail_ID in the background (localStorage)
    // 1. Insert or reuse Customer row (Customer_ID PK, Name, Phone, Address)
    let customer = db.Customer.find(
      c => c.Name === name && String(c.Phone) === phoneDigits
    );
    if (customer) {
      customer.Address = address;
    } else {
      customer = {
        Customer_ID: nextId(db.Customer, "Customer_ID"),
        Name: name,
        Phone: phoneDigits,
        Address: address
      };
      db.Customer.push(customer);
    }

    // 2. Insert Orders row (Order_ID PK, Customer_ID FK, OrderDate, TotalAmount Int)
    const order = {
      Order_ID: nextId(db.Orders, "Order_ID"),
      Customer_ID: customer.Customer_ID,
      OrderDate: todayISODate(),
      TotalAmount: totals.totalAmount
    };
    db.Orders.push(order);

    // 3. Insert OrderDetail rows (1 row per unit ordered; matches schema with no Quantity column)
    let nextDetailId = nextId(db.OrderDetail, "OrderDetail_ID");
    const insertedDetails = [];
    totals.entries.forEach(({ food, qty }) => {
      for (let i = 0; i < qty; i++) {
        const detail = {
          OrderDetail_ID: nextDetailId++,
          Order_ID: order.Order_ID,
          Food_ID: food.Food_ID,
          UnitPrice: Number(food.Price)
        };
        db.OrderDetail.push(detail);
        insertedDetails.push(detail);
      }
    });

    saveDB();

    if (feedback) {
      feedback.className = "alert-box success";
      feedback.innerHTML = `
        <strong>บันทึกคำสั่งซื้อเรียบร้อย! Order_ID #${order.Order_ID}</strong>
        Customer_ID #${customer.Customer_ID} (${escapeHtml(customer.Name)}) · OrderDate: ${order.OrderDate}<br>
        เพิ่มข้อมูลลง <b>OrderDetail</b> จำนวน ${insertedDetails.length} แถว · TotalAmount: <b>${money(order.TotalAmount)}</b>
        ${totals.discount ? ` (ลด ${money(totals.discount)})` : ""}
      `;
    }

    cart = {};
    appliedPromo = "";
    writeStorage(STORAGE_KEYS.cart, cart);
    writeStorage(STORAGE_KEYS.promo, appliedPromo);
    orderForm.reset();
    renderCart();
    renderHistory();
    showToast(`บันทึก Order_ID #${order.Order_ID} แล้ว`);
  });
}

const contactForm = document.querySelector("#contact-form");
if (contactForm) {
  const contactNameInput = contactForm.querySelector('input[name="name"]');
  const contactPhoneInput = contactForm.querySelector('input[name="contact"]');
  const nameErrorEl = document.querySelector("#contact-name-error");
  const phoneErrorEl = document.querySelector("#contact-phone-error");

  const setFieldError = (inputEl, errorEl, message) => {
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.toggle("hidden", !message);
    }
    if (inputEl) {
      inputEl.classList.toggle("input-error", Boolean(message));
    }
  };

  if (contactNameInput) {
    contactNameInput.addEventListener("input", () => {
      const raw = contactNameInput.value;
      const hasDigit = /[0-9\u0E50-\u0E59]/.test(raw);
      const cleaned = raw.replace(/[^A-Za-z\u0E01-\u0E3A\u0E40-\u0E4E\s.'-]/g, "");
      if (raw !== cleaned) {
        contactNameInput.value = cleaned;
        setFieldError(
          contactNameInput,
          nameErrorEl,
          hasDigit
            ? "ไม่สามารถใส่ตัวเลขได้ในช่องชื่อ-นามสกุล"
            : "กรุณากรอกชื่อ-นามสกุลเป็นตัวอักษรเท่านั้น"
        );
      } else {
        setFieldError(contactNameInput, nameErrorEl, "");
      }
    });
  }

  if (contactPhoneInput) {
    contactPhoneInput.addEventListener("input", () => {
      const raw = contactPhoneInput.value;
      const hasNonDigit = /\D/.test(raw);
      const cleaned = raw.replace(/\D/g, "").slice(0, 10);
      if (raw !== cleaned) {
        contactPhoneInput.value = cleaned;
      }
      if (hasNonDigit) {
        setFieldError(
          contactPhoneInput,
          phoneErrorEl,
          "ไม่สามารถใส่ข้อความได้ในช่องเบอร์โทรศัพท์"
        );
      } else {
        setFieldError(contactPhoneInput, phoneErrorEl, "");
      }
    });
  }

  contactForm.addEventListener("submit", e => {
    e.preventDefault();
    const feedback = document.querySelector("#contact-feedback");
    const data = Object.fromEntries(new FormData(contactForm).entries());
    const name = String(data.name || "").trim();
    const contact = String(data.contact || "").trim();

    if (/[0-9\u0E50-\u0E59]/.test(name)) {
      const msg = "ไม่สามารถใส่ตัวเลขได้ในช่องชื่อ-นามสกุล";
      setFieldError(contactNameInput, nameErrorEl, msg);
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML = `<strong>ข้อมูลไม่ถูกต้อง</strong>${msg}`;
      }
      return;
    }

    if (!name || !NAME_PATTERN.test(name) || !HAS_LETTER_PATTERN.test(name)) {
      const msg = "กรุณากรอกชื่อ-นามสกุลเป็นตัวอักษรเท่านั้น";
      setFieldError(contactNameInput, nameErrorEl, msg);
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML = `<strong>ข้อมูลไม่ถูกต้อง</strong>${msg}`;
      }
      return;
    }

    if (/\D/.test(contact)) {
      const msg = "ไม่สามารถใส่ข้อความได้ในช่องเบอร์โทรศัพท์";
      setFieldError(contactPhoneInput, phoneErrorEl, msg);
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML = `<strong>ข้อมูลไม่ถูกต้อง</strong>${msg}`;
      }
      return;
    }

    if (!PHONE_INT_PATTERN.test(contact)) {
      const msg = "กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 9–10 หลักเท่านั้น";
      setFieldError(contactPhoneInput, phoneErrorEl, msg);
      if (feedback) {
        feedback.className = "alert-box error";
        feedback.innerHTML = `<strong>ข้อมูลไม่ถูกต้อง</strong>${msg}`;
      }
      return;
    }

    setFieldError(contactNameInput, nameErrorEl, "");
    setFieldError(contactPhoneInput, phoneErrorEl, "");

    const messages = readStorage(STORAGE_KEYS.messages, []);
    messages.push({
      name,
      contact,
      topic: data.topic,
      message: String(data.message || "").trim(),
      date: new Date().toLocaleString("th-TH")
    });
    writeStorage(STORAGE_KEYS.messages, messages);

    if (feedback) {
      feedback.className = "alert-box success";
      feedback.innerHTML = `
        <strong>ส่งข้อความเรียบร้อยแล้ว!</strong>
        ขอบคุณคุณ ${escapeHtml(name)} ทีมงานจะติดต่อกลับทาง ${escapeHtml(contact)} (เป็นการบันทึกจำลองในเบราว์เซอร์)
      `;
    }
    contactForm.reset();
    renderContactMessages();
    showToast("ส่งข้อความติดต่อเราเรียบร้อยแล้ว");
  });
}

// Initial render
renderRecommended();
renderCategoryFilters();
renderMenu();
renderCart();
renderHistory();
renderContactMessages();
