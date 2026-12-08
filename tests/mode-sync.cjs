const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const event={addListener(){}};
let mode='use',frameMode='inspect',releaseFrames,started;
const waiting=new Promise(resolve=>started=resolve);
let requests=0;
const chrome={
  runtime:{onMessage:event,onConnect:event,sendMessage:async()=>null},
  action:{onClicked:event},debugger:{onDetach:event},
  tabs:{onRemoved:event,sendMessage:async(tabId,message,{frameId})=>{
    if(message.type==='get-state')return {mode,unit:'auto',activeFrameId:0,eyedropper:false};
    if(message.type==='configure'&&frameId===1)frameMode=message.mode;
  }},
  webNavigation:{onCommitted:event,onDOMContentLoaded:event,getAllFrames:async()=>{
    if(++requests===1){started();await new Promise(resolve=>releaseFrames=resolve);}
    return [{frameId:0},{frameId:1}];
  }},
  sidePanel:{setOptions:async()=>{},onClosed:event}
};
const context=vm.createContext({chrome,importScripts(){},designInspectReview:{createStore:()=>({})},console,URL});
vm.runInContext(readFileSync(join(__dirname,'../background.js'),'utf8'),context);
(async()=>{
  const sender={tab:{id:12},frameId:0};
  const first=context.handle({type:'settings'},sender);
  await waiting;
  mode='inspect';
  await context.handle({type:'settings'},sender);
  releaseFrames();await first;
  assert.equal(frameMode,mode,'A delayed Use broadcast must not disable iframe inspection after switching back to Inspect');
  console.log('PASS: delayed mode synchronization cannot restore stale iframe settings');
})().catch(error=>{console.error(error);process.exitCode=1;});
