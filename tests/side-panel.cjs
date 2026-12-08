const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const messages=[],opened=[];
const event={addListener(){}};
let closed;
const storage={};
const chrome={
  storage:{local:{get:(key,callback)=>callback(storage),set:async values=>Object.assign(storage,values)}},
  runtime:{getURL:path=>'chrome-extension://test/'+path,onMessage:event,onConnect:event,sendMessage:async()=>null},
  action:{onClicked:event},webNavigation:{onCommitted:event,onDOMContentLoaded:event},debugger:{onDetach:event},
  tabs:{onRemoved:event,sendMessage:async(tabId,message)=>{messages.push({tabId,message});return message.type==='get-state'?{view:'side-panel'}:{ok:true};}},
  webNavigation:{onCommitted:event,onDOMContentLoaded:event,getAllFrames:async()=>[{frameId:0}]},
  sidePanel:{setOptions:async()=>{},open:async options=>{opened.push(options);},close:async()=>{},onClosed:{addListener:fn=>{closed=fn;}}}
};
const context=vm.createContext({chrome,importScripts(){},designInspectReview:{createStore:()=>({})},console,URL,setTimeout,clearTimeout});
vm.runInContext(readFileSync(join(__dirname,'../background.js'),'utf8'),context);
const handle=(message,sender)=>context.handle(message,sender);
(async()=>{
  const opening=handle({type:'set-view',view:'side-panel'},{tab:{id:12},frameId:0});
  assert.equal(opened.length,1,'Native open runs synchronously in the click gesture');
  await opening;
  assert(messages.some(({tabId,message})=>tabId===12&&message.type==='set-view'&&message.view==='side-panel'));
  const sender={url:'chrome-extension://test/sidepanel.html?tabId=12'};
  await handle({type:'panel-settings',tabId:12,settings:{unit:'rem'}},sender);
  assert.equal(messages.at(-1).message.settings.unit,'rem','Side settings route to their own page');
  const count=messages.length;
  await handle({type:'panel-settings',tabId:99,settings:{unit:'px'}},sender);
  await handle({type:'review-change',tabId:12,event:{}},sender);
  assert.equal(messages.length,count,'Reject mismatched tabs and page-only operations');
  await closed({tabId:12});
  assert(messages.some(({message})=>message.type==='destroy'),'Native close destroys the inspector');
  await handle({type:'set-view',view:'popover',tabId:12},sender);
  assert.equal(messages.at(-1).message.view,'popover','Switching back restores the existing controller');
  assert.equal(storage.designInspectView,'popover','User view choice is persisted');
  vm.runInContext("toggle=(tab,view)=>globalThis.reopened={tab,view}",context);
  context.openInspector({id:99});
  assert.equal(context.reopened.view,'popover','Saved view is used on another tab');
  const restarted=vm.createContext({chrome,importScripts(){},designInspectReview:{createStore:()=>({})},console,URL,setTimeout,clearTimeout});
  vm.runInContext(readFileSync(join(__dirname,'../background.js'),'utf8'),restarted);
  vm.runInContext("toggle=(tab,view)=>globalThis.reopened={tab,view}",restarted);
  restarted.openInspector({id:12});
  assert.equal(restarted.reopened.view,'popover','Saved view survives worker restart');
  console.log('PASS: side panel gesture, tab routing, sender restrictions and native close');
})().catch(error=>{console.error(error);process.exitCode=1;});
