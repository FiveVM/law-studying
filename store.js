// Law events are immutable. Account-specific IndexedDB partitions keep guests separate.
const SERVICE = "https://kiajcgawgsmfcinhdfne.supabase.co",
  APIKEY = "sb_publishable_TF43yLNyyDZ_aJXQSnNjxg_CYGKfS9I";
const NS = "faxue-2026:",
  SKEY = NS + "account";
const read = (k, d = null) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
let session = read(SKEY),
  uid = session?.user.id || "guest",
  events = [],
  db,
  busy = false,
  cloud = "",
  nextSync,
  queued = false;
const guest = () => uid === "guest";
const uuid = () => crypto.randomUUID();
const sortLog = (arr) =>
  arr.sort(
    (a, b) =>
      a.occurred_at.localeCompare(b.occurred_at) ||
      a.event_id.localeCompare(b.event_id),
  );
const record = (kind, id, payload) => ({
  kind,
  event_id: uuid(),
  question_id: id,
  payload,
  occurred_at: new Date().toISOString(),
});
const scoped = (k) => NS + uid + ":" + k;
function openLog() {
  return new Promise((resolve, reject) => {
    let req = indexedDB.open("law-study-events", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("log", { keyPath: ["owner", "event_id"] });
    req.onsuccess = () => {
      db = req.result;
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}
function logTx(rows, owner = uid, del = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("log", rows ? "readwrite" : "readonly"),
      s = tx.objectStore("log");
    let q;
    if (!rows) q = s.getAll(IDBKeyRange.bound([owner, ""], [owner, "~"]));
    else
      for (const row of rows)
        if (del) s.delete([owner, row.event_id]);
        else s.put({ ...row, owner });
    tx.oncomplete = () => resolve(q ? sortLog(q.result) : true);
    tx.onabort = () => reject(tx.error);
  });
}
function union(a, b) {
  return sortLog([
    ...new Map([...a, ...b].map((r) => [r.event_id, r])).values(),
  ]);
}
async function saveEvents(...rows) {
  await logTx(rows);
  events = union(events, rows);
  queuePush();
}
function queuePush() {
  if (guest()) return;
  clearTimeout(nextSync);
  nextSync = setTimeout(sync, 600);
}
async function api(path, body, token, prefer) {
  const h = { apikey: APIKEY, "Content-Type": "application/json" };
  if (token) h.Authorization = "Bearer " + token;
  if (prefer) h.Prefer = prefer;
  const r = await fetch(SERVICE + path, {
    method: body ? "POST" : "GET",
    headers: h,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.status === 204 || prefer ? null : r.json();
}
function setAuth(a) {
  if (!a.user?.id || !a.access_token || !a.refresh_token) throw Error("login");
  session = {
    user: { id: a.user.id, email: a.user.email },
    access_token: a.access_token,
    refresh_token: a.refresh_token,
    exp: Date.now() + a.expires_in * 1000,
  };
  localStorage.setItem(SKEY, JSON.stringify(session));
}
async function login(email, password, merge) {
  const a = await api("/auth/v1/token?grant_type=password", {
    email,
    password,
  });
  if (!guest() && a.user.id !== uid) throw Error("account");
  if (guest() && merge && events.length) {
    const list = await logTx();
    await logTx(list, a.user.id);
    await logTx(list, "guest", true);
    const key = scoped("practice");
    if (
      !localStorage.getItem(NS + a.user.id + ":practice") &&
      localStorage.getItem(key)
    )
      localStorage.setItem(
        NS + a.user.id + ":practice",
        localStorage.getItem(key),
      );
    localStorage.removeItem(key);
  }
  setAuth(a);
  location.reload();
}
async function logout() {
  const token = session.access_token;
  localStorage.removeItem(SKEY);
  if (navigator.onLine)
    try {
      await api("/auth/v1/logout?scope=local", {}, token);
    } catch {}
  location.reload();
}
async function transfer() {
  const own = uid;
  session = read(SKEY);
  if (!session || own !== session.user.id) throw Error("session");
  if (session.exp - Date.now() < 90000) {
    const a = await api("/auth/v1/token?grant_type=refresh_token", {
      refresh_token: session.refresh_token,
    });
    if (a.user.id !== own || read(SKEY)?.user.id !== own)
      throw Error("session");
    setAuth(a);
  }
  const path = "/rest/v1/law_events",
    token = session.access_token;
  let local = await logTx(),
    remote = [];
  for (let offset = 0; ; ) {
    let part = await api(
      path +
        "?select=event_id,question_id,kind,payload,occurred_at&user_id=eq." +
        own +
        "&order=occurred_at.asc,event_id.asc&limit=300&offset=" +
        offset,
      null,
      token,
    );
    if (!part.length) break;
    remote.push(
      ...part.map((r) => ({
        ...r,
        occurred_at: new Date(r.occurred_at).toISOString(),
      })),
    );
    offset += part.length;
    if (part.length < 300) break;
  }
  let have = new Set(remote.map((r) => r.event_id)),
    pending = local.filter((e) => !have.has(e.event_id));
  for (let i = 0; i < pending.length; i += 40)
    await api(
      path + "?on_conflict=user_id,event_id",
      pending
        .slice(i, i + 40)
        .map(({ owner, ...e }) => ({ ...e, user_id: own })),
      token,
      "resolution=ignore-duplicates,return=minimal",
    );
  if (read(SKEY)?.user.id !== own) throw Error("session");
  if (remote.length) await logTx(remote);
  events = union(events, union(local, remote));
}
async function sync() {
  if (guest()) return;
  if (busy) {
    queued = true;
    return;
  }
  busy = true;
  cloud = "同步中";
  syncUI();
  try {
    if (!navigator.onLine) throw Error("offline");
    if (navigator.locks) await navigator.locks.request(NS + "sync", transfer);
    else await transfer();
    cloud = "已同步";
    localStorage.setItem(scoped("lastSync"), String(Date.now()));
  } catch (e) {
    cloud = ["400", "401", "session"].includes(e.message)
      ? "请重新登录"
      : navigator.onLine
        ? "同步待重试"
        : "离线待同步";
  } finally {
    busy = false;
    syncUI();
    if (queued) {
      queued = false;
      queuePush();
    }
  }
}
window.addEventListener("online", sync);
window.addEventListener("offline", () => {
  cloud = "离线待同步";
  syncUI();
});
window.addEventListener("storage", (e) => {
  if (e.key === SKEY && (read(SKEY)?.user.id || "guest") !== uid)
    location.reload();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
});
setInterval(() => {
  if (!document.hidden && !guest()) sync();
}, 90000);
