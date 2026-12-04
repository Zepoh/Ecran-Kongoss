// Render layout fixtures without starting discovery, capture or a real session.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

app.whenReady().then(async () => {
  const output = path.resolve(__dirname, '../work/ui-review');
  fs.mkdirSync(output, { recursive: true });
  const html = fs.readFileSync(path.resolve(__dirname, '../src/public/index.html'), 'utf8')
    .replace('<script type="module" src="/app.js"></script>', '')
    .replace('/assets/ecran-kongoss-logo.png', `data:image/png;base64,${fs.readFileSync(path.resolve(__dirname, '../src/public/assets/ecran-kongoss-logo.png')).toString('base64')}`);
  const window = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  try {
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    for (const width of [1440, 1024, 900, 680, 390]) {
      window.setContentSize(width, 900);
      await window.webContents.executeJavaScript(`
        document.querySelector('#peers').innerHTML = '<div class="peer"><span><strong>Zepoh-</strong> (ce PC)<span class="peer-meta">192.168.1.126:47890</span></span><span class="state-chip ok">Agent local</span></div><div class="peer"><span><strong>Design-département — participant de test</strong><span class="peer-meta">192.168.1.114:47890</span><span class="peer-status"><span class="peer-trust trusted">Pair autorisé</span></span></span><span class="peer-actions"><button class="secondary">Révoquer l’autorisation</button><button>Demander le flux de Design-département</button><button class="secondary">Tester la connectivité</button></span></div>';
        document.querySelector('.trust-panel').open = true;
        document.querySelector('#network-state').textContent = '1 participant découvert';
        document.querySelector('#status').textContent = '1 participant découvert sur le LAN.';
        document.querySelector('#app-version').textContent = 'v0.4.1';
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      `);
      const result = await window.webContents.executeJavaScript(`(() => {
        const title = document.querySelector('h1').getBoundingClientRect();
        const button = document.querySelector('#start-cast').getBoundingClientRect();
        const number = document.querySelector('.trust-step-number');
        const controls = [...document.querySelectorAll('button, input')].filter(el => el.getClientRects().length).map(el => el.getBoundingClientRect());
        return { overflow: document.documentElement.scrollWidth > innerWidth, titleWidth: title.width, buttonWidth: button.width, numberDisplay: getComputedStyle(number).display, outside: controls.some(r => r.left < 0 || r.right > innerWidth + 1) };
      })()`);
      assert.equal(result.overflow, false, `Page overflow at ${width}px`);
      assert.equal(result.outside, false, `Control outside viewport at ${width}px`);
      assert.ok(result.titleWidth >= 250, `Compressed heading at ${width}px`);
      assert.ok(result.buttonWidth < 300, `Stretched start button at ${width}px`);
      assert.equal(result.numberDisplay, 'grid');
      fs.writeFileSync(path.join(output, `layout-${width}.png`), (await window.webContents.capturePage()).toPNG());
      console.log(`Layout OK: ${width}px ${JSON.stringify(result)}`);
    }
  } finally { window.destroy(); }
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
