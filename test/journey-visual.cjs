// Production renderers and assets, fixture data; no LAN discovery or real capture.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
app.commandLine.appendSwitch('force-device-scale-factor','1');
const root=path.resolve(__dirname,'../src/public'),version=require('../package.json').version;
const labels=['Agent local','Réseau local','Découverte UDP','Identité distante','Autorisation','Disponibilité TCP','WebRTC et première image'];
const ids=['local-agent','local-network','udp-discovery','identity','authorization','tcp','webrtc'];
const report={local:{name:'Zepoh-',host:'192.0.2.1',port:47890,discoveryPort:47891},network:{linkType:'wifi',ssid:'École des Champions'},selectedInterface:{name:'Wi-Fi',address:'192.0.2.1',netmask:'255.255.255.0'},interfaces:[],peers:[],transport:{media:'WebRTC',iceServers:0},steps:labels.map((label,i)=>({id:ids[i],label,status:i===0?'ok':i===1?'check':'pending',evidence:i===1?'La vérification du réseau local a rencontré une erreur.':'Test de disposition',cause:i===1?'Vérifiez que les PC sont sur le même réseau, puis relancez la vérification.':''}))};
const peers=['Mariam N.','Jules T.','Samuel K.','Leïla M.'].map((name,i)=>({id:`fixture-${i}`,name,host:`192.0.2.${10+i}`,port:47890,trusted:i<3,casting:i===2,castSource:i===2?'Présentation du projet':null,fingerprint:'empreinte-de-test'}));
const hooks=`
window.fixture=async(state)=>{
 identity=${JSON.stringify({...report.local,version,id:'fixture-self'})};nameEl.value=identity.name;identityNameEl.textContent=identity.name;appVersionEl.textContent='v'+identity.version;
 activeCast=null;streamsEl.innerHTML='';peerRecords.clear();renderDiagnosticSummary(${JSON.stringify(report)});renderCastOverview();renderPeerList([]);renderAvailableCasts([]);
 if(state==='configuration'){setFlowView('configuration',true);return;}
 if(state==='help'){setFlowView('configuration',true);document.querySelector('.help-inline-link').click();return;}
 if(state==='discovery-empty'){setFlowView('discovery',true);return;}
 const peers=${JSON.stringify(peers)};
 peers.forEach((p,i)=>{peerRecords.set(p.id,p);peerNames.set(p.id,p.name);connectivityResults.set(p.id,{ok:true,latencyMs:18+i*3,source:'automatic'});});renderPeerList(peers);renderAvailableCasts(peers);
 if(state==='discovery-peers'){setFlowView('discovery',true);return;}
 setFlowView('sharing',true);if(state==='sharing')return;
 const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');ctx.fillStyle='#e7ebe3';ctx.fillRect(0,0,1920,1080);const stream=canvas.captureStream(1);
 if(state==='casting'){activeCast={stream,sourceDescription:'Fenêtre de présentation',viewers:new Map([['one',{peerId:peers[0].id}],['two',{peerId:peers[1].id}]])};renderCastOverview();return;}
 addStream(peers[2].id,'fixture-receiver',stream);
};window.fixtureStop=()=>stopReceivedStream('fixture-receiver','test',false);
window.fixtureNavigation=async()=>{
 const check=(value,message)=>{if(!value)throw Error(message);};
 const visible=selector=>document.querySelector(selector).getClientRects().length>0;
 const cast=activeCast,video=document.querySelector('.stream-player video'),media=cast?.stream||video?.srcObject;
 check(visible('[data-flow-step="configuration"]')&&visible('[data-flow-step="discovery"]'),'Earlier steps visible from sharing');
 for(const [step,section] of [['configuration','#network-setup-card'],['discovery','#participants-section'],['sharing',cast||video?'#streams-section':'#available-casts-section']]){
   document.querySelector('[data-flow-step="'+step+'"]').click();check(visible(section),'Step click opens '+step);
 }
 document.querySelector('.help-link').click();
 check(visible('#aide')&&!visible('#available-casts-section')&&!visible('#streams-section'),'Header help opens dedicated page');
 renderCastOverview();check(visible('#aide'),'Background rendering keeps help open');
 document.querySelector('.help-link').click();document.querySelector('#help-back').click();
 check(!visible('#aide')&&document.body.classList.contains('sharing-view'),'Help returns to sharing');
 check(document.activeElement===document.querySelector('.help-link'),'Return restores keyboard focus');
 document.querySelector('[data-flow-step="configuration"]').click();
 document.querySelector('.help-inline-link').scrollIntoView();const scroll=window.scrollY;
 document.querySelector('.help-inline-link').click();check(visible('#aide'),'Inline link opens same help page');
 document.querySelector('#help-back').click();check(visible('#network-setup-card')&&Math.abs(scroll-window.scrollY)<2,'Return restores configuration position');
 document.querySelector('.help-inline-link').click();document.querySelector('[data-flow-step="discovery"]').click();check(!visible('#aide')&&visible('#participants-section'),'Steps also leave help');
 document.querySelector('[data-flow-step="sharing"]').click();
 check(activeCast===cast,'Navigation preserves active cast');
 if(video)check(video===document.querySelector('.stream-player video')&&video.srcObject===media,'Navigation preserves receiver');
 if(media)check(media.getVideoTracks().every(track=>track.readyState==='live'),'Navigation keeps media tracks live');
 if(video){
   const wrapper=video.closest('[data-stream]'),player=wrapper.querySelector('.stream-player'),button=wrapper.querySelector('[data-fullscreen]');
   const native=player.requestFullscreen,exitNative=document.exitFullscreen;player.requestFullscreen=async()=>{Object.defineProperty(document,'fullscreenElement',{configurable:true,value:player});document.dispatchEvent(new Event('fullscreenchange'));};
   const nativeExit=document.exitFullscreen;Object.defineProperty(document,'exitFullscreen',{configurable:true,value:async()=>{Object.defineProperty(document,'fullscreenElement',{configurable:true,value:null});document.dispatchEvent(new Event('fullscreenchange'));}});
   await toggleFullscreen(video,wrapper);check(document.fullscreenElement===player&&button.getAttribute('aria-pressed')==='true','Native fullscreen enters on the complete player');
   Object.defineProperty(document,'fullscreenElement',{configurable:true,value:null});document.dispatchEvent(new Event('fullscreenchange'));check(button.getAttribute('aria-pressed')==='false','Native fullscreen exit updates button');
   const nativeWrapper=wrapper.requestFullscreen;player.requestFullscreen=async()=>{throw new Error('denied by fixture');};wrapper.requestFullscreen=async()=>{throw new Error('denied by fixture');};await toggleFullscreen(video,wrapper);
   check(wrapper.classList.contains('fullscreen-fallback')&&button.getAttribute('aria-pressed')==='true','Denied native fullscreen enters fallback');
   await toggleFullscreen(video,wrapper);check(!wrapper.classList.contains('fullscreen-fallback')&&button.getAttribute('aria-pressed')==='false','Fallback fullscreen exits from same button');
   player.requestFullscreen=native;wrapper.requestFullscreen=nativeWrapper;Object.defineProperty(document,'exitFullscreen',{configurable:true,value:nativeExit||exitNative});check(video.srcObject===media&&media.getVideoTracks().every(track=>track.readyState==='live'),'Fullscreen changes preserve live media');
 }
};
`;
let announcedTitle;
const server=http.createServer((req,res)=>{
 if(req.url.startsWith('/api/')){
  res.setHeader('Content-Type','application/json');
  if(req.url==='/api/cast-state'){let body='';req.on('data',chunk=>body+=chunk);req.on('end',()=>{announcedTitle=JSON.parse(body).source;res.end('{"ok":true}');});return;}
  res.end(JSON.stringify(req.url==='/api/diagnostics'?report:req.url==='/api/peers'?{peers:[]}:{messages:[],ok:true}));return;
 }
 const pathname=req.url.split('?')[0],filename=path.join(root,pathname==='/'?'index.html':pathname);
 try{let data=fs.readFileSync(filename);if(pathname==='/app.js')data=data.toString().replace('init().catch((error) => setStatus(error.message, true));',hooks);
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.ttf':'font/ttf'};res.setHeader('Content-Type',types[path.extname(filename)]||'application/octet-stream');res.end(data);
 }catch{res.writeHead(404);res.end();}
});
app.whenReady().then(async()=>{
 const output=path.resolve(__dirname,`../work/ui-review-${version}`);fs.mkdirSync(output,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const window=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 window.webContents.on('console-message',(_event,level,message)=>{if(level>=2)console.error('Renderer:',message);});
 try{await window.loadURL(`http://127.0.0.1:${server.address().port}/`);
 for(const width of process.env.EK_VISUAL_ACTIONS_ONLY?[]:[1440,1280,1024,900,680,390]){window.setContentSize(width,1000);
 for(const state of ['configuration','discovery-empty','discovery-peers','sharing','casting','receiver','help']){
 window.setContentSize(width,width===1440?(state==='configuration'?1580:1115):1000);
 await window.webContents.executeJavaScript(`fixture('${state}').then(()=>document.fonts.ready).then(()=>Promise.all([...document.images].map(img=>img.decode()))).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))`);
 const result=await window.webContents.executeJavaScript(`(()=>{const visible=el=>el.getClientRects().length>0;return {
 overflow:document.documentElement.scrollWidth>innerWidth,outside:[...document.querySelectorAll('button,input,select')].filter(visible).filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth+1}).map(el=>el.outerHTML),
 fonts:document.fonts.check('700 32px Manrope')&&document.fonts.check('14px Inter'),numberDisplay:getComputedStyle(document.querySelector('.flow-step-number')).display,
 images:[...document.images].filter(visible).map(img=>({src:img.getAttribute('src'),ok:img.complete&&img.naturalWidth>0,width:img.getBoundingClientRect().width,height:img.getBoundingClientRect().height})),
 videoWidth:document.querySelector('.stream-player video')?.getBoundingClientRect().width||0,launchVisible:visible(document.querySelector('.share-launch-card')),currentSteps:document.querySelectorAll('.diagnostic-step.current').length};})()`);
 assert.equal(result.overflow,false,`${state} overflow at ${width}: ${JSON.stringify(result)}`);assert.deepEqual(result.outside,[],`${state} controls at ${width}`);assert.equal(result.fonts,true);assert.equal(result.numberDisplay,'grid');
 const dimensions={'wifi.svg':28,'launch.svg':36,'cast.svg':28,'peer.svg':26,'viewer.svg':32,'broadcast-monitor.svg':18.7,'broadcast-waves.svg':8.2};
 for(const img of result.images){assert.ok(img.ok,img.src);assert.ok(Math.abs(img.width-dimensions[path.basename(img.src)])<.1,JSON.stringify(img));}
 if(state==='configuration')assert.equal(result.currentSteps,1);if(state==='casting'||state==='receiver')assert.equal(result.launchVisible,false);if(state==='receiver')assert.ok(result.videoWidth>width*.6,'Receiver video must not collapse');
 if(['sharing','casting','receiver'].includes(state)){const navigation=await window.webContents.executeJavaScript('fixtureNavigation().then(()=>"ok").catch(error=>"FAIL: "+error.stack)');assert.equal(navigation,'ok',navigation);}
 if(width===1440||width===390)fs.writeFileSync(path.join(output,`${state}-${width}.png`),(await window.webContents.capturePage()).toPNG());
 }console.log(`Seven states and navigation round trips OK at ${width}px`);}
 await window.webContents.executeJavaScript("fixture('receiver')");
 await window.webContents.executeJavaScript('fixtureStop()');assert.equal(await window.webContents.executeJavaScript("document.body.classList.contains('stream-view')"),false,'Stopping receiver returns to broadcasts');
 await window.webContents.executeJavaScript("fixture('casting')");
 await window.webContents.executeJavaScript(`(async()=>{document.querySelector('#cast-title').value='Titre annoncé de test';document.querySelector('#cast-title-form').requestSubmit();const end=Date.now()+3000;while(document.querySelector('#cast-title-form button').disabled){if(Date.now()>end)throw Error('Title save timeout');await new Promise(r=>setTimeout(r,10));}})()`);
 assert.equal(announcedTitle,'Titre annoncé de test');
 await window.webContents.executeJavaScript("fixture('configuration').then(()=>document.querySelector('#debug-refresh').onclick())");
 assert.equal(await window.webContents.executeJavaScript("document.querySelector('#debug-refresh').disabled"),false);
 assert.match(await window.webContents.executeJavaScript("document.querySelector('.refresh-status').textContent"),/terminée/);
 console.log('UI actions OK: title announced, refresh completed, receiver stop returns to broadcasts.');
 }finally{window.destroy();server.close();}app.quit();
}).catch(error=>{console.error(error);server.close();app.exit(1);});
