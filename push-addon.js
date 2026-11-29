'use strict';
// PWA 3.1: optional real push reminders. The desktop/Python assignments are unaffected.
// Personal data goes to the configured Worker ONLY after a user enables push.
(() => {
  const API_KEY = 'assignment-push-api-url-v31';
  // Public server address shared by this project's users (not a secret).
  const DEFAULT_API_URL = 'https://assignment-reminder-push.margad-reminders.workers.dev';
  const DEVICE_ID_KEY = 'assignment-push-device-id-v31';
  const DEVICE_TOKEN_KEY = 'assignment-push-device-secret-v31';
  const ENABLED_KEY = 'assignment-push-enabled-v31';
  const input = document.getElementById('push-api-url');
  const statusElement = document.getElementById('push-status');
  const byId = id => document.getElementById(id);
  let timer = null;
  let syncInProgress = false;
  let resyncRequested = false;

  const setStatus = text => { if (statusElement) statusElement.textContent = text; };
  const apiUrl = () => {
    const value = (input?.value || '').trim().replace(/\/+$/, '');
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('请填写 HTTPS 提醒服务网址。');
    }
    return url.origin;
  };
  const identity = () => {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    let token = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (!id || !token) {
      id = crypto.randomUUID();
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      token = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(DEVICE_ID_KEY, id);
      localStorage.setItem(DEVICE_TOKEN_KEY, token);
    }
    return {deviceId: id, secret: token};
  };
  const bytesFromBase64Url = text => {
    const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  };
  async function getJson(url, path, payload) {
    const response = await fetch(url + path, {
      method: payload ? 'POST' : 'GET',
      headers: payload ? {'Content-Type': 'application/json'} : {},
      body: payload ? JSON.stringify(payload) : undefined,
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `提醒服务器错误 (${response.status})`);
    return data;
  }
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  async function enablePush() {
    try {
      const url = apiUrl();
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setStatus('这台设备不支持 Web Push。请检查浏览器。'); return;
      }
      const onIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (onIOS && !isInstalled()) {
        setStatus('请先在 Safari 中选择 分享 → 添加到主屏幕，再从主屏幕图标打开 app。'); return;
      }
      // Must be directly triggered by the user's button tap (before any await).
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setStatus('未获得通知权限。请在 iPhone 设置中允许通知。'); return; }
      setStatus('正在注册手机通知…');
      const config = await getJson(url, '/api/config');
      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: bytesFromBase64Url(config.publicKey)
        });
      }
      await getJson(url, '/api/register', {...identity(), subscription: subscription.toJSON()});
      localStorage.setItem(API_KEY, url);
      localStorage.setItem(ENABLED_KEY, 'true');
      await syncReminders();
      setStatus('✅ 手机推送已启用。截止提醒已同步到云端，关闭 app 后也可以收到。');
    } catch (e) {
      setStatus('无法启用通知：' + e.message);
    }
  }

  function scheduleSync() {
    if (localStorage.getItem(ENABLED_KEY) !== 'true') return;
    clearTimeout(timer);
    timer = setTimeout(() => syncReminders().catch(e => setStatus('同步失败：' + e.message)), 1000);
  }
  async function syncReminders() {
    if (localStorage.getItem(ENABLED_KEY) !== 'true') return;
    if (syncInProgress) { resyncRequested = true; return; }
    syncInProgress = true;
    try {
      const url = localStorage.getItem(API_KEY);
      if (!url) throw new Error('提醒服务网址未配置');
      // Only send unfinished, future tasks. Times are converted from local time to UTC.
      const now = Date.now();
      const taskList = (typeof state !== 'undefined' && Array.isArray(state.tasks)) ? state.tasks : [];
      const tasks = taskList.filter(t => !t.done)
        .map(t => {
          const local = window.fromDeadline?.(t.deadline);
          return local && local.getTime() > now ? {
            id: String(t.id), course: String(t.course), name: String(t.name),
            dueISO: local.toISOString()
          } : null;
        }).filter(Boolean).slice(0, 60);
      await getJson(url, '/api/sync', {...identity(), tasks});
      setStatus(`✅ 云端提醒已同步：${tasks.length} 项未截止作业。`);
    } finally {
      syncInProgress = false;
      if (resyncRequested) { resyncRequested = false; scheduleSync(); }
    }
  }

  async function testPush() {
    try {
      if (localStorage.getItem(ENABLED_KEY) !== 'true') {
        setStatus('请先点击“启用通知”。'); return;
      }
      setStatus('正在发送测试通知…');
      await getJson(apiUrl(), '/api/test', identity());
      setStatus('✅ 已提交测试通知。请检查 iPhone 的通知中心/锁屏。');
    } catch (e) { setStatus('测试失败：' + e.message); }
  }
  async function disablePush() {
    if (localStorage.getItem(ENABLED_KEY) !== 'true') { setStatus('尚未启用手机推送。'); return; }
    try {
      await getJson(apiUrl(), '/api/unregister', identity());
      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
      localStorage.removeItem(ENABLED_KEY);
      setStatus('已关闭通知，云端提醒和设备订阅已删除。');
    } catch (e) { setStatus('关闭失败：' + e.message); }
  }

  // Automatically use the project's Cloudflare Worker on new devices.
  // Preserve the user's previous setting if notifications were already configured.
  if (input) {
    input.value = localStorage.getItem(API_KEY) || DEFAULT_API_URL;
    const label = document.querySelector('label[for="push-api-url"]');
    if (label) label.textContent = '提醒服务网址（已自动配置，通常无需修改）';
  }
  byId('push-enable')?.addEventListener('click', enablePush);
  byId('push-test')?.addEventListener('click', testPush);
  byId('push-disable')?.addEventListener('click', disablePush);
  byId('push-sync')?.addEventListener('click', () => {
    if (localStorage.getItem(ENABLED_KEY) !== 'true') { setStatus('请先启用通知。'); return; }
    try { localStorage.setItem(API_KEY, apiUrl()); syncReminders().catch(e => setStatus('同步失败：' + e.message)); }
    catch (e) { setStatus('网址有误：' + e.message); }
  });
  if (localStorage.getItem(ENABLED_KEY) === 'true') {
    setStatus('已启用推送；正在检查云端提醒…');
    setTimeout(scheduleSync, 1300);
  }
  // Existing app always calls saveTasks() after add/edit/delete/complete/import.
  if (typeof window.saveTasks === 'function') {
    const oldSaveTasks = window.saveTasks;
    window.saveTasks = function (...args) {
      const result = oldSaveTasks.apply(this, args);
      if (result) scheduleSync();
      return result;
    };
  }
  window.addEventListener('online', scheduleSync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSync(); });
})();
