importScripts('design-tokens.js');
importScripts('review.js');
importScripts('i18n.js');
const reviewStore=designInspectReview.createStore(chrome);
const channel = "design-inspect";
const files = ["design-tokens.js", "i18n.js", "figma-icons.js", "geometry.js", "css-values.js", "layout-icons.js", "spacing.js", "box-model.js", "review.js", "review-overrides.js", "review-panel.js", "inspector-platform.js","inspector-overlay.js","inspector-ui.js","inspect.js"];
const notifyPanel = (tabId, message) => chrome.runtime.sendMessage({channel:'design-inspect-panel', tabId, ...message}).catch(() => null);
const send = (tabId, frameId, message) => {
  if(frameId===0 && ['review-updated','review-clear','review-view','review-reset-preview','destroy'].includes(message.type))notifyPanel(tabId,message);
  return chrome.tabs.sendMessage(tabId, {channel, ...message}, {frameId}).catch(() => null);
};
const state = tabId => send(tabId, 0, {type:"get-state"});
const frames = async tabId => (await chrome.webNavigation.getAllFrames({tabId})) || [];
const fontCache=new Map();
const frameAccessOrigins=new Map();
let captureBusy=false, lastCapture=0;
const pixelCache=new Map();
const hoverPins=new Map();
const automaticHoverTabs=new Set(),hoverTasks=new Map();
const hoverReleaseTimers=new Map();
const hoverLocations=new Map();
const debuggerSessions=new Map();
const panelConnections=new Map();
const inspectorSessions=new Map();
const inspectorSessionsReady=chrome.storage?.session?.get('designInspectOpenTabs').then(settings=>{
  for(const [tabId,view]of Object.entries(settings.designInspectOpenTabs||{}))if(!inspectorSessions.has(Number(tabId)))inspectorSessions.set(Number(tabId),view);
})||Promise.resolve();
function rememberInspector(tabId,view){
  if(inspectorSessions.get(tabId)===view)return;
  if(view)inspectorSessions.set(tabId,view);else inspectorSessions.delete(tabId);
  chrome.storage?.session?.set({designInspectOpenTabs:Object.fromEntries(inspectorSessions)}).catch(error=>console.debug('Design Inspect session:',error.message));
}

let preferredView='side-panel';
let preferredLanguage=globalThis.designInspectI18n?.normalize(globalThis.navigator?.language)||'en';
const uiText=text=>globalThis.designInspectI18n?.translate(text,preferredLanguage)||text;
chrome.storage?.local.get('designInspectLanguage',settings=>{if(['en','ru'].includes(settings.designInspectLanguage))preferredLanguage=settings.designInspectLanguage;chrome.action.setTitle?.({title:uiText('Toggle Design Inspect')});});
chrome.storage?.onChanged?.addListener((changes,area)=>{if(area==='local'&&changes.designInspectLanguage){preferredLanguage=changes.designInspectLanguage.newValue;chrome.action.setTitle?.({title:uiText('Toggle Design Inspect')});}});
chrome.storage?.local.get('designInspectView',settings=>{if(['side-panel','popover'].includes(settings.designInspectView))preferredView=settings.designInspectView;});
chrome.sidePanel?.setOptions({enabled:false}).catch(error=>console.debug('Design Inspect side panel:',error.message));

async function ensureDebugger(tabId){
  if(!debuggerSessions.has(tabId)){
    debuggerSessions.set(tabId,(async()=>{
      await chrome.debugger.attach({tabId},'1.3');
      await chrome.debugger.sendCommand({tabId},'DOM.enable');
      await chrome.debugger.sendCommand({tabId},'DOM.getDocument',{depth:0});
      await chrome.debugger.sendCommand({tabId},'CSS.enable');
      await chrome.debugger.sendCommand({tabId},'Runtime.evaluate',{expression:'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))',awaitPromise:true});
    })());
  }
  try{await debuggerSessions.get(tabId);return true;}catch(error){debuggerSessions.delete(tabId);try{await chrome.debugger.detach({tabId});}catch{}console.debug('Design Inspect debugger:',error.message);return false;}
}
async function pinHover(tabId, point) {
  const target={tabId};
  try {
    if(hoverPins.has(tabId))await releaseHover(tabId);
    if(!await ensureDebugger(tabId))return false;
    await chrome.debugger.sendCommand(target,'DOM.getDocument',{depth:0});
    let evaluated;
    if(point){
      const located=await chrome.debugger.sendCommand(target,'DOM.getNodeForLocation',{x:Math.round(point.x),y:Math.round(point.y)});
      const resolved=await chrome.debugger.sendCommand(target,'DOM.resolveNode',{backendNodeId:located.backendNodeId,objectGroup:'design-inspect-hover'});
      evaluated=await chrome.debugger.sendCommand(target,'Runtime.callFunctionOn',{objectId:resolved.object.objectId,functionDeclaration:'function(){const nodes=[];for(let node=this;node;node=node.parentElement)nodes.push(node);return nodes;}',objectGroup:'design-inspect-hover',returnByValue:false});
    }else evaluated=await chrome.debugger.sendCommand(target,'Runtime.evaluate',{expression:"Array.from(document.querySelectorAll(':hover'))",objectGroup:'design-inspect-hover',returnByValue:false});
    const objectId=evaluated.result?.objectId;
    if(!objectId)throw Error('No hovered elements to pin');
    const {result:properties=[]}=await chrome.debugger.sendCommand(target,'Runtime.getProperties',{objectId,ownProperties:true});
    const nodes=[];
    for(const property of properties)if(/^\d+$/.test(property.name)&&property.value?.objectId) {
      const requested=await chrome.debugger.sendCommand(target,'DOM.requestNode',{objectId:property.value.objectId});
      if(requested.nodeId)nodes.push(requested.nodeId);
    }
    await chrome.debugger.sendCommand(target,'Runtime.releaseObjectGroup',{objectGroup:'design-inspect-hover'});
    if(!nodes.length)throw Error('No hovered elements to pin');
    hoverPins.set(tabId,nodes);
    for(const nodeId of nodes)await chrome.debugger.sendCommand(target,'CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['hover']});
    return true;
  } catch(error) {
    console.debug('Design Inspect hover pin:',error.message);
    await releaseHover(tabId);
    return false;
  }
}
async function releaseHover(tabId,detach=false) {
  if(detach)await hoverTasks.get(tabId)?.catch(()=>null);
  if(detach)hoverLocations.delete(tabId);
  clearTimeout(hoverReleaseTimers.get(tabId));hoverReleaseTimers.delete(tabId);
  automaticHoverTabs.delete(tabId);
  const nodes=hoverPins.get(tabId)||[];
  hoverPins.delete(tabId);
  for(const nodeId of nodes)try{await chrome.debugger.sendCommand({tabId},'CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});}catch{}
  if(detach){
    await debuggerSessions.get(tabId)?.catch(()=>null);debuggerSessions.delete(tabId);
    try{await chrome.debugger.detach({tabId});}catch{}
  }
}

function scheduleUIHoverRelease(tabId,{sender,point,time=Date.now()}){
  // One transit timer per tab also covers movement between documents and iframes.
  clearTimeout(hoverReleaseTimers.get(tabId));
  const timer=setTimeout(()=>{
    handle({type:'release-ui-hover',point,hoverTimer:timer},sender).catch(error=>console.debug('Design Inspect hover release:',error.message));
  },Math.max(0,250-(Date.now()-time)));
  hoverReleaseTimers.set(tabId,timer);
}

async function broadcast(tabId, message, except = -1) {
  await Promise.allSettled((await frames(tabId)).filter(f => f.frameId !== except).map(f => send(tabId, f.frameId, message)));
}
async function inject(tabId, frameId) {
  await chrome.scripting.executeScript({target:{tabId, frameIds:[frameId]}, files});
}
async function attachFrames(tabId) {
  const current = await state(tabId);
  if (!current) return;
  const all = await frames(tabId);
  if (!all.some(f => f.frameId === current.activeFrameId)) {
    await send(tabId, 0, {type:"frame-gone", frameId:current.activeFrameId});
    await broadcast(tabId, {type:"active", activeFrameId:0});
  }
  const blocked = [];
  await Promise.allSettled(all.filter(f => f.frameId !== 0).map(async f => {
    try { await inject(tabId, f.frameId); }
    catch { blocked.push({frameId:f.frameId, url:f.url}); }
  }));
  frameAccessOrigins.set(tabId, [...new Set(blocked.map(f => originPattern(f.url)).filter(Boolean))]);
  await send(tabId, 0, {type:"frame-status", blocked, origins:frameAccessOrigins.get(tabId)});
  return blocked;
}
async function toggle(tab, initialView='side-panel') {
  // The native callback retains the action gesture while preparing a new tab's panel.
  const opening=initialView==='side-panel'?new Promise(resolve=>{
    chrome.sidePanel.setOptions({tabId:tab.id,path:`sidepanel.html?tabId=${tab.id}`,enabled:true},()=>{
      if(chrome.runtime.lastError){resolve(Error(chrome.runtime.lastError.message));return;}
      chrome.sidePanel.open({tabId:tab.id}).then(()=>resolve(null),resolve);
    });
  }):Promise.resolve(null);
  try {
    if (await state(tab.id)) {rememberInspector(tab.id,null);await opening;frameAccessOrigins.delete(tab.id);pixelCache.delete(tab.id);await broadcast(tab.id, {type:"destroy"});await releaseHover(tab.id,true);await chrome.sidePanel?.setOptions({tabId:tab.id,enabled:false});}
    else {await ensureDebugger(tab.id);await inject(tab.id, 0);await attachFrames(tab.id);const error=await opening;if(error)throw error;await send(tab.id,0,{type:'set-view',view:initialView});}
    await chrome.action.setBadgeText({tabId:tab.id, text:""});
    await chrome.action.setTitle({tabId:tab.id, title:uiText("Toggle Design Inspect")});
  } catch (error) {
    console.warn("Design Inspect cannot open on this page", error);
    await chrome.action.setBadgeText({tabId:tab.id, text:"!"});
    await chrome.action.setTitle({tabId:tab.id, title:uiText("Cannot inspect this page. Open a regular website and try again.")});
  }
}
function openInspector(tab) {
  toggle(tab,preferredView);
}
chrome.action.onClicked.addListener(openInspector);

function originPattern(url) {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? `${parsed.protocol}//${parsed.hostname}/*` : null;
  } catch { return null; }
}
async function handle(message, sender) {
  if(!sender.tab && sender.url?.startsWith(chrome.runtime.getURL('sidepanel.html')+'?')){
    const tabId=Number(new URL(sender.url).searchParams.get('tabId'));
    if(!Number.isInteger(tabId)||tabId<0||message.tabId!==tabId)return;
    if(message.type==='panel-ready')return send(tabId,0,{type:'get-panel-state'});
    if(message.type==='panel-visibility'&&typeof message.visible==='boolean'){
      const port=panelConnections.get(tabId);if(port)port.panelVisible=message.visible;
      if(message.visible)return send(tabId,0,{type:'set-view',view:'side-panel'});
      return;
    }
    if(message.type==='panel-settings')return send(tabId,0,{type:'panel-settings',settings:message.settings});
    if(!['set-view','close','platform-info','settings-icon','review-assets','review-operation','review-target','review-compare','pick','shortcut','modifiers','font','open-access','toggle-pinned-inspect','release-hover','enter-ui-hover'].includes(message.type))return;
    sender={...sender,tab:{id:tabId},frameId:0};
  }
  const tabId = sender.tab?.id;
  if (tabId === undefined || !Number.isInteger(sender.frameId)) return;
  const frameId = sender.frameId;
  if(['preserve-ui-hover','release-ui-hover','enter-ui-hover','move-ui-hover'].includes(message.type)){
    const task=(hoverTasks.get(tabId)||Promise.resolve()).then(async()=>{
      const time=Math.min(Number.isFinite(message.time)?message.time:Date.now(),Date.now()+1000);
      const previous=hoverLocations.get(tabId);
      // Frame messages may arrive after newer pointer events from the native panel.
      if(['enter-ui-hover','move-ui-hover'].includes(message.type)){
        if(previous&&time<previous.time)return;
        hoverLocations.set(tabId,{time,inspector:message.type==='enter-ui-hover',sender,point:message.point});
      }
      if(message.type==='release-ui-hover'||(message.type==='move-ui-hover'&&previous?.inspector)){
        if(message.hoverTimer!==undefined&&hoverReleaseTimers.get(tabId)!==message.hoverTimer)return;
        if(message.hoverTimer===undefined&&previous&&time<previous.time)return;
        clearTimeout(hoverReleaseTimers.get(tabId));hoverReleaseTimers.delete(tabId);
        if(automaticHoverTabs.delete(tabId))await releaseHover(tabId);
        await broadcast(tabId,{type:'ui-hover-released',frameId,point:message.point,time});
        notifyPanel(tabId,{type:'ui-hover-released',time});
        return;
      }
      if(message.type==='enter-ui-hover'){
        clearTimeout(hoverReleaseTimers.get(tabId));hoverReleaseTimers.delete(tabId);
        if(automaticHoverTabs.has(tabId)){
          await broadcast(tabId,{type:'ui-hover-transfer',inspector:true});
          notifyPanel(tabId,{type:'ui-hover-transfer',inspector:true});
        }
        return;
      }
      if(message.type==='move-ui-hover'){
        if(automaticHoverTabs.has(tabId))scheduleUIHoverRelease(tabId,hoverLocations.get(tabId));
        return;
      }
      const current=await state(tabId),point=message.point||current?.hoverPoint;
      if(current?.mode!=='inspect'||hoverPins.has(tabId)||!point||![point.x,point.y].every(Number.isFinite))return;
      automaticHoverTabs.add(tabId);
      const location=hoverLocations.get(tabId);
      const inspector=location&&location.time>time?location.inspector:message.inspector===true||location?.inspector===true;
      await broadcast(tabId,{type:'ui-hover-transfer',inspector});
      notifyPanel(tabId,{type:'ui-hover-transfer',inspector});
      await pinHover(tabId,point);
      if(!inspector)scheduleUIHoverRelease(tabId,location||{sender,time});
    });
    hoverTasks.set(tabId,task);
    try{await task;}finally{if(hoverTasks.get(tabId)===task)hoverTasks.delete(tabId);}
    return;
  }
  if(message.type==='set-view'&&frameId===0){
    if(!['popover','side-panel'].includes(message.view))return;
    chrome.tabs.sendMessage(tabId,{channel,type:'preserve-view'}).catch(()=>null);
    if(message.view==='side-panel'){
      // Call before any await: Chrome does not carry the content-script gesture across it.
      await chrome.sidePanel.open({tabId});
      await send(tabId,0,{type:'set-view',view:message.view});
    }else{
      await send(tabId,0,{type:'set-view',view:message.view});
      if(chrome.sidePanel.close)await chrome.sidePanel.close({tabId});
      else {
        await chrome.sidePanel.setOptions({tabId,enabled:false});
        await chrome.sidePanel.setOptions({tabId,enabled:true});
      }
    }
    preferredView=message.view;
    await chrome.storage.local.set({designInspectView:preferredView});
    return {ok:true};
  }
  if(message.type==='panel-state'&&frameId===0){rememberInspector(tabId,message.state.view);return notifyPanel(tabId,{type:'panel-state',state:message.state});}
  if(message.type==='platform-info'&&frameId===0)return chrome.runtime.getPlatformInfo();
  if(message.type==='settings-icon'&&frameId===0)return {svg:await (await fetch(chrome.runtime.getURL('assets/icons/settings.svg'))).text()};
  if(message.type==='review-open-spacing'){
    const current=await state(tabId);
    if(current?.activeFrameId!==frameId||typeof message.anchorId!=='string'||message.anchorId.length>100||!(/^(?:margin|padding)-(?:top|right|bottom|left)$|^(?:row|column)-gap$/).test(message.property))return;
    return send(tabId,0,{type:'review-open-spacing',frameId,property:message.property,anchorId:message.anchorId});
  }
  if(message.type==='review-assets'&&frameId===0){return {icons:Object.fromEntries(await Promise.all(['copyAll','record','pencil','complete','copy','more','folder','delete','edit'].map(async name=>[name,await (await fetch(chrome.runtime.getURL('assets/fix-notes/'+name+'.svg'))).text()])))};}
  if(message.type==='review-restore'){
    if(frameId!==0&&(await frames(tabId)).filter(frame=>frame.url===sender.url).length!==1)return {records:[]};
    const result=await reviewStore.run(tabId,'get');
    return {records:result.document?.status==='recording'?result.document.records:[]};
  }
  if(message.type==='review-operation'&&frameId===0){
    if(!(await state(tabId)))throw Error('Inspector is closed.');
    if(!['get','stop','new','delete','export','export-all'].includes(message.operation))throw Error('Unsupported review operation.');
    const result=await reviewStore.run(tabId,message.operation,message.payload);
    if(message.operation==='new'||result.deletedActive)await broadcast(tabId,{type:'review-clear'});
    return result;
  }
  if(message.type==='review-target'&&frameId===0){
    const current=await state(tabId);
    if(!current||current.activeFrameId!==message.targetFrameId)throw Error('Select the element again.');
    return await send(tabId,message.targetFrameId,{type:'review-edit',command:message.command});
  }
  if(message.type==='review-change'){
    const current=await state(tabId);
    if(!current||current.activeFrameId!==frameId)throw Error('Selection is no longer active.');
    const event=message.event;
    if(!event||!['parameter','comment'].includes(event.kind)||!event.context||!event.identity)throw Error('Invalid review change.');
    if(event.kind==='parameter'&&!/^@[^\s<>/=]+$/.test(event.property)&&!/^(font|border|width|height|display|position|box-sizing|flex-direction|justify-content|align-items|gap|row-gap|column-gap|background-color|border-[a-z-]+|font-[a-z-]+|line-height|letter-spacing|color|margin-(top|right|bottom|left)|padding-(top|right|bottom|left))$/.test(event.property))throw Error('Unsupported property: '+event.property);
    if(event.kind==='comment'&&(typeof event.comment!=='string'||event.comment.length>20000))throw Error('Comment is too long.');
    if(event.context.url!==current.reviewContext.url||event.context.width!==current.reviewContext.width||event.context.height!==current.reviewContext.height)throw Error('Page or viewport changed. Select the element again.');
    if(frameId!==0)event.context.frameUrl=sender.url;else delete event.context.frameUrl;
    const result=await reviewStore.run(tabId,'change',event);
    if(result.started)await broadcast(tabId,{type:'review-reset-preview'});
    await send(tabId,0,{type:'review-updated',result});return result;
  }
  if(message.type==='review-compare'){
    await broadcast(tabId,{type:'review-view',after:message.after!==false});return {ok:true};
  }
  if(message.type==='toggle-pinned-inspect'&&frameId===0) {
    const current=await state(tabId);
    if(!current)return {ok:false};
    if(current.mode==='inspect'){await releaseHover(tabId);return {ok:true,mode:'use',pinned:false};}
    return {ok:true,mode:'inspect',pinned:await pinHover(tabId)};
  } else if(message.type==='release-hover'&&frameId===0) {
    await releaseHover(tabId);return {ok:true};
  } else if(message.type==='pixel-invalidate') {
    pixelCache.delete(tabId);await send(tabId,0,{type:'probe-clear'});
  } else if(message.type==='eyedropper-toggle') {
    const current=await state(tabId);
    if(current?.mode==='inspect')await send(tabId,0,{type:'eyedropper-toggle'});
  } else if(message.type==='pixel' && frameId===0) {
    const current=await state(tabId);
    if(current?.mode!=='inspect' || !current.eyedropper)return {error:'Eyedropper is inactive'};
    const {x,y,width,height}=message;
    if(![x,y,width,height].every(Number.isFinite) || width<=0 || height<=0 || x<0 || y<0 || x>=width || y>=height)return {error:'Invalid sample position'};
    const tab=await chrome.tabs.get(tabId);
    if(!tab.active || !(await chrome.windows.get(tab.windowId)).focused)return {error:'Return to this tab to sample colors'};
    let cached=pixelCache.get(tabId);
    if(!cached || Date.now()-cached.time>700 || cached.width!==width || cached.height!==height) {
      if(captureBusy || Date.now()-lastCapture<700)return {retry:true};
      captureBusy=true;
      try {
        await send(tabId,0,{type:'capture-mask',hidden:true});
        lastCapture=Date.now();
        const data=await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'});
        const active=(await chrome.tabs.query({active:true,windowId:tab.windowId}))[0];
        if(active?.id!==tabId)return {error:'Active tab changed'};
        const bitmap=await createImageBitmap(await (await fetch(data)).blob());
        const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),context=canvas.getContext('2d',{willReadFrequently:true});
        context.drawImage(bitmap,0,0);bitmap.close();
        if(!(await state(tabId))?.eyedropper)return {error:'Eyedropper is inactive'};
        cached={context,width,height,time:Date.now()};pixelCache.set(tabId,cached);
      } finally {captureBusy=false;await send(tabId,0,{type:'capture-mask',hidden:false});}
    }
    const canvas=cached.context.canvas;
    const rgba=[...cached.context.getImageData(Math.min(canvas.width-1,Math.floor(x*canvas.width/width)),Math.min(canvas.height-1,Math.floor(y*canvas.height/height)),1,1).data];
    return {rgba};
  } else if(message.type==='font' && frameId===0) {
    const file=(globalThis.designInspectTokens.fontAssets.find(font=>font.key===message.font) || globalThis.designInspectTokens.fontAssets[0]).file;
    if(!fontCache.has(file))fontCache.set(file,fetch(chrome.runtime.getURL('fonts/'+file)).then(response=>{if(!response.ok)throw Error('Inspector font unavailable');return response.arrayBuffer();}).then(buffer=>Array.from(new Uint8Array(buffer))).catch(error=>{fontCache.delete(file);throw error;}));
    return {bytes:await fontCache.get(file)};
  } else if(message.type==='pick' && frameId===0) {
    const current=await state(tabId);
    if(current?.mode==='inspect' && current.activeFrameId===message.frameId && Number.isInteger(message.nodeId))await send(tabId,current.activeFrameId,{type:'pick',nodeId:message.nodeId});
  } else if (message.type === "ready") {
    if(frameId===0)await chrome.sidePanel?.setOptions({tabId,path:`sidepanel.html?tabId=${tabId}`,enabled:true});
    if(frameId===0&&panelConnections.get(tabId)?.panelVisible)await send(tabId,0,{type:'set-view',view:'side-panel'});
    const current = await state(tabId);
    if (current) await send(tabId, frameId, {type:"configure", frameId, ...current});
    else if (frameId !== 0) await send(tabId, frameId, {type:"destroy"});
  } else if (message.type === "close" && frameId === 0) {
    rememberInspector(tabId,null);
    await chrome.sidePanel?.setOptions({tabId,enabled:false});
    await send(tabId,0,{type:'destroy'});
    frameAccessOrigins.delete(tabId);pixelCache.delete(tabId);await broadcast(tabId, {type:"destroy"}, 0);await releaseHover(tabId,true);
  } else if (message.type === "settings" && frameId === 0) {
    // Read settings after frame discovery so a delayed broadcast cannot restore an older mode.
    const all = await frames(tabId);
    const current = await state(tabId);
    if (current) {if(!current.eyedropper)pixelCache.delete(tabId);await Promise.allSettled(all.filter(f=>f.frameId!==0).map(f=>send(tabId,f.frameId,{type:"configure",...current})));}
  } else if (message.type === "select") {
    if (!(await state(tabId))) return;
    await send(tabId, 0, {type:"selection", frameId, url:sender.url, snapshot:message.snapshot});
    await broadcast(tabId, {type:"active", activeFrameId:frameId});
  } else if (message.type === "snapshot") {
    const current = await state(tabId);
    if (current?.activeFrameId === frameId && frameId !== 0) await send(tabId, 0, {type:"snapshot", frameId, url:sender.url, snapshot:message.snapshot});
  } else if (message.type === "shortcut") {
    const current = await state(tabId);
    if (current?.mode === "inspect") await send(tabId, current.activeFrameId, {type:"shortcut", key:message.key, shift:!!message.shift});
  } else if (message.type === "modifiers") {
    if (await state(tabId)) await broadcast(tabId, {type:"modifiers", alt:!!message.alt}, frameId);
  } else if (message.type === "open-access" && frameId === 0) {
    // Request before awaiting anything so the content-script click retains its user gesture.
    // The isolated panel retains browser-discovered hosts across worker restarts.
    const origins = frameAccessOrigins.get(tabId) || (Array.isArray(message.origins)?message.origins:[]).filter(origin=>
      typeof origin==='string' && originPattern(origin)===origin && !origin.includes('//*'));
    const granted = !origins.length || await chrome.permissions.request({origins});
    if (!granted) return {granted:false};
    const blocked = await attachFrames(tabId);
    return {granted:true, blockedCount:blocked?.length || 0};
  } else if (message.type === "frames-changed") {
    await attachFrames(tabId);
  }
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.channel !== channel) return;
  handle(message, sender).then(respond, error => {console.warn("Design Inspect", error); respond({error:error.message});});
  return true;
});
chrome.runtime.onConnect?.addListener(port=>{
  if(!port.name.startsWith('design-inspect-panel:')||!port.sender?.url?.startsWith(chrome.runtime.getURL('sidepanel.html')+'?'))return;
  const tabId=Number(new URL(port.sender.url).searchParams.get('tabId'));
  if(!Number.isInteger(tabId)||port.name!==`design-inspect-panel:${tabId}`)return;
  panelConnections.set(tabId,port);
  port.panelVisible=true;
  port.onDisconnect.addListener(async()=>{
    if(panelConnections.get(tabId)!==port)return;
    panelConnections.delete(tabId);
    if((await state(tabId))?.view==='side-panel')await handle({type:'close'},{tab:{id:tabId},frameId:0});
  });
});
chrome.sidePanel?.onClosed?.addListener(async ({tabId})=>{
  if(!Number.isInteger(tabId))return;
  const port=panelConnections.get(tabId);if(port)port.panelVisible=false;
  if((await state(tabId))?.view==='side-panel')await handle({type:'close'},{tab:{id:tabId},frameId:0});
});
chrome.webNavigation.onCommitted.addListener(async ({tabId, frameId}) => {
  if(frameId===0){frameAccessOrigins.delete(tabId);pixelCache.delete(tabId);await releaseHover(tabId);if(panelConnections.has(tabId))notifyPanel(tabId,{type:'panel-unavailable'});}
  if (frameId !== 0) {
    const current = await state(tabId);
    if (current?.activeFrameId === frameId) {
      await send(tabId, 0, {type:"frame-gone", frameId});
      await broadcast(tabId, {type:"active", activeFrameId:0});
    }
  }
});
chrome.webNavigation.onDOMContentLoaded.addListener(async ({tabId, frameId}) => {
  if(frameId===0){
    await inspectorSessionsReady;
    const view=panelConnections.get(tabId)?.panelVisible?'side-panel':inspectorSessions.get(tabId);
    if(view)try{await inject(tabId,0);await send(tabId,0,{type:'set-view',view});await attachFrames(tabId);}catch{notifyPanel(tabId,{type:'panel-unavailable'});}
  }
  if (frameId !== 0 && await state(tabId)) await attachFrames(tabId);
});

function debuggerDetached(source){
  const tabId=source.tabId;if(tabId===undefined)return;
  clearTimeout(hoverReleaseTimers.get(tabId));hoverReleaseTimers.delete(tabId);
  debuggerSessions.delete(tabId);automaticHoverTabs.delete(tabId);
  hoverLocations.delete(tabId);
  if(hoverPins.delete(tabId))send(tabId,0,{type:'hover-pin-lost'});
  broadcast(tabId,{type:'ui-hover-released'}).catch(()=>null);
  notifyPanel(tabId,{type:'ui-hover-released'});
}
chrome.debugger.onDetach.addListener(debuggerDetached);
chrome.tabs.onRemoved.addListener(tabId=>{rememberInspector(tabId,null);frameAccessOrigins.delete(tabId);pixelCache.delete(tabId);releaseHover(tabId,true);reviewStore.run(tabId,'close').catch(error=>console.warn('Review close:',error));});
