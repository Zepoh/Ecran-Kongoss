// Runs the real Electron main module with an isolated profile and closes it.
const {app}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ek-desktop-test-'));
app.setPath('userData',temp);
process.env.EK_PROFILE_PATH=path.join(temp,'profile.json');
process.env.EK_IDENTITY_KEY_PATH=path.join(temp,'identity.json');
process.env.EK_LOG_DIR=path.join(temp,'logs');
process.env.EK_PORT='48128';process.env.EK_DISCOVERY_PORT='48129';process.env.EK_HOST='127.0.0.1';
const deadline=setTimeout(()=>{console.error('Desktop failed to close within deadline');app.exit(1);},20000);
app.on('browser-window-created',(_event,window)=>{
  window.webContents.once('did-finish-load',async()=>{
    try{
      await window.webContents.executeJavaScript('document.fonts.ready');
      app.emit('second-instance');
      console.log('Real Electron window loaded and second-instance focus succeeded.');
      clearTimeout(deadline);
      // Main owns before-quit cleanup; parent command checks exit code/time.
      window.close();
    }catch(error){console.error(error);app.exit(1);}
  });
});
import(pathToFileURL(path.resolve(__dirname,'../desktop/main.mjs')).href).catch(error=>{console.error(error);app.exit(1);});
