const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const axios = require('axios');
function harness(refresh) {
  const events = [];
  const channels = [];
  const source = fs.readFileSync(path.join(__dirname, '../src/security/browser.ts'), 'utf8').replaceAll('import.meta.env', '({ VITE_API_URL: undefined, VITE_API_BASE_URL: "https://api.example.test" })');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const fakeAxios = Object.assign(function (...args) { return axios(...args); }, axios, {
    create(config) { return axios.create({ ...config, adapter: async c => refresh(c) }); },
  });
  const window = { dispatchEvent: event => events.push(event), location: { reload() {} } };
  class Channel { constructor() { channels.push(this); } addEventListener(_, fn) { this.receive = fn; } postMessage() {} }
  vm.runInNewContext(compiled, { exports, require: name => name === 'axios' ? { __esModule: true, default: fakeAxios } : require(name), window, navigator: {}, localStorage: { removeItem() {} }, BroadcastChannel: Channel, CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } });
  return { ...exports, events, channels };
}
const response = (config, data) => ({ config, data, status: 200, statusText: 'OK', headers: {} });
function failure(config, status) { return new axios.AxiosError('Request failed', undefined, config, {}, { config, data: {}, status, statusText: 'Error', headers: {} }); }
function deferred() { let resolve; const promise = new Promise(r => resolve = r); return { promise, resolve }; }
test('expired protected auth profile refreshes once for concurrent requests', async () => {
  let calls = 0;
  const h = harness(async config => { calls++; await new Promise(r => setImmediate(r)); return response(config, { access_token: 'fresh' }); });
  h.tokenMemory.setItem('token', 'expired');
  const client = axios.create({ adapter: async c => { if (c.headers.Authorization !== 'Bearer fresh') throw failure(c, 401); return response(c, { id: 1 }); } });
  h.secureHttp(client);
  const results = await Promise.all([client.get('/auth/me'), client.get('/auth/me-staff')]);
  assert.equal(results.length, 2); assert.equal(calls, 1);
});
test('refresh response cannot resurrect a logged-out session', async () => {
  const pending = deferred();
  const h = harness(async c => c.url.endsWith('/logout') ? response(c, {}) : (await pending.promise, response(c, { access_token: 'stale' })));
  h.tokenMemory.setItem('token', 'old');
  const task = h.restoreSession(); h.tokenMemory.removeItem(); pending.resolve();
  assert.equal(await task, null); assert.equal(h.tokenMemory.getItem(), null);
});
test('refresh response cannot overwrite a subsequent login', async () => {
  const pending = deferred(); const h = harness(async c => { await pending.promise; return response(c, { access_token: 'old-account' }); });
  const task = h.restoreSession(); h.tokenMemory.setItem('token', 'new-account'); pending.resolve();
  assert.equal(await task, 'new-account');
});
test('temporary refresh outage preserves credentials and propagates a retryable error', async () => {
  const h = harness(async c => { throw failure(c, 503); }); h.tokenMemory.setItem('token', 'existing');
  const client = axios.create({ adapter: async c => { throw failure(c, 401); } }); h.secureHttp(client);
  await assert.rejects(client.get('/auth/me'), e => e.response.status === 503);
  assert.equal(h.tokenMemory.getItem(), 'existing');
});
test('rejected refresh clears cached session and broadcasts local state change', async () => {
  const h = harness(async c => { throw failure(c, 401); }); h.tokenMemory.setItem('token', 'old');
  assert.equal(await h.restoreSession(), null); assert.equal(h.events.at(-1).detail, null);
});
test('cross-tab logout invalidates a pending refresh', async () => {
  const pending = deferred(); const h = harness(async c => { await pending.promise; return response(c, { access_token: 'old' }); });
  const task = h.restoreSession(); h.channels[0].receive({ data: { type: 'logout' } }); pending.resolve();
  assert.equal(await task, null); assert.equal(h.events.at(-1).detail, null);
});
test('public login failure never attempts refresh', async () => {
  let calls = 0; const h = harness(async c => { calls++; return response(c, {}); });
  const client = axios.create({ adapter: async c => { throw failure(c, 401); } }); h.secureHttp(client);
  await assert.rejects(client.post('/auth/login')); assert.equal(calls, 0);
});
test('Global refresh uses the same production fallback as the API client', async () => {
  if (!__dirname.includes('jetsim-global-site')) return;
  let base; const h = harness(async c => { base = c.baseURL; return response(c, { access_token: 'fresh' }); });
  await h.restoreSession(); assert.equal(base, 'https://api.jet-sim.com');
});
test('responses from the previous account cannot populate the new account or trigger its logout', async () => {
  for (const status of [200, 401]) {
    const pending = deferred(), started = deferred();
    const h = harness(async c => response(c, { access_token: 'unused' })); h.tokenMemory.setItem('token', 'account-a');
    const client = axios.create({ adapter: async c => { started.resolve(); await pending.promise; if (status === 401) throw failure(c, 401); return response(c, { name: 'account-a' }); } }); h.secureHttp(client);
    const request = client.get('/auth/me'); await started.promise;
    h.tokenMemory.setItem('token', 'account-b'); pending.resolve();
    await assert.rejects(request, e => axios.isCancel(e));
    assert.equal(h.tokenMemory.getItem(), 'account-b');
    assert.equal(h.events.at(-2).detail, null);
  }
});
