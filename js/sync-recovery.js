// Realtime events invalidate scoped reads; they never replay writes/business payloads.
let recoveryId = 0;
function connectionFailure(error) {
  return error?.status === 0 || error instanceof TypeError || /fetch|network|offline|connection|timeout/i.test(error?.message || '');
}
export function createRecoveryQueue({ isCurrent, refresh, onError, delay = 120, blocking = () => false }) {
  const pending = new Set();
  const id = `read-recovery-${++recoveryId}`;
  let timer, retryTimer, graceTimer, deadlineTimer;
  let running = false, stopped = false, subscribed = false, hasRead = false;
  let recovering = false, attempts = 0, needsRead = false;
  let revision = 0;
  const current = () => !stopped && isCurrent();
  const signal = state => {
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent('furgo-connection-recovery', { detail: { id, state, blocking: blocking() } }));
    }
  };
  const complete = () => {
    if (!recovering || !subscribed || needsRead || running || pending.size) return;
    recovering = false; attempts = 0;
    clearTimeout(retryTimer); clearTimeout(graceTimer); clearTimeout(deadlineTimer);
    retryTimer = graceTimer = deadlineTimer = undefined;
    signal('ready');
  };
  const begin = () => {
    if (recovering || !current()) return;
    recovering = true; needsRead = true; revision += 1;
    graceTimer = setTimeout(() => { if (current() && recovering) signal('slow'); }, 2000);
    deadlineTimer = setTimeout(() => { if (current() && recovering) signal('failed'); }, 15000);
  };
  const retry = () => {
    if (retryTimer || attempts >= 4 || !current()) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      invalidate('all');
    }, [1000, 2500, 5000, 10000][attempts++]);
  };
  const schedule = () => {
    if (running || timer || !current() || !pending.size) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { begin(); return; }
    timer = setTimeout(async () => {
      timer = undefined;
      if (!current()) return;
      running = true;
      const started = revision;
      const groups = [...pending]; pending.clear();
      let failed = false;
      try {
        const applied = await refresh(groups, current);
        if (current()) {
          // Portals with open editors can defer without pretending the read succeeded.
          if (applied === false || started !== revision) { needsRead = true; retry(); }
          else { needsRead = false; hasRead = true; }
        }
      } catch (error) {
        failed = true;
        if (current()) {
          if (connectionFailure(error)) { begin(); retry(); }
          else {
            // Permission/auth/version failures use their existing actionable
            // message, not a transient connection overlay or an automatic retry.
            recovering = false;
            clearTimeout(retryTimer); clearTimeout(graceTimer); clearTimeout(deadlineTimer);
            retryTimer = graceTimer = deadlineTimer = undefined; attempts = 0;
            onError(error); signal('stopped');
          }
        }
      } finally {
        running = false;
        if (pending.size) schedule();
        if (!failed) complete();
      }
    }, delay);
  };
  const invalidate = (...groups) => {
    if (!current()) return;
    for (const group of groups) pending.add(group);
    schedule();
  };
  return {
    invalidate,
    recover() { if (!current()) return; begin(); invalidate('all'); },
    initialRead() { hasRead = true; },
    retry() { attempts = 0; clearTimeout(retryTimer); retryTimer = undefined; this.recover(); },
    status(status) {
      if (!current()) return;
      if (status === 'SUBSCRIBED') {
        const wasSubscribed = subscribed; subscribed = true;
        if (!wasSubscribed && (!hasRead || recovering)) invalidate('all');
        complete();
      } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
        const firstFailure = !recovering;
        subscribed = false; begin();
        if (firstFailure) invalidate('all');
      }
    },
    stop() {
      stopped = true;
      for (const t of [timer, retryTimer, graceTimer, deadlineTimer]) clearTimeout(t);
      pending.clear(); signal('stopped');
    },
  };
}

// Own exactly one channel per reader. Supabase reconnects transient errors itself;
// a CLOSED/exhausted channel is replaced only after removing the previous channel.
export function manageRecoveryChannel({ client, queue, isCurrent, build, onSubscribed = () => {} }) {
  let channel, stopped = false, replacing = false, replaceTimer, debounce;
  let state = '', replacements = 0, lastWake = 0, hiddenAt = 0, lastTick = Date.now();
  const valid = () => !stopped && isCurrent();
  const visible = () => typeof document === 'undefined' || !document.hidden;
  const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;
  const replace = async () => {
    if (!valid() || replacing || !online() || !visible()) return;
    replacing = true;
    const previous = channel;
    channel = undefined;
    try {
      if (previous) await client.removeChannel(previous);
      if (!valid()) return;
      const next = build(); channel = next;
      next.subscribe(status => {
        if (!valid() || channel !== next) return;
        state = status; queue.status(status);
        if (status === 'SUBSCRIBED') {
          replacements = 0; clearTimeout(replaceTimer); replaceTimer = undefined; onSubscribed();
        } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) retryChannel();
      });
    } catch { if (valid()) retryChannel(); }
    finally { replacing = false; }
  };
  function retryChannel() {
    if (replaceTimer || replacements >= 4 || !valid()) return;
    replaceTimer = setTimeout(() => { replaceTimer = undefined; void replace(); }, [1500, 3000, 6000, 10000][replacements++]);
  }
  const wake = (force = false) => {
    if (!valid() || !visible() || !online()) return;
    const now = Date.now();
    if (!force && now - lastWake < 3000) return;
    lastWake = now;
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      if (!valid() || !visible() || !online()) return;
      queue.recover();
      if (state !== 'SUBSCRIBED') {
        replacements = 0;
        clearTimeout(replaceTimer); replaceTimer = undefined;
        void replace();
      }
    }, 200);
  };
  const onWake = () => wake();
  const manual = () => { queue.retry(); wake(true); };
  const offline = () => { queue.recover(); };
  const visibility = () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (Date.now() - hiddenAt > 3000 || state !== 'SUBSCRIBED') wake();
  };
  const pageShow = event => { if (event.persisted) wake(); };
  const listeners = [['online', onWake], ['offline', offline], ['focus', onWake], ['pageshow', pageShow], ['furgo-recovery-retry', manual]];
  for (const [name, fn] of listeners) window.addEventListener(name, fn);
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('resume', onWake);
  navigator.connection?.addEventListener?.('change', onWake);
  // Timer drift catches sleep/wake where focus/visibility events are absent.
  const heartbeat = setInterval(() => {
    const now = Date.now(), gap = now - lastTick; lastTick = now;
    if (gap > 45000 || (!channel && visible())) wake();
  }, 15000);
  void replace();
  return () => {
    stopped = true; clearInterval(heartbeat); clearTimeout(debounce); clearTimeout(replaceTimer);
    for (const [name, fn] of listeners) window.removeEventListener(name, fn);
    document.removeEventListener('visibilitychange', visibility);
    document.removeEventListener('resume', onWake);
    navigator.connection?.removeEventListener?.('change', onWake);
    queue.stop();
    if (channel) void client.removeChannel(channel).catch(() => {});
  };
}

export function syncFailureMessage(error) {
  const code = error?.code;
  const status = error?.status;
  if (code === 'FURGO_SYNC_VERSION_MISSING') return 'Some cloud records are missing required sync versions. The affected data could not be loaded or saved. Contact Furgo Support.';
  if (status === 401 || ['PGRST301', 'PGRST302', 'PGRST303'].includes(code)) return 'Your session could not be verified. Sign in again and reload.';
  if (status === 403 || code === '42501') return 'This account could not access the data. Check your portal access and reload.';
  if (status === 0 || error instanceof TypeError || /^(fetch failed|failed to fetch|networkerror)/i.test(error?.message || '')) return 'The connection was interrupted. Reconnect and reload to verify the latest data.';
  return 'Furgo could not confirm the cloud data. Reload to retry or contact Furgo Support.';
}

let stopPortal;
let portalChannelId = 0;

export function stopPortalRecovery() {
  stopPortal?.();
  stopPortal = undefined;
}

// Only an active Store or Seller view owns this channel.
export function watchPortalData({ client, root, tables, refresh, report, isCurrent, needsStockRefresh = () => false }) {
  stopPortalRecovery();
  const queue = createRecoveryQueue({
    isCurrent: () => root.isConnected && isCurrent(),
    refresh,
    onError: (error) => report(syncFailureMessage(error)),
  });
  const wake = () => queue.invalidate('all');
  const stopChannel = manageRecoveryChannel({
    client, queue, isCurrent: () => root.isConnected && isCurrent(),
    build: () => {
      const channel = client.channel(`furgo-active-portal:${++portalChannelId}`);
      for (const table of tables) {
        const filter = { event: '*', schema: 'public', table };
        if (table === 'app_data') filter.filter = 'record_id=eq.shared:furgo-demo-marketplace-products:shared';
        channel.on('postgres_changes', filter, wake);
      }
      return channel;
    },
  });
  // Warehouse-only changes do not emit a published event. While an inventory
  // view is visible, use a low-frequency read through the same scoped readers.
  const stockTimer = setInterval(() => {
    if (!document.hidden && navigator.onLine !== false && needsStockRefresh()) wake();
  }, 90000);
  stopPortal = () => {
    clearInterval(stockTimer);
    stopChannel();
  };
  return queue;
}

// A Store tracking form owns its DOM until the save is confirmed or it is
// cancelled. A read started before either transition cannot repaint it later.
export function createTrackingRefreshGuard() {
  const editing = new Set();
  let revision = 0;
  return {
    open(form) {
      if (editing.has(form)) return;
      editing.add(form);
      revision += 1;
    },
    close(form) { if (editing.delete(form)) revision += 1; },
    active: () => editing.size > 0,
    capture() {
      const started = revision;
      return () => !editing.size && revision === started;
    },
  };
}
