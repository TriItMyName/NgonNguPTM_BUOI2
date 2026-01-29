const DB_URL = "./db.json";

/** @typedef {{ id:number, title:string, slug?:string, price:number, description?:string, category?:{id:number,name:string,slug?:string}, images?:string[], creationAt?:string }} Product */

const gridEl = document.getElementById("grid");
const statusEl = document.getElementById("status");
const searchEl = document.getElementById("search");
const categoryEl = document.getElementById("category");
const sortEl = document.getElementById("sort");

/** @type {Product[]} */
let allProducts = [];

function setStatus(message, variant = "") {
  statusEl.textContent = message;
  statusEl.classList.toggle("status--ok", variant === "ok");
  statusEl.classList.toggle("status--error", variant === "error");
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
  if (typeof url === "string" && url.trim().length > 0) return url;
  return "https://placehold.co/600x400?text=No+Image";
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

function applyFilters() {
  const q = normalizeForSearch(searchEl.value);
  const categoryId = categoryEl.value;
  const sortMode = sortEl.value;

  let items = allProducts.slice();

  if (categoryId) {
    items = items.filter((p) => String(p?.category?.id ?? "") === categoryId);
  }

  if (q) {
    items = items.filter((p) => {
      const hay = normalizeForSearch(`${p.title} ${p.description ?? ""}`);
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
      case "newest":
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
  const template = document.getElementById("card-template");
  gridEl.innerHTML = "";

  const fragment = document.createDocumentFragment();

  for (const p of products) {
    const node = template.content.cloneNode(true);

    const img = node.querySelector(".card__image");
    img.src = getPrimaryImage(p);
    img.alt = safeText(p.title);

    node.querySelector(".card__title").textContent = safeText(p.title);
    node.querySelector(".card__price").textContent = formatPrice(p.price);

    const metaEl = node.querySelector(".card__meta");
    const cat = p?.category?.name ? `#${p.category.name}` : "#Unknown";
    const id = `ID: ${p.id}`;

    const catBadge = document.createElement("span");
    catBadge.className = "badge";
    catBadge.textContent = cat;

    const idBadge = document.createElement("span");
    idBadge.className = "badge";
    idBadge.textContent = id;

    metaEl.appendChild(catBadge);
    metaEl.appendChild(idBadge);

    node.querySelector(".card__desc").textContent = safeText(p.description);

    fragment.appendChild(node);
  }

  gridEl.appendChild(fragment);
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
  applyFilters();
}

function wireEvents() {
  const handler = () => applyFilters();
  searchEl.addEventListener("input", handler);
  categoryEl.addEventListener("change", handler);
  sortEl.addEventListener("change", handler);
}

wireEvents();
loadDb();
