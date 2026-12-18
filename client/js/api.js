const baseUrl = '/api/v1';
const pagesDemo = window.location.hostname.endsWith('.github.io');
const demoStorageKey = 'space-pages-demo-v1';
let demoRoomsPromise;

function readDemoState() {
  try {
    return JSON.parse(localStorage.getItem(demoStorageKey)) || { session: null, reservations: [], nextId: 1 };
  } catch {
    return { session: null, reservations: [], nextId: 1 };
  }
}

function writeDemoState(state) {
  localStorage.setItem(demoStorageKey, JSON.stringify(state));
}

async function readDemoRooms() {
  demoRoomsPromise ??= fetch(new URL('js/mock/rooms.json', document.baseURI)).then((response) => {
    if (!response.ok) throw new Error('The room demo data could not be loaded.');
    return response.json();
  });
  return demoRoomsPromise;
}

async function demoRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const route = path.split('?')[0];
  const payload = options.body || {};
  const state = readDemoState();

  if (method === 'GET' && route === '/rooms') return { ok: true, data: await readDemoRooms(), meta: {} };
  if (method === 'GET' && route === '/reservations') return { ok: true, data: state.reservations, meta: {} };
  if (method === 'POST' && ['/auth/login', '/auth/register'].includes(route)) {
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) throw Object.assign(new Error('Enter an email address for the browser demo.'), { fields: { email: ['Enter an email address.'] } });
    state.session = { id: 1, email, first_name: payload.first_name || 'Demo', last_name: payload.last_name || 'Visitor', roles: ['STUDENT'] };
    writeDemoState(state);
    return { ok: true, data: { user: state.session }, meta: {} };
  }
  if (method === 'POST' && route === '/reservations') {
    const reservation = { id: state.nextId++, status: 'PENDING', ...payload };
    state.reservations.unshift(reservation);
    writeDemoState(state);
    return { ok: true, data: reservation, meta: {} };
  }
  if (method === 'DELETE' && route.startsWith('/reservations/')) {
    const id = Number(route.split('/').at(-1));
    state.reservations = state.reservations.filter((item) => Number(item.id) !== id);
    writeDemoState(state);
    return null;
  }
  if (['PATCH', 'PUT'].includes(method) && route.startsWith('/reservations/')) {
    const id = Number(route.split('/').at(-1));
    state.reservations = state.reservations.map((item) => Number(item.id) === id ? { ...item, ...payload } : item);
    writeDemoState(state);
    return { ok: true, data: state.reservations.find((item) => Number(item.id) === id), meta: {} };
  }
  throw Object.assign(new Error('That action is not available in the static Pages demo.'), { status: 404 });
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (pagesDemo) {
    const payload = await demoRequest(path, { ...options, method, body: options.body });
    return payload?.data ?? null;
  }
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-Requested-With', 'XMLHttpRequest');
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok || payload.ok === false) {
    const error = new Error(payload.error?.message || 'The request could not be completed.');
    error.status = response.status;
    error.code = payload.error?.code;
    error.fields = payload.error?.fields || {};
    throw error;
  }
  return payload.data;
}

const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};

export default api;
