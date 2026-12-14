// Melacak kedalaman navigasi di dalam aplikasi (khusus tab ini) agar BackButton
// tahu apakah router.back() masih di dalam web atau akan keluar ke home browser / situs lain.
// State internal Next.js App Router (__NA, __PRIVATE_NEXTJS_INTERNALS_TREE) tetap utuh.

const STATE_KEY = "__csNavIdx";
const STORE_KEY = "__csNavHistoryStore";

function readStateIdx(state) {
  return state && typeof state === "object" && typeof state[STATE_KEY] === "number"
    ? Math.max(0, state[STATE_KEY])
    : null;
}

function withIdx(data, idx) {
  // Hanya tambahkan tag jika data berupa object (Next.js App Router selalu mengirim { __NA: true, ... }).
  // Jangan ubah null/undefined menjadi object tanpa __NA karena onPopState Next.js akan me-reload halaman.
  if (data && typeof data === "object") {
    return { ...data, [STATE_KEY]: idx };
  }
  return data;
}

export function initNavigationHistory() {
  if (typeof window === "undefined") return;

  if (window[STORE_KEY]) {
    const existing = readStateIdx(window.history.state);
    if (existing !== null) window[STORE_KEY].idx = existing;
    return;
  }

  // Reload (F5) atau back/forward browser mempertahankan history.state beserta __csNavIdx.
  // Masuk langsung via URL / tab baru / link eksternal tidak memiliki __csNavIdx -> mulai dari 0.
  const store = {
    idx: readStateIdx(window.history.state) ?? 0,
  };
  window[STORE_KEY] = store;

  const origPushState = window.history.pushState.bind(window.history);
  const origReplaceState = window.history.replaceState.bind(window.history);

  window.history.pushState = function csPushState(data, unused, url) {
    store.idx += 1;
    return origPushState(withIdx(data, store.idx), unused, url);
  };

  window.history.replaceState = function csReplaceState(data, unused, url) {
    return origReplaceState(withIdx(data, store.idx), unused, url);
  };

  window.addEventListener("popstate", (event) => {
    const idx = readStateIdx(event.state);
    store.idx = idx ?? 0;
  });
}

// Jalankan segera saat modul dimuat di browser (sebelum HistoryUpdater Next.js melakukan replaceState awal).
initNavigationHistory();

export function canGoBackInApp() {
  if (typeof window === "undefined") return false;
  initNavigationHistory();
  const stateIdx = readStateIdx(window.history.state);
  const idx = stateIdx ?? window[STORE_KEY]?.idx ?? 0;
  return idx > 0;
}
