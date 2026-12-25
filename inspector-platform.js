globalThis.designInspectPlatform = function inspectPlatform() {
  const runtime = globalThis.chrome?.runtime;
  const storage = globalThis.chrome?.storage;
  const connected = Boolean(runtime?.id);
  const isSidePanel = location.protocol === 'chrome-extension:' && location.pathname === '/sidepanel.html';
  const panelTabId = isSidePanel ? Number(new URLSearchParams(location.search).get('tabId')) : null;

  async function bridge(type, data = {}) {
    if (!connected) return null;
    const message = {channel: 'design-inspect', type, ...data};
    if (isSidePanel) message.tabId = panelTabId;
    if (type.endsWith('-ui-hover') && data.time === undefined) message.time = performance.timeOrigin + performance.now();
    try { return await runtime.sendMessage(message); }
    catch (error) { console.debug('Design Inspect:', error.message); return null; }
  }
  return {runtime, storage, connected, isSidePanel, panelTabId, bridge};
};
