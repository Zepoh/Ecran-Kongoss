// Exercise the real desktop entrypoint with deterministic Electron/agent doubles.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { EventEmitter } from 'node:events';

const source = fs.readFileSync(new URL('../desktop/main.mjs', import.meta.url), 'utf8');
async function scenario({ stalled = false } = {}) {
  const events = new EventEmitter();
  const windows = [];
  let exits = 0, relaunches = 0, finishStop;
  const errors = [];
  const timers = new Map();
  const app = Object.assign(events, {
    requestSingleInstanceLock: () => true,
    whenReady: () => Promise.resolve(),
    quit: () => events.emit('before-quit', { preventDefault() {} }),
    exit: () => { exits++; }, relaunch: () => { relaunches++; },
  });
  class Window extends EventEmitter {
    constructor() { super(); this.dead = false; this.focused = 0; windows.push(this); }
    isDestroyed() { return this.dead; }
    isMinimized() { assert.ok(!this.dead, 'Never access a destroyed BrowserWindow'); return true; }
    restore() { assert.ok(!this.dead); }
    show() { assert.ok(!this.dead); }
    focus() { assert.ok(!this.dead); this.focused++; }
    loadURL() { return Promise.resolve(); }
    static getAllWindows() { return windows.filter(w => !w.dead); }
  }
  const context = vm.createContext({ process: { platform: 'win32' }, URL, console,
    setTimeout: (cb) => { const id = {}; timers.set(id, cb); return id; },
    clearTimeout: id => timers.delete(id),
  });
  const electron = new vm.SyntheticModule(['app','BrowserWindow','desktopCapturer','dialog','session'], function () {
    this.setExport('app', app); this.setExport('BrowserWindow', Window);
    this.setExport('desktopCapturer', {});
    this.setExport('dialog', { showErrorBox: (...args) => errors.push(args) });
    this.setExport('session', { defaultSession: { setPermissionCheckHandler() {}, setPermissionRequestHandler() {}, setDisplayMediaRequestHandler() {} } });
  }, { context });
  const agent = new vm.SyntheticModule(['startAgent','stopAgent'], function () {
    this.setExport('startAgent', async () => ({ port: 47890 }));
    this.setExport('stopAgent', () => new Promise(resolve => { finishStop = resolve; }));
  }, { context });
  await agent.link(() => {}); await agent.evaluate();
  const module = new vm.SourceTextModule(source, { context, importModuleDynamically: async () => agent });
  await module.link(() => electron); await module.evaluate();
  const flush = async () => { for (let i=0;i<20;i++) await Promise.resolve(); };
  await flush();
  assert.equal(windows.length, 1);
  events.emit('second-instance'); assert.equal(windows[0].focused, 1);
  windows[0].dead = true; windows[0].emit('closed'); windows[0].emit('ready-to-show');
  events.emit('second-instance'); events.emit('second-instance'); await flush();
  assert.equal(windows.length, 2, 'Concurrent reopen creates a single replacement');
  windows[1].dead = true; windows[1].emit('closed');
  events.emit('window-all-closed');
  events.emit('second-instance');
  if (stalled) { for (const cb of [...timers.values()]) cb(); }
  else finishStop();
  await flush();
  assert.equal(exits, 1); assert.equal(relaunches, 1);
  finishStop(); await flush(); assert.equal(exits, 1);
  assert.deepEqual(errors, []);
}
await scenario(); await scenario({ stalled: true });
console.log('Desktop lifecycle OK: destroyed window, concurrent reopen and bounded shutdown/relaunch.');
