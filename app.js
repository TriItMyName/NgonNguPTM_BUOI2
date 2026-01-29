const DB_URL = "./db.json";

/** @typedef {{ id:number, title:string, slug?:string, price:number, description?:string, category?:{id:number,name:string,slug?:string}, images?:string[], creationAt?:string }} Product */

const tbodyEl = document.getElementById("table-body");
const statusEl = document.getElementById("status");
const searchEl = document.getElementById("search");
const categoryEl = document.getElementById("category");
const resetEl = document.getElementById("reset");
const sortButtons = Array.from(document.querySelectorAll("[data-sort]"));

/** @type {Product[]} */
let allProducts = [];
let currentSort = "title-asc";

function setStatus(message, variant = "") {
  statusEl.textContent = message;
  statusEl.classList.toggle("alert-success", variant === "ok");
  statusEl.classList.toggle("alert-danger", variant === "error");
  statusEl.classList.toggle("alert-secondary", !variant);
}

function safeText(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function formatPrice(value) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return safeText(value);

  try {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(numberValue * 1000);
  } catch {
    return `${numberValue}`;
  }
}

function getPrimaryImage(product) {
  const url = product?.images?.[0];
  const fallback = "https://placehold.co/600x400?text=No+Image";
  if (typeof url !== "string") return fallback;

  const trimmed = url.trim();
  if (trimmed.length === 0) return fallback;

  // Some demo image hosts (e.g. placeimg.com) are no longer reliable and may fail DNS.
  try {
    const parsed = new URL(trimmed, window.location.href);
    if (parsed.hostname === "placeimg.com" || parsed.hostname.endsWith(".placeimg.com")) {
      return fallback;
    }
  } catch {
    // If URL parsing fails, keep the original string (could be a relative path).
  }

  return trimmed;
}

function attachImageFallback(imgEl, altText) {
  const fallback = "https://placehold.co/600x400?text=No+Image";
  imgEl.alt = safeText(altText);
  imgEl.referrerPolicy = "no-referrer";

  const onError = () => {
    if (imgEl.dataset.fallbackApplied === "1") return;
    imgEl.dataset.fallbackApplied = "1";
    imgEl.src = fallback;
  };

  imgEl.addEventListener("error", onError, { once: false });
}

function formatDateTime(value) {
  const time = Date.parse(value ?? "");
  if (!Number.isFinite(time) || time <= 0) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(time));
  } catch {
    return new Date(time).toISOString();
  }
}

function buildCategoryOptions(products) {
  const categories = new Map();
  for (const p of products) {
    const c = p?.category;
    if (c && typeof c.id === "number") {
      const key = String(c.id);
      if (!categories.has(key)) categories.set(key, c);
    }
  }

  const sorted = Array.from(categories.values()).sort((a, b) =>
    safeText(a.name).localeCompare(safeText(b.name), "vi")
  );

  categoryEl.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "Tất cả";
  categoryEl.appendChild(allOpt);

  for (const c of sorted) {
    const opt = document.createElement("option");
    opt.value = String(c.id);
    opt.textContent = safeText(c.name);
    categoryEl.appendChild(opt);
  }
}

function normalizeForSearch(text) {
  return safeText(text).toLowerCase().trim();
}

function onChanged(element, callback, options = {}) {
  const delay = Number(options.delay ?? 200);
  let timer = 0;

  const run = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(), delay);
  };

  element.addEventListener("input", run);
  element.addEventListener("change", run);

  return () => {
    element.removeEventListener("input", run);
    element.removeEventListener("change", run);
  };
}

function setSort(mode) {
  currentSort = mode;
  for (const btn of sortButtons) {
    const isActive = btn.dataset.sort === mode;
    btn.classList.toggle("active", isActive);

    btn.classList.toggle("btn-outline-light", !isActive);
    btn.classList.toggle("btn-light", isActive);
    btn.classList.toggle("text-dark", isActive);
  }
  applyFilters();
}

function applyFilters() {
  const q = normalizeForSearch(searchEl.value);
  const categoryId = categoryEl.value;
  const sortMode = currentSort;

  let items = allProducts.slice();

  if (categoryId) {
    items = items.filter((p) => String(p?.category?.id ?? "") === categoryId);
  }

  if (q) {
    items = items.filter((p) => {
      const hay = normalizeForSearch(p.title);
      return hay.includes(q);
    });
  }

  items.sort((a, b) => {
    switch (sortMode) {
      case "price-asc":
        return Number(a.price) - Number(b.price);
      case "price-desc":
        return Number(b.price) - Number(a.price);
      case "title-asc":
        return safeText(a.title).localeCompare(safeText(b.title), "vi");
      case "title-desc":
        return safeText(b.title).localeCompare(safeText(a.title), "vi");
      default: {
        const ad = Date.parse(a.creationAt ?? "") || 0;
        const bd = Date.parse(b.creationAt ?? "") || 0;
        return bd - ad;
      }
    }
  });

  render(items);

  const parts = [];
  parts.push(`Hiển thị ${items.length}/${allProducts.length} sản phẩm`);
  if (categoryId) {
    const label = categoryEl.selectedOptions?.[0]?.textContent;
    if (label) parts.push(`Danh mục: ${label}`);
  }
  if (q) parts.push(`Từ khóa: “${q}”`);

  setStatus(parts.join(" • "), "ok");
}

function render(products) {
  const template = document.getElementById("row-template");
  tbodyEl.innerHTML = "";

  const fragment = document.createDocumentFragment();

  for (const p of products) {
    const node = template.content.cloneNode(true);

    const img = node.querySelector(".product-thumb");
    attachImageFallback(img, p.title);
    img.src = getPrimaryImage(p);

    node.querySelector(".product-title").textContent = safeText(p.title);
    node.querySelector(".product-sub").textContent = `ID: ${p.id}`;
    node.querySelector(".product-category").textContent = safeText(p?.category?.name ?? "Unknown");
    node.querySelector(".product-price").textContent = formatPrice(p.price);
    node.querySelector(".product-created").textContent = formatDateTime(p.creationAt);

    const delBtn = node.querySelector('[data-action="delete"]');
    delBtn.addEventListener("click", () => {
      const ok = window.confirm(`Xóa sản phẩm “${safeText(p.title)}” (ID: ${p.id})?`);
      if (!ok) return;
      allProducts = allProducts.filter((x) => x.id !== p.id);
      applyFilters();
    });

    fragment.appendChild(node);
  }

  tbodyEl.appendChild(fragment);
}

async function loadDb() {
  setStatus("Đang tải dữ liệu từ db.json…");

  let response;
  try {
    response = await fetch(DB_URL, { cache: "no-store" });
  } catch (e) {
    setStatus(
      "Không thể fetch db.json. Hãy chạy bằng server local (không mở file trực tiếp).",
      "error"
    );
    throw e;
  }

  if (!response.ok) {
    const msg = `Lỗi tải db.json: HTTP ${response.status}`;
    setStatus(msg, "error");
    throw new Error(msg);
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    const msg = "db.json hiện không phải mảng root ([]).";
    setStatus(msg, "error");
    throw new Error(msg);
  }

  allProducts = data;

  buildCategoryOptions(allProducts);
  setSort(currentSort);
}

function wireEvents() {
  onChanged(searchEl, () => applyFilters(), { delay: 200 });
  onChanged(categoryEl, () => applyFilters(), { delay: 0 });

  for (const btn of sortButtons) {
    btn.addEventListener("click", () => setSort(btn.dataset.sort));
  }

  resetEl.addEventListener("click", () => {
    searchEl.value = "";
    categoryEl.value = "";
    setSort("title-asc");
  });
}

wireEvents();
loadDb();
