const API_BASE = "http://localhost:3000";

const statusEl = document.getElementById("status");

const postsBodyEl = document.getElementById("posts-body");
const postIdEl = document.getElementById("post-id");
const postTitleEl = document.getElementById("post-title");
const postViewsEl = document.getElementById("post-views");
const postSaveEl = document.getElementById("post-save");
const postClearEl = document.getElementById("post-clear");
const reloadEl = document.getElementById("reload");

const commentsBodyEl = document.getElementById("comments-body");
const commentIdEl = document.getElementById("comment-id");
const commentPostIdEl = document.getElementById("comment-postId");
const commentTextEl = document.getElementById("comment-text");
const commentSaveEl = document.getElementById("comment-save");
const commentClearEl = document.getElementById("comment-clear");

/** @typedef {{ id: string, title: string, views: number, isDeleted: boolean }} Post */
/** @typedef {{ id: string, text: string, postId: string }} Comment */

/** @type {Post[]} */
let posts = [];
/** @type {Comment[]} */
let comments = [];

function safeText(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function setStatus(message, variant = "") {
  statusEl.textContent = message;
  statusEl.classList.toggle("alert-success", variant === "ok");
  statusEl.classList.toggle("alert-danger", variant === "error");
  statusEl.classList.toggle("alert-secondary", !variant);
}

function parseViews(value) {
  const trimmed = safeText(value).trim();
  if (!trimmed) return 0;

  const num = Number(trimmed);
  if (!Number.isFinite(num)) return 0;
  return num;
}

function normalizeId(value) {
  const id = safeText(value).trim();
  return id;
}

function getNextId(items) {
  let max = 0;
  for (const it of items) {
    const n = Number.parseInt(String(it?.id ?? ""), 10);
    if (Number.isFinite(n)) max = Math.max(max, n);
  }
  return String(max + 1);
}

async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let res;
  try {
    res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
      ...options,
    });
  } catch (e) {
    setStatus("Không gọi được API. Hãy chạy json-server và mở bằng server local.", "error");
    throw e;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${res.statusText} ${text}`.trim());
  }

  if (res.status === 204) return null;
  return res.json();
}

function clearPostForm() {
  postIdEl.value = "";
  postTitleEl.value = "";
  postViewsEl.value = "";
}

function clearCommentForm() {
  commentIdEl.value = "";
  commentPostIdEl.value = "";
  commentTextEl.value = "";
}

function renderPosts() {
  postsBodyEl.innerHTML = "";
  const sorted = posts.slice().sort((a, b) => Number(a.id) - Number(b.id));

  const fragment = document.createDocumentFragment();
  for (const p of sorted) {
    const tr = document.createElement("tr");
    if (p.isDeleted) tr.classList.add("opacity-75");

    const titleHtml = p.isDeleted
      ? `<span class="text-decoration-line-through">${safeText(p.title)}</span>`
      : safeText(p.title);
    const viewsHtml = p.isDeleted
      ? `<span class="text-decoration-line-through">${safeText(p.views)}</span>`
      : safeText(p.views);

    tr.innerHTML = `
      <td class="fw-semibold">${safeText(p.id)}</td>
      <td>${titleHtml}</td>
      <td class="text-end">${viewsHtml}</td>
      <td class="text-center">
        ${p.isDeleted ? '<span class="badge text-bg-danger">true</span>' : '<span class="badge text-bg-success">false</span>'}
      </td>
      <td class="text-end">
        <div class="btn-group btn-group-sm" role="group">
          <button type="button" class="btn btn-outline-light" data-action="edit">Edit</button>
          ${
            p.isDeleted
              ? '<button type="button" class="btn btn-outline-warning" data-action="restore">Restore</button>'
              : '<button type="button" class="btn btn-outline-danger" data-action="delete">Delete</button>'
          }
        </div>
      </td>
    `;

    tr.querySelector('[data-action="edit"]').addEventListener("click", () => {
      postIdEl.value = safeText(p.id);
      postTitleEl.value = safeText(p.title);
      postViewsEl.value = safeText(p.views);
    });

    const deleteBtn = tr.querySelector('[data-action="delete"]');
    if (deleteBtn) {
      deleteBtn.addEventListener("click", async () => {
        const ok = window.confirm(`Xoá mềm post ID ${p.id}?`);
        if (!ok) return;

        try {
          await apiFetch(`/posts/${encodeURIComponent(p.id)}`,
            {
              method: "PATCH",
              body: JSON.stringify({ isDeleted: true }),
            }
          );
          await reloadAll();
          setStatus(`Đã xoá mềm post ${p.id}`, "ok");
        } catch (e) {
          setStatus(`Lỗi xoá mềm: ${e.message}`, "error");
        }
      });
    }

    const restoreBtn = tr.querySelector('[data-action="restore"]');
    if (restoreBtn) {
      restoreBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/posts/${encodeURIComponent(p.id)}`,
            {
              method: "PATCH",
              body: JSON.stringify({ isDeleted: false }),
            }
          );
          await reloadAll();
          setStatus(`Đã khôi phục post ${p.id}`, "ok");
        } catch (e) {
          setStatus(`Lỗi khôi phục: ${e.message}`, "error");
        }
      });
    }

    fragment.appendChild(tr);
  }
  postsBodyEl.appendChild(fragment);
}

function renderComments() {
  commentsBodyEl.innerHTML = "";
  const sorted = comments.slice().sort((a, b) => Number(a.id) - Number(b.id));

  const fragment = document.createDocumentFragment();
  for (const c of sorted) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="fw-semibold">${safeText(c.id)}</td>
      <td>${safeText(c.text)}</td>
      <td class="text-center"><span class="badge text-bg-secondary">${safeText(c.postId)}</span></td>
      <td class="text-end">
        <div class="btn-group btn-group-sm" role="group">
          <button type="button" class="btn btn-outline-light" data-action="edit">Edit</button>
          <button type="button" class="btn btn-outline-danger" data-action="delete">Delete</button>
        </div>
      </td>
    `;

    tr.querySelector('[data-action="edit"]').addEventListener("click", () => {
      commentIdEl.value = safeText(c.id);
      commentPostIdEl.value = safeText(c.postId);
      commentTextEl.value = safeText(c.text);
    });

    tr.querySelector('[data-action="delete"]').addEventListener("click", async () => {
      const ok = window.confirm(`Xoá comment ID ${c.id}?`);
      if (!ok) return;
      try {
        await apiFetch(`/comments/${encodeURIComponent(c.id)}`, { method: "DELETE" });
        await reloadAll();
        setStatus(`Đã xoá comment ${c.id}`, "ok");
      } catch (e) {
        setStatus(`Lỗi xoá comment: ${e.message}`, "error");
      }
    });

    fragment.appendChild(tr);
  }
  commentsBodyEl.appendChild(fragment);
}

async function reloadAll() {
  try {
    setStatus("Đang tải dữ liệu…");
    const [postsData, commentsData] = await Promise.all([
      apiFetch("/posts"),
      apiFetch("/comments"),
    ]);

    posts = Array.isArray(postsData)
      ? postsData.map((p) => ({
          id: safeText(p?.id),
          title: safeText(p?.title),
          views: Number(p?.views ?? 0) || 0,
          isDeleted: Boolean(p?.isDeleted),
        }))
      : [];

    comments = Array.isArray(commentsData)
      ? commentsData.map((c) => ({
          id: safeText(c?.id),
          text: safeText(c?.text),
          postId: safeText(c?.postId),
        }))
      : [];

    renderPosts();
    renderComments();
    setStatus(`OK • posts: ${posts.length} • comments: ${comments.length}`, "ok");
  } catch (e) {
    setStatus(`Lỗi tải dữ liệu: ${e.message}`, "error");
    throw e;
  }
}

async function savePost() {
  const id = normalizeId(postIdEl.value);
  const title = safeText(postTitleEl.value).trim();
  const views = parseViews(postViewsEl.value);

  if (!title) {
    setStatus("Title không được để trống.", "error");
    return;
  }

  try {
    if (!id) {
      const nextId = getNextId(posts);
      await apiFetch("/posts", {
        method: "POST",
        body: JSON.stringify({
          id: nextId,
          title,
          views,
          isDeleted: false,
        }),
      });
      clearPostForm();
      await reloadAll();
      setStatus(`Đã tạo post mới ID ${nextId}`, "ok");
      return;
    }

    // Update existing
    await apiFetch(`/posts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ title, views }),
    });
    clearPostForm();
    await reloadAll();
    setStatus(`Đã cập nhật post ${id}`, "ok");
  } catch (e) {
    setStatus(`Lỗi lưu post: ${e.message}`, "error");
  }
}

async function saveComment() {
  const id = normalizeId(commentIdEl.value);
  const postId = normalizeId(commentPostIdEl.value);
  const text = safeText(commentTextEl.value).trim();

  if (!postId) {
    setStatus("PostId không được để trống.", "error");
    return;
  }
  if (!text) {
    setStatus("Text không được để trống.", "error");
    return;
  }

  try {
    if (!id) {
      const nextId = getNextId(comments);
      await apiFetch("/comments", {
        method: "POST",
        body: JSON.stringify({ id: nextId, text, postId }),
      });
      clearCommentForm();
      await reloadAll();
      setStatus(`Đã tạo comment mới ID ${nextId}`, "ok");
      return;
    }

    await apiFetch(`/comments/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ text, postId }),
    });
    clearCommentForm();
    await reloadAll();
    setStatus(`Đã cập nhật comment ${id}`, "ok");
  } catch (e) {
    setStatus(`Lỗi lưu comment: ${e.message}`, "error");
  }
}

function wireEvents() {
  postSaveEl.addEventListener("click", savePost);
  postClearEl.addEventListener("click", clearPostForm);
  reloadEl.addEventListener("click", () => reloadAll());

  commentSaveEl.addEventListener("click", saveComment);
  commentClearEl.addEventListener("click", clearCommentForm);
}

wireEvents();
reloadAll();
