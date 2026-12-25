(() => {
  const scriptSource=document.currentScript?.src;
  const key = "__designInspectController";
  const {runtime,storage,connected,isSidePanel,panelTabId,bridge}=globalThis.designInspectPlatform();
  const isTop=window===window.top;
  if (globalThis[key]) {
    return;
  }

  const tokens=globalThis.designInspectTokens;
  const tokenNumber=name=>tokens.number(name);
  const tokenColor=name=>getComputedStyle(host).getPropertyValue(`--di-${name}`).trim();
  const host = document.createElement("design-inspect-overlay");
  host.dataset.theme = "light";
  host.style.cssText = `all:initial!important;position:fixed!important;inset:0!important;z-index:${tokenNumber('layer-overlay')}!important;pointer-events:none!important;`;
  const root = host.attachShadow({ mode: "closed" });
  globalThis.designInspectUI.mount(root,tokens);
  let view='side-panel',lastPanelState='',panelState=null;
  if(isSidePanel){
    host.dataset.sidePanel='true';
    const style=document.createElement('style');
    style.textContent=`:host([data-side-panel]) .panel {inset:0!important;width:100%!important;height:100%!important;min-width:0;max-width:none;min-height:0;max-height:none;border:0;border-radius:0;box-shadow:none} :host([data-side-panel]) header {cursor:default} :host([data-side-panel]) .resize-handle,:host([data-side-panel]) .close {display:none!important}`;
    root.append(style);
  }else{
    const style=document.createElement('style');
    style.textContent=`:host([data-view="side-panel"]) .panel,:host([data-view="side-panel"]) .resize-handle {display:none!important}`;
    root.append(style);
  }
  document.documentElement.append(host);
  const panel = root.querySelector(".panel");
  if (!isTop) {panel.remove();for(const handle of root.querySelectorAll('.resize-handle'))handle.remove();}
  const content = root.querySelector(".content");
  const selectionHeader=root.querySelector('.selection-header');
  const svg = root.querySelector("svg");
  const abort = new AbortController();
  const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, { ...options, signal: abort.signal });
  const frameObserver = new MutationObserver(records => {
    if(records.every(record=>record.target===host))return;
    if(records.some(record=>record.type==='childList'))syncPopoverLayer();
    scheduleDraw(true);
    if(pendingRestore.length && !restoreTimer)restoreTimer=setTimeout(restorePending,100);
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches("iframe, frame") || node.querySelector("iframe, frame"))))) bridge("frames-changed");
  });
  if (!isSidePanel) frameObserver.observe(document.documentElement, {childList:true, subtree:true,attributes:true,characterData:true});
  let eyedropper=false, probe=null, pixelPending=false, pixelTime=0, probeSerial=0, captureMasked=false;
  const colorCanvas=document.createElement("canvas"), colorContext=colorCanvas.getContext("2d",{willReadFrequently:true});colorCanvas.width=colorCanvas.height=1;
  const pipette=root.querySelector(".eyedropper-popover");if(!isTop)pipette.remove();
  let mode = "use", selected = [], hovered = null, spacingHover=null, spacingAnchor=null, pointerPosition=null, spacingTargets=[], holdSpacingBadges=false, pinnedHover=false, alt = false, frame, lastDetails = "";
  let showAllProperties=false;
  let unit = "auto", sources, sourceTime = 0, updateDiagramRadii=()=>{};
  let localFrameId = isSidePanel ? -1 : isTop ? 0 : null, activeFrameId = 0, remote = null, localSnapshot = null, sentSnapshot = "";
  const revealed=new Set(); let descriptionId=0;
  let treeOpen=false;const panelFonts=[];
  const nodeIds=new WeakMap();let nextNodeId=0,treeTargets=new Map();
  const newReviewInstance=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
  let reviewInstance=newReviewInstance(),reviewUrl=location.href,topReviewContext={url:location.href,width:innerWidth,height:innerHeight};
  const overrides=isSidePanel?null:globalThis.designInspectOverrides?.create(document);
  let reviewUI=null,reviewAfter=true,lastReviewContext='';
  let pendingRestore=[],restoreTimer,restoreGeneration=0;
  function restorePending(){
    restoreTimer=0;
    if(abort.signal.aborted||!pendingRestore.length||!overrides)return;
    ensureReviewContext();
    pendingRestore=overrides.restore(pendingRestore,{url:topReviewContext.url,...(!isTop?{frameUrl:location.href}:{})},()=>sourceReader(document).read);
    sources=null;lastDetails='';details();
  }
  async function restoreReview(){
    const url=location.href,generation=restoreGeneration,result=await bridge('review-restore');
    if(abort.signal.aborted||location.href!==url||generation!==restoreGeneration)return;
    pendingRestore=result?.records||[];restorePending();
  }
  function reviewContext(){return {instance:reviewInstance,url:topReviewContext.url,width:topReviewContext.width,height:topReviewContext.height,...(!isTop?{frameUrl:location.href,frameWidth:innerWidth,frameHeight:innerHeight}:{})};}
  function ensureReviewContext(){
    if(!overrides)return;
    if(reviewUrl!==location.href){pendingRestore=[];restoreGeneration++;overrides.clear();reviewUrl=location.href;reviewInstance=newReviewInstance();}
    const resized=isTop&&(topReviewContext.width!==innerWidth||topReviewContext.height!==innerHeight);
    if(isTop)topReviewContext={url:location.href,width:innerWidth,height:innerHeight};
    const next=JSON.stringify([reviewInstance,reviewUrl,...(!isTop?[topReviewContext.url]:[])]);
    if(next!==lastReviewContext){lastReviewContext=next;overrides.setContext(next);if(isTop&&connected)bridge('settings');}
    else if(resized&&connected)bridge('settings');
  }
  async function compareReview(after){
    reviewAfter=after;overrides?.compare(after);reviewUI?.view(after);lastDetails='';
    if(connected)await bridge('review-compare',{after});details();
  }
  async function applyReview(command){
    overrides?.reconcile();
    ensureReviewContext();
    if(command.instance!==reviewInstance||command.contextKey!==lastReviewContext||selected.length!==1||nodeIds.get(selected[0])!==command.elementId||!selected[0].isConnected)throw Error('Element or page changed. Select it again.');
    const el=selected[0],event={context:reviewContext(),elementId:command.elementId,identity:reviewIdentity(el)};
    let prepared;
    if(command.kind==='comment'){event.kind='comment';event.comment=command.comment;}
    else {
      if(!command.property.startsWith('@')&&!globalThis.designInspectOverrides.properties.includes(command.property))throw Error('Unsupported property: '+command.property);
      event.kind='parameter';event.property=command.property;
      if(command.kind==='reset')event.remove=true;
      else {
        prepared=overrides.prepare(el,command.property,command.value,(node,p)=>sourceReader(document).read(node,p));
        event.autoStyles=prepared.autoStyles;event.original=prepared.original;event.target={expression:prepared.expression,computed:null};event.remove=prepared.remove;
      }
    }
    // Persist before treating a preview as committed; failed writes keep the editor recoverable.
    if(prepared)event.target.computed=overrides.preview(el,command.property,prepared);
    const result=await bridge('review-change',{event});
    if(!result||result.error)return result||{error:'Review storage is unavailable.'};
    if(!el.isConnected||command.instance!==reviewInstance||command.contextKey!==lastReviewContext)return {error:'Saved, but the page changed before preview could apply.'};
    if(prepared){if(result.started)prepared=overrides.prepare(el,command.property,command.value,(node,p)=>sourceReader(document).read(node,p));overrides.commit(el,command.property,prepared);}
    else if(command.kind==='reset')overrides.reset(el,command.property);
    holdSpacingBadges=false;sources=null;lastDetails='';details();return {ok:true,review:result};
  }
  let reviewVariableNames=[],reviewVariableOwner=null,reviewVariableTime=0;
  function reviewVariables(el){
    const css=getComputedStyle(el);
    if(reviewVariableOwner===el&&performance.now()-reviewVariableTime<500)return reviewVariableNames.map(name=>({name,value:css.getPropertyValue(name).trim()}));
    const names=new Set(Array.from(css).filter(p=>p.startsWith('--')));
    const collect=style=>{for(const p of Array.from(style||[]))if(p.startsWith('--'))names.add(p);};
    for(let node=el;node;node=node.parentElement)collect(node.style);
    const visit=rules=>{for(const rule of rules){collect(rule.style);try{if(rule.cssRules)visit(rule.cssRules);if(rule.styleSheet)visit(rule.styleSheet.cssRules);}catch{}}};
    for(const sheet of document.styleSheets)try{visit(sheet.cssRules);}catch{}
    reviewVariableNames=[...names].sort();reviewVariableOwner=el;reviewVariableTime=performance.now();
    return reviewVariableNames.map(name=>({name,value:css.getPropertyValue(name).trim()}));
  }
  function reviewIdentity(el){
    const path=[];for(let node=el;node&&path.length<6;node=node.parentElement){let part=node.localName;if(node.id){part+='#'+CSS.escape(node.id);path.unshift(part);break;}if(node.parentElement)part+=`:nth-child(${[...node.parentElement.children].indexOf(node)+1})`;path.unshift(part);}
    return {tag:el.localName,selector:el.id?'#'+CSS.escape(el.id):undefined,domPath:path.join(' > '),text:(el.textContent||'').trim().slice(0,200),parent:el.parentElement?name(el.parentElement):undefined,attributes:[...el.attributes].filter(a=>['id','class','role','aria-label','name','data-testid','data-test'].includes(a.name)).map(a=>({name:a.name,value:a.value.slice(0,300)}))};
  }
  if(isTop&&connected&&globalThis.designInspectReviewPanel)reviewUI=globalThis.designInspectReviewPanel.install(root,panel,{
    colorPreview,icon:figmaIcon,assets:()=>bridge('review-assets'),request:(operation,payload)=>bridge('review-operation',{operation,payload}),compare:compareReview,refresh:()=>{lastDetails='';details();},
    edit:command=>bridge('review-target',{targetFrameId:activeFrameId,command})
  });
  const {format, sourceReader, tokenLabel, displayValue, groupTypography} = globalThis.designInspectCSS;
  const {hints:layoutHints,override:overrideIcon,arrangeLayout} = globalThis.designInspectIcons;
  const {splitValue,resolveRadii,insetRadii,radiusCSS,capRadii,sideExpression}=globalThis.designInspectBox;
  let theme='system';
  const themes={system:'System',light:'Light',dark:'Dark'};
  function setTheme(value,save=false){
    theme=Object.hasOwn(themes,value)?value:'system';host.dataset.theme=theme;
    syncSettings();
    if(save){storage?.local?.set({designInspectTheme:theme});if(isSidePanel)bridge('panel-settings',{settings:{theme}});}
  }
  setTheme('system');
  storage?.local?.get('designInspectTheme',result=>setTheme(result?.designInspectTheme||'system'));
  function figmaIcon(name){
    const template=document.createElement('template');template.innerHTML=globalThis.designInspectFigmaIcons[name];
    const icon=template.content.firstElementChild;icon.classList.add('figma-icon');icon.setAttribute('aria-hidden','true');
    for(const node of [icon,...icon.querySelectorAll('[stroke],[fill]')])for(const prop of ['stroke','fill']){const value=node.getAttribute(prop);if(value && value!=='none' && node.localName!=='rect')node.setAttribute(prop,'currentColor');}
    return icon;
  }
  function syncSettings(){
    for(const b of root.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
    for(const b of root.querySelectorAll('[data-unit]'))b.setAttribute('aria-pressed',String(b.dataset.unit===unit));
    for(const b of root.querySelectorAll('[data-theme-choice]'))b.setAttribute('aria-pressed',String(b.dataset.themeChoice===theme));
  }
  function positionSettings(){
    const menu=panel.querySelector('.settings-menu');
    if(menu.hidden)return;
    const bounds=panel.querySelector('.settings-button').getBoundingClientRect();
    const inset=tokenNumber('space-group');
    menu.style.right='auto';
    menu.style.left=Math.max(inset,Math.min(bounds.right-menu.offsetWidth,innerWidth-menu.offsetWidth-inset))+'px';
    menu.style.top=Math.max(inset,Math.min(bounds.bottom+tokenNumber('space-related'),innerHeight-menu.offsetHeight-inset))+'px';
  }
  function toggleSettings(open,focus=false){
    const menu=panel.querySelector('.settings-menu'),button=panel.querySelector('.settings-button');
    menu.hidden=!open;button.setAttribute('aria-expanded',String(open));
    if(open)positionSettings();
    if(focus)(open?menu.querySelector('button'):button).focus();
  }
  const settingsObserver=new ResizeObserver(positionSettings);
  settingsObserver.observe(panel.querySelector('.settings-menu'));
  listen(window,'resize',positionSettings);
  abort.signal.addEventListener('abort',()=>settingsObserver.disconnect(),{once:true});
  function syncInspectButton(){const b=root.querySelector('.inspect-toggle');if(!b)return;b.dataset.mode=mode==='inspect'?'use':'inspect';b.setAttribute('aria-pressed',String(mode==='inspect'));b.setAttribute('aria-label',mode==='inspect'?'Stop inspecting':'Start inspecting');b.title=b.getAttribute('aria-label');b.querySelector('.inspect-state').replaceChildren(figmaIcon(mode==='inspect'?'stop':'play'));}
  function context(el) {
    return {root:parseFloat(getComputedStyle(document.documentElement).fontSize), element:parseFloat(getComputedStyle(el).fontSize), parent:parseFloat(getComputedStyle(el.parentElement || el).fontSize)};
  }
  function length(px, el) { return format(`${round(px)}px`, unit, context(el)); }
  const groups = [
    ["Appearance", ["background-color"]],
    ["Layout", ["display", "position", "box-sizing", "flex-direction", "justify-content", "align-items"]],
    ["Typography", ["font-family", "font-size", "font-weight", "line-height", "letter-spacing", "color"]],
  ];
  function hasOwnText(el) {
    if(getComputedStyle(el).visibility!=='visible')return false;
    for(let ancestor=el;ancestor;ancestor=ancestor.parentElement)if(Number(getComputedStyle(ancestor).opacity)===0)return false;
    return [...el.childNodes].some(node=>{
      if(node.nodeType!==Node.TEXT_NODE || !node.textContent.trim())return false;
      const range=document.createRange();range.selectNodeContents(node);
      return [...range.getClientRects()].some(rect=>rect.width>0 && rect.height>0);
    });
  }
  const name = (el) => el.localName + (el.id ? `#${el.id}` : "") + [...el.classList].slice(0, 3).map(c => `.${c}`).join("");
  const round = n => Math.round(n * 100) / 100;
  function identity(el) {
    treeTargets=new Map();
    const entry=(node,relation)=> {
      if(!nodeIds.has(node))nodeIds.set(node,++nextNodeId);
      const id=nodeIds.get(node);treeTargets.set(id,node);
      return {id,label:name(node),relation};
    };
    return {tag:el.localName,attributes:[...el.attributes].map(({name,value})=>({name,value})),tree:[...(el.parentElement?[entry(el.parentElement,'parent')]:[]),entry(el,'current'),...[...el.children].filter(child=>child!==host).map(child=>entry(child,'child'))]};
  }
  function pick(nodeId) {
    if(activeFrameId!==localFrameId){bridge('pick',{nodeId,frameId:activeFrameId});return;}
    const node=treeTargets.get(nodeId);
    if(node?.isConnected){selected=[node];claim();}
  }
  function details() {
    scheduleDraw();
    if(isSidePanel){render(remote?.snapshot||{title:'Select an element on the page to inspect',rows:[]});return;}
    ensureReviewContext();
    if (isTop && activeFrameId !== 0 && remote) {
      render(mode === "use" ? {title:"Enable Inspect to check the website", rows:[]} : remote.snapshot, remote.url);
      return;
    }
    localSnapshot=readSnapshot();
    if(isTop)render(localSnapshot);
    else if(activeFrameId===localFrameId){
      const signature=JSON.stringify(localSnapshot);
      if(sentSnapshot!==signature){sentSnapshot=signature;bridge('snapshot',{snapshot:localSnapshot});}
    }
  }
  function readSnapshot(){
    let title, rows = [], allRows=[], sizes = [], incomplete = false, boxModel = null,element=null,edit=null;
    if (mode === "use") title = "Enable Inspect to check the website";
    else if (!selected.length) title = "Click an element to inspect its properties";
    else if (selected.length > 1) title = `${selected.length} elements selected. Click one to see its properties.`;
    else {
      const el = selected[0], rect = el.getBoundingClientRect(), css = getComputedStyle(el);
      if (!sources || performance.now() - sourceTime > 500) { sources = sourceReader(document); sourceTime = performance.now(); }
      const units = context(el);
      const fontSources=new Map();
      function propertySource(property){
        let source = sources.read(el, property);
        const borderPart=property.match(/^border-(?:(?:top|right|bottom|left)-)?(width|style|color)$/)?.[1];
        if(source&&borderPart){
          const component=globalThis.designInspectCSS.borderComponent(source.value,borderPart,(p,v)=>CSS.supports(p,v),expression=>{const match=expression.match(/^var\(\s*(--[\w-]+)/);return match?getComputedStyle(source.element).getPropertyValue(match[1]).trim():null;});
          source=component?{...source,value:component,declaration:property}:null;
        }

        if(['font-family','font-size','font-weight','line-height'].includes(property))source=overrides?.fontSource(el,property)||source;
        if(source && ['margin','padding'].includes(source.declaration) && property.startsWith(source.declaration+'-'))source={...source,value:sideExpression(source.value,property.split('-').at(-1))};
        return source;
      }
      function value(property) {
        const computed=css.getPropertyValue(property);
        const color=property==="color" || property.endsWith("-color") ? computed : undefined;
        const actual = displayValue(format(computed, unit, units, property),color!==undefined);
        let source = propertySource(property);
        if (source && /var\(/.test(source.value)) {
          let fontSource;
          if(source.declaration==="font") {
            if(!fontSources.has(source.style))fontSources.set(source.style,`font-${fontSources.size+1}`);
            fontSource=fontSources.get(source.style);
          }
          return {token:source.value, tokenChain:sources.resolve(source.element,source.value,true), actual, color, fontSource, longhandSource:source.declaration===property, note:source.declaration !== property ? `from ${source.declaration}` : ""};
        }
        return {actual:displayValue(actual!=="—" && unit === "auto" && source?.declaration === property ? source.value : actual,color!==undefined),color,longhandSource:source?.declaration===property};
      }
      title = name(el);
      element=identity(el);
      const sides = ["top", "right", "bottom", "left"];
      const horizontal = ["left", "right"], vertical = ["top", "bottom"];
      const thickness = side => parseFloat(css.getPropertyValue(`padding-${side}`)) + parseFloat(css.getPropertyValue(`border-${side}-width`));
      const contentSize = (dimension, axis) => {
        const used = parseFloat(css.getPropertyValue(dimension));
        const size = css.boxSizing === "border-box" ? used - axis.reduce((total, side) => total + thickness(side), 0) : used;
        return Number.isFinite(size) ? length(Math.max(0,size), el) : "auto";
      };
      const borderSize=(dimension,axis)=> {
        const used=parseFloat(css.getPropertyValue(dimension));
        return Number.isFinite(used) ? used+(css.boxSizing==='border-box'?0:axis.reduce((sum,side)=>sum+thickness(side),0)) : (dimension==='width'?el.offsetWidth:el.offsetHeight) || 0;
      };
      const cornerProperties={topLeft:'border-top-left-radius',topRight:'border-top-right-radius',bottomRight:'border-bottom-right-radius',bottomLeft:'border-bottom-left-radius'};
      const radii=resolveRadii(Object.fromEntries(Object.entries(cornerProperties).map(([corner,property])=>[corner,css.getPropertyValue(property)])),borderSize('width',horizontal),borderSize('height',vertical));
      for(const [corner,radius] of Object.entries(radii)) {
        radius.value=value(cornerProperties[corner]);
        const source=sources.read(el,cornerProperties[corner]);
        radius.label=source && !/var\(/.test(source.value) ? source.value : css.getPropertyValue(cornerProperties[corner]);
      }
      boxModel = {
        width:contentSize("width", horizontal), height:contentSize("height", vertical),
        radii,
        layers:[
          {label:"Margin", kind:"margin", sides:sides.map(side => [side,value(`margin-${side}`)])},
          {label:"Stroke", kind:"stroke", sides:sides.map(side => [side,value(`border-${side}-width`)]),
            colors:sides.filter(side => parseFloat(css.getPropertyValue(`border-${side}-width`)) > 0).map(side => [side,{...value(`border-${side}-color`), style:css.getPropertyValue(`border-${side}-style`)}])},
          {label:"Padding", kind:"padding", sides:sides.map(side => [side,value(`padding-${side}`)])},
        ],
      };
      const hasBox=css.display!=="contents" && el.getClientRects().length>0;
      const isFlex=["flex","inline-flex"].includes(css.display),isGrid=["grid","inline-grid"].includes(css.display);
      if(!hasBox)boxModel=null;
      sizes=hasBox?["width","height"].map(property=>({property,screen:length(rect[property],el)})):[];
      const appearance=[];
      const background=css.getPropertyValue('background-color');
      const transparent=color=>color==='transparent' || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(color) || /\/\s*0(?:%|\.0+)?\s*\)$/.test(color);
      if(background && !transparent(background))appearance.push(['background-color',value('background-color')]);
      const borders=[];
      for(const side of sides){
        const width=css.getPropertyValue(`border-${side}-width`),style=css.getPropertyValue(`border-${side}-style`);
        const edited=['border',`border-${side}`,...['width','style','color'].flatMap(part=>['border-'+part,`border-${side}-${part}`])].some(p=>overrides?.target(el,p));
        if(!edited&&(!(parseFloat(width)>0)||['none','hidden'].includes(style)))continue;
        const widthValue=value(`border-${side}-width`),styleValue=value(`border-${side}-style`),target=overrides?.target(el,`border-${side}-width`);
        if(target&&!/var\(/.test(target.expression))widthValue.actual=format(target.expression,unit,units,`border-${side}-width`);
        borders.push([side,{...value(`border-${side}-color`),borderParts:{width:widthValue,style:styleValue}}]);
      }
      if(borders.length===4&&borders.every(([,v])=>JSON.stringify(v)===JSON.stringify(borders[0][1])))appearance.push(['border',borders[0][1]]);
      else for(const [side,v]of borders)appearance.push([`border-${side}`,v]);
      allRows=groups.map(([label,props])=>{
        if(label==='Appearance')return [label,hasBox?appearance:[]];
        const entries=(label==='Layout'?['gap',...props]:props).map(property=>[property,value(property)]);
        return [label,label==='Typography'?groupTypography(entries):entries];
      });
      const hasTypography=hasOwnText(el) || sources.hasOwn(el,["font",...groups.find(([label])=>label==="Typography")[1]]);
      rows=allRows.filter(([label])=>label==="Typography"?hasTypography:label!=="Appearance" || hasBox).map(([label,entries])=>[
        label,label!=='Layout'?entries:entries.filter(([property])=>{
          if(property==='box-sizing')return hasBox;
          if(property==='flex-direction')return hasBox && isFlex;
          if(['gap','justify-content','align-items'].includes(property))return hasBox && (isFlex || isGrid);
          return true;
        })
      ]);
      incomplete = sources.incomplete;
      if(overrides){
        const properties={};
        const fontToken=allRows.find(([label])=>label==='Typography')?.[1].find(([property])=>property==='font')?.[1].token;
        for(const property of globalThis.designInspectOverrides.properties){
          if(!hasBox&&!['display','position'].includes(property)&&!overrides.target(el,property))continue;
          const source=(property==='font'?overrides.fontSource(el,null):null)||propertySource(property),target=overrides.target(el,property);
          properties[property]={computed:css.getPropertyValue(property),expression:target?.expression||(property==='font'?fontToken:undefined)||(source&&(source.declaration===property||(/var\(/.test(source.value)&&source.declaration!=='font'))?source.value:undefined),override:target?.expression,display:value(property)};
        }
        for(const attribute of element.attributes){const property='@'+attribute.name;properties[property]={computed:attribute.value,expression:attribute.value,override:overrides.target(el,property)?.expression};}
        edit={instance:reviewInstance,elementId:nodeIds.get(el),contextKey:lastReviewContext,context:reviewContext(),properties,variables:reviewVariables(el),liveCount:overrides.count(),lost:overrides.lost};
      }
    }
    return {title,rows,allRows,sizes,incomplete,boxModel,element,edit};
  }
  function uiIcon(markup) {
    const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
    icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("class","ui-icon");icon.setAttribute("aria-hidden","true");
    icon.innerHTML=markup;return icon;
  }
  function positionHint(hint,anchor) {
    const target=anchor.getBoundingClientRect(), width=hint.offsetWidth, height=hint.offsetHeight;
    hint.style.left=`${Math.max(8,Math.min(target.left+target.width/2-width/2,innerWidth-width-8))}px`;
    hint.style.top=`${Math.max(8,Math.min(target.top-height-6>=8 ? target.top-height-6 : target.bottom+6,innerHeight-height-8))}px`;
  }
  function colorPreview(color){const preview=document.createElement('span');preview.className='color-preview';preview.setAttribute('aria-hidden','true');preview.style.setProperty('--preview-color',color);return preview;}
  function appendValue(container,value,scope,previewContainer){
    if(value.color!==undefined && previewContainer){
      previewContainer.append(colorPreview(value.color));
    }
    if(!value.token){container.textContent=displayValue(value.actual,value.color!==undefined);return;}
    const key=`${scope}:${value.token}`,stack=document.createElement('span'),header=document.createElement('span'),token=document.createElement('button'),actions=document.createElement('span'),descriptions=document.createElement('span');
    stack.className='value-stack';header.className='value-header';actions.className='value-actions';descriptions.className='value-descriptions';descriptions.id=`value-${++descriptionId}`;
    token.type='button';token.className='token';token.textContent=tokenLabel(value.token);token.title=value.token;token.setAttribute('aria-label',`Edit ${tokenLabel(value.token)}`);
    let chain;
    if(value.tokenChain?.length>1){
      chain=document.createElement('span');chain.className='value-chain';chain.id=`chain-${++descriptionId}`;chain.textContent=value.tokenChain.map(tokenLabel).join(' →\u00a0');
    }
    const button=document.createElement('button');button.type='button';button.className='value-toggle';button.append(figmaIcon('valueEye'));
    button.setAttribute('aria-controls',[chain?.id,descriptions.id].filter(Boolean).join(' '));
    if(chain)button.dataset.chainToken=value.token;
    const update=()=>{
      const open=revealed.has(key);descriptions.hidden=!open;if(chain)chain.hidden=!open;
      button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-pressed',String(open));
      button.title=`${open?'Hide':'Show'} ${chain?'variable chain and computed value':'computed value'}`;button.setAttribute('aria-label',button.title);
    };
    button.addEventListener('click',()=>{if(revealed.has(key))revealed.delete(key);else revealed.add(key);update();});update();
    actions.append(button);header.append(token,actions);stack.append(header);
    if(chain)stack.append(chain);
    for(const description of value.descriptions || [{actual:value.actual}]){
      const actual=document.createElement('span');actual.className='actual';actual.textContent=(description.property?`${description.property.replace(/^font-/,'')}: `:'')+displayValue(description.actual,value.color!==undefined);descriptions.append(actual);
    }
    if(value.note){const note=document.createElement('span');note.className='source-note';note.textContent=value.note;descriptions.append(note);}
    stack.append(descriptions);container.append(stack);
  }
  function boxMeasurement(value){
    const group=document.createElement('span');group.className='box-measurement';
    const parts=splitValue(value.actual),number=document.createElement('span');number.className='box-number';number.textContent=parts.number;group.append(number);
    if(parts.unit){const unit=document.createElement('span');unit.className='box-unit';unit.textContent=parts.unit;group.append(unit);}
    if(value.token){
      const badge=document.createElement('button');badge.type='button';badge.className='box-var';badge.textContent='var';badge.setAttribute('aria-label',`Variable: ${value.token}`);
      const hint=root.querySelector('.box-tooltip');
      const show=()=>{
        hint.replaceChildren();const title=document.createElement('div');title.className='box-tooltip-title';title.textContent=value.token;hint.append(title);
        const steps=value.tokenChain || [];
        const transformations=steps.slice(1);
        for(const step of transformations){const description=document.createElement('div');description.className='box-tooltip-description';description.textContent='→ '+step;hint.append(description);}
        hint.hidden=false;badge.setAttribute('aria-describedby',hint.id);positionHint(hint,badge);
      };
      const hide=()=>{hint.hidden=true;badge.removeAttribute('aria-describedby');};
      badge.addEventListener('pointerenter',show);badge.addEventListener('pointerleave',hide);badge.addEventListener('focus',show);badge.addEventListener('blur',hide);
      group.append(badge);
    }
    return group;
  }
  function renderBox(model) {
    const figure=document.createElement('div');figure.className='box-model';figure.setAttribute('aria-label','Box model: margin, border, padding and content');
    let inner=document.createElement('div');inner.className='box-center';inner.textContent='content';inner.title=`Content: ${model.width} × ${model.height}`;
    const nested=[inner];
    for(const layer of [...model.layers].reverse()){
      const ring=document.createElement('div');ring.className=`box-layer box-${layer.kind}`;
      const label=document.createElement('span');label.className='box-title';label.textContent=layer.kind==='stroke'?'border':layer.label.toLowerCase();ring.append(label);
      for(const [side,value]of layer.sides){
        const slot=document.createElement('span');slot.className=`box-value box-${side}`;slot.setAttribute('aria-label',`${label.textContent} ${side}: ${value.actual}`);slot.append(boxMeasurement(value));ring.append(slot);
      }
      inner.classList.add('box-inner');ring.append(inner);inner=ring;nested.push(ring);
    }
    const outer=inner;

    function annotations(corners){
      const row=document.createElement('div');row.className='corner-row';
      for(const corner of corners){
        const radius=model.radii[corner];if(!radius.x&&!radius.y)continue;
        const marker=document.createElement('span');marker.className='radius-marker';marker.dataset.corner=corner;marker.dataset.side=corner.endsWith('Right')?'right':'left';
        marker.setAttribute('aria-label',`${corner} radius: ${radius.label}`);
        marker.append(figmaIcon('corner'+corner[0].toUpperCase()+corner.slice(1)),boxMeasurement({...radius.value,actual:radius.label}));row.append(marker);
      }
      if(row.children.length)figure.append(row);
    }
    annotations(['topLeft','topRight']);figure.append(outer);annotations(['bottomLeft','bottomRight']);content.append(figure);
    updateDiagramRadii=()=>{
      const visual=capRadii(model.radii);
      outer.style.borderRadius=radiusCSS(visual);
      const bounds=outer.getBoundingClientRect();
      for(const node of nested)if(node!==outer)node.style.borderRadius=radiusCSS(capRadii(insetRadii(visual,bounds,node.getBoundingClientRect())));
      outer.querySelector('.box-title').style.left=`${Math.max(10,visual.topLeft.x/2)}px`;
    };
    updateDiagramRadii();
  }
  let tableLayoutFrame;
  function scheduleTableLayout(){
    cancelAnimationFrame(tableLayoutFrame);tableLayoutFrame=requestAnimationFrame(layoutTableColumns);
  }
  function layoutTableColumns(){
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');if(!context)return;
    for(const section of panel.querySelectorAll('.shortcut-onboarding')){
      let labelWidth=0,keyWidth=0;
      for(const row of section.querySelectorAll('.table-row')){
        const label=row.querySelector('.table-parameter'),value=row.querySelector('.table-value');
        context.font=getComputedStyle(label).font;
        labelWidth=Math.max(labelWidth,Math.ceil(context.measureText(label.textContent).width)+2*tokenNumber('space-section'));
        keyWidth=Math.max(keyWidth,value.querySelector('.shortcut-keys').getBoundingClientRect().width+tokenNumber('space-group')+tokenNumber('space-section'));
      }
      section.style.setProperty('--shortcut-label-width',Math.max(0,Math.min(labelWidth,section.clientWidth-keyWidth))+'px');
    }
    for(const section of panel.querySelectorAll('.property-section,.attribute-list'))section.style.removeProperty('--table-parameter-width');
    const rows=[...panel.querySelectorAll('.table-row')].filter(row=>row.getBoundingClientRect().width>0);if(!rows.length)return;
    const width=Math.min(...rows.map(row=>row.getBoundingClientRect().width));
    let preferred=0,needed=0;
    for(const row of rows){
      const label=row.querySelector('.table-parameter'),value=row.querySelector('.table-value');
      context.font=getComputedStyle(label).font;preferred=Math.max(preferred,context.measureText(label.textContent).width+2*tokenNumber('space-section')+(label.querySelector('.layout-property-icon')?tokenNumber('size-icon')+tokenNumber('space-group'):0));
      const primary=value.querySelector('.value-header>.token,.dimension-values') || value;
      context.font=getComputedStyle(value).font;needed=Math.max(needed,context.measureText(primary.textContent).width+tokenNumber('space-section')+tokenNumber('space-group')+(value.querySelector('.value-actions')?.getBoundingClientRect().width || 0)+tokenNumber('space-related'));
    }
    const size=preferred+tokenNumber('size-table-marker')+needed>width?Math.min(preferred,width*tokenNumber('size-table-parameter-limit')/100):preferred;
    panel.style.setProperty('--table-parameter-width',`${Math.min(size,Math.max(0,width-tokenNumber('size-value-min-width')))}px`);
  }
  let parameterHintTimer;
  let parameterHintAnchor;
  function hideParameterHint(){
    clearTimeout(parameterHintTimer);
    parameterHintAnchor?.removeAttribute('aria-describedby');parameterHintAnchor=null;
    root.querySelector('#parameter-name-tooltip').hidden=true;
  }
  function bindParameterHint(label,parameter){
    const show=()=>{
      hideParameterHint();parameterHintAnchor=label;
      parameterHintTimer=setTimeout(()=>{
        if(abort.signal.aborted || !label.isConnected || parameterHintAnchor!==label)return;
        const hint=root.querySelector('#parameter-name-tooltip');
        const title=document.createElement('div');title.className='box-tooltip-title';title.textContent=parameter;
        hint.replaceChildren(title);hint.hidden=false;label.setAttribute('aria-describedby',hint.id);positionHint(hint,label);
      },tokenNumber('duration-parameter-hint-delay'));
    };
    label.addEventListener('pointerenter',show);label.addEventListener('pointerleave',hideParameterHint);
    label.addEventListener('focus',show);label.addEventListener('blur',hideParameterHint);
    label.addEventListener('keydown',event=>{if(event.key==='Escape')hideParameterHint();});
  }
  const createPropertyRow=(parameter,options)=>globalThis.designInspectUI.createPropertyRow(parameter,options,bindParameterHint);
  function renderSizes(sizes,container) {
    const table=document.createElement('dl');table.className='size-table';table.setAttribute('aria-label','Element size');
    const {row,value}=createPropertyRow('size'),values=document.createElement('span');values.className='dimension-values';
    for(const {property,screen}of sizes){
      const dimension=document.createElement('span');dimension.className='dimension-value';dimension.setAttribute('aria-label',`${property}: ${screen}`);
      const icon=figmaIcon(property==='width'?'sizeWidth':'sizeHeight');icon.classList.add('dimension-icon');
      const text=document.createElement('span');text.className='screen-size';text.textContent=screen;dimension.append(icon,text);values.append(dimension);
    }
    value.append(values);table.append(row);container.append(table);
  }
  let shortcutMac=/mac/i.test(navigator.userAgentData?.platform||navigator.platform);
  const shortcutOnboarding=()=>globalThis.designInspectUI.shortcutOnboarding(shortcutMac);
  if(connected&&isTop)bridge('platform-info').then(platform=>{
    if(!platform?.os||abort.signal.aborted)return;
    shortcutMac=platform.os==='mac';
    for(const onboarding of root.querySelectorAll('.shortcut-onboarding'))onboarding.replaceWith(shortcutOnboarding());
  });
  function renderIdentity(title,element) {
    if(!element){
      const empty=document.createElement('p');empty.className='content-message';
      if(mode==='use'){
        const prefix=document.createElement('span');prefix.dataset.i18nKey='To check the website, enable';prefix.textContent=prefix.dataset.i18nKey;
        const label=document.createElement('span');label.className='inspect-message-label';label.append(document.createTextNode('inspect'),figmaIcon('play'));
        empty.append(prefix,document.createTextNode(' '),label);
      }else empty.textContent=title;
      content.append(empty,shortcutOnboarding());
      if(mode==='use')content.append(globalThis.designInspectUI.notesOnboarding());
      return;
    }
    const row=document.createElement('div'),label=document.createElement('p'),tree=document.createElement('button'),list=document.createElement('div');
    row.className='identity-row';label.className='name';label.textContent=title;label.title=title;
    tree.className='element-tree-toggle icon-button';tree.title='Element hierarchy';tree.setAttribute('aria-label','Element hierarchy');tree.append(figmaIcon('tree'));
    list.className='element-tree';list.id='element-hierarchy';list.setAttribute('role','group');list.setAttribute('aria-label','Element hierarchy');tree.setAttribute('aria-controls',list.id);
    const identity=document.createElement('div');identity.className='identity-label';identity.append(label);
    const owner=activeFrameId;
    function fillTree() {
      for(const entry of element.tree) {
        const button=document.createElement('button'),relation=document.createElement('span'),name=document.createElement('span');button.className='tree-item';button.dataset.relation=entry.relation;button.setAttribute('aria-current',String(entry.relation==='current'));button.title=entry.label;relation.className='tree-relation';relation.textContent={parent:'Parent',current:'Current',child:'Child'}[entry.relation];name.className='tree-name';name.textContent=entry.label;button.append(relation,name);
        button.addEventListener('click',()=>{if(owner===activeFrameId)pick(entry.id);});list.append(button);
      }
    }
    function update() {
      list.hidden=!treeOpen;tree.setAttribute('aria-expanded',String(treeOpen));
      if(treeOpen && !list.children.length)fillTree();scheduleTableLayout();
    }
tree.addEventListener('click',()=>{treeOpen=!treeOpen;update();});update();
    row.append(tree,identity);selectionHeader.append(row,list);
  }
  function publishPanel(snapshot){
    if(!connected||!isTop||isSidePanel)return;
    panelState={snapshot,mode,unit,theme,view,activeFrameId,eyedropper,reviewAfter,frameOrigins};
    const signature=JSON.stringify(panelState);
    if(signature!==lastPanelState){lastPanelState=signature;bridge('panel-state',{state:panelState});}
  }
  function render({title, rows = [], allRows = rows, sizes = [], incomplete = false, boxModel = null,element=null,edit=null}) {
    publishPanel({title,rows,allRows,sizes,incomplete,boxModel,element,edit});
    reviewUI?.selected(edit);
    if(reviewUI?.focused())return;
    const signature = JSON.stringify([title, rows, allRows, showAllProperties, sizes, incomplete, boxModel,element,edit]);
    if (signature === lastDetails) return;
    lastDetails = signature;
    hideParameterHint();
    updateDiagramRadii=()=>{};
    root.querySelector(".size-tooltip").hidden=true;root.querySelector(".box-tooltip").hidden=true;
    selectionHeader.replaceChildren();
    content.replaceChildren();
    renderIdentity(title,element);
    const allPropertiesButton=panel.querySelector('.all-properties');
    allPropertiesButton.hidden=!element;
    allPropertiesButton.textContent=showAllProperties?'Show applicable properties':'Show all properties';
    allPropertiesButton.setAttribute('aria-pressed',String(showAllProperties));
    if (boxModel) renderBox(boxModel);
    if(edit&&reviewUI){
      for(const layer of boxModel?.layers||[])for(const [side]of layer.sides){const slot=content.querySelector(`.box-${layer.kind} > .box-${side}`);if(slot)reviewUI.controls(slot,`${layer.kind==='stroke'?'border':layer.kind}-${side}${layer.kind==='stroke'?'-width':''}`,edit);}
      for(const marker of content.querySelectorAll('.radius-marker')){
        const corner=marker.dataset.corner.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase());reviewUI.controls(marker,`border-${corner}-radius`,edit);
      }
    }
    const groupsToRender=(showAllProperties?allRows:rows);
    const basic=document.createElement('section');basic.className='property-section basic-properties';basic.setAttribute('aria-label','Basic properties');
    if(sizes.length){renderSizes(sizes,basic);if(edit&&reviewUI)for(const p of ['width','height'])reviewUI.controls(basic.querySelector(`[aria-label^="${p}:"]`),p,edit);}
    if(sizes.length || groupsToRender.some(([group,entries])=>group==='Appearance' && entries.length))content.append(basic);
    for (const [group, entries] of groupsToRender) {
      if(!entries.length)continue;
      const section=group==='Appearance'?basic:document.createElement('section');
      if(group!=='Appearance'){
        section.className='property-section';section.setAttribute('aria-label',group);
        const heading=document.createElement('h3');heading.textContent=group;
        if(group==='Layout' || group==='Typography'){
          heading.setAttribute('aria-label',group);
        }
        section.append(heading);content.append(section);
      }
      const dl = document.createElement("dl");dl.className='property-group';dl.dataset.group=group;
      const orderedEntries=group==='Layout'?arrangeLayout(entries,{hasBox:!!boxModel || sizes.length>0}):entries;
      for (const [property, value] of orderedEntries) {
        const {row,label:dt,value:dd,marker:preview}=createPropertyRow(property);
        if(group==="Layout") {
          if(layoutHints[property])dt.setAttribute('aria-description',layoutHints[property]);dt.classList.add("layout-name");dt.tabIndex=0;
          if(property==='gap')dt.dataset.spacing='gap';
          if(value.dependsOn){
            row.dataset.dependsOn=value.dependsOn;dt.setAttribute('aria-description',`Depends on ${value.dependsOn}`);
            const text=document.createElement('span');text.className='parameter-text';text.textContent=property;
            const icon=figmaIcon('layoutProperty');icon.classList.add('layout-property-icon');dt.replaceChildren(icon,text);
          }
        }
        if(value.overrideOf) {
          const marker=document.createElement("span");marker.className="override-marker";marker.setAttribute("role","img");
          marker.setAttribute("aria-label",`Overridden ${property}`);marker.append(uiIcon(overrideIcon()));dt.append(marker);
        }
        if(value.borderParts){
          dd.classList.add('border-values');
          for(const [part,partValue]of [['width',value.borderParts.width],['style',value.borderParts.style],['color',value]]){
            const line=document.createElement('div');line.className='border-component';line.dataset.borderPart=part;
            const text=document.createElement('span');appendValue(text,partValue,`${group}/${property}/${part}`,part==='color'?line:null);line.append(text);dd.append(line);
            if(edit)reviewUI?.controls(line,`${property}-${part}`,edit);
          }
        }else{appendValue(dd,value,`${group}/${property}`,preview);if(edit)reviewUI?.controls(dd,property,edit);}
        dl.append(row);
      }
      section.append(dl);
    }
    if(edit&&reviewUI){
      const active=document.createElement('section');active.className='property-section review-override-properties';active.setAttribute('aria-label','Edited properties');
      const table=document.createElement('dl');table.className='property-group';
      for(const [property,parameter]of Object.entries(edit.properties)){
        if(property.startsWith('@')||parameter.override===undefined||content.querySelector(`.property-section [data-edit-property="${property}"]`))continue;
        const {row,value,marker}=createPropertyRow(property);appendValue(value,parameter.display||{actual:parameter.override},`Edited/${property}`,marker);reviewUI.controls(value,property,edit);table.append(row);
      }
      if(table.children.length){active.append(table);const box=content.querySelector('.box-model');if(box)box.after(active);else content.prepend(active);}
      if(edit.lost){const notice=document.createElement('p');notice.className='review-status';notice.textContent='Some visual overrides were reset because the element changed. Saved corrections remain in the document.';content.append(notice);}
    }
    if(element?.attributes?.length){
      const section=document.createElement('section');section.className='property-section element-attributes';section.setAttribute('aria-label','Element attributes');
      const heading=document.createElement('h3');heading.textContent='Element attributes';section.append(heading);
      const list=document.createElement('dl');list.className='attribute-list';list.setAttribute('role','table');
      for(const attribute of element.attributes){const {row,value}=createPropertyRow(attribute.name,{attribute:true});value.textContent=attribute.value;list.append(row);if(edit)reviewUI?.controls(value,'@'+attribute.name,edit);}
      section.append(list);content.append(section);
    }

    if(edit&&reviewUI)reviewUI.comment(content,edit);

    updateDiagramRadii();scheduleTableLayout();
  }
  const paintMeasurements=globalThis.designInspectOverlay({svg,host,tokenColor,tokenNumber,connected,length,
    formatSpacing:(raw,el)=>displayValue(format(raw,unit,context(el)))
  });
  let snapshotDirty=true,inDraw=false;
  function scheduleDraw(snapshot=false){
    if(isSidePanel||abort.signal.aborted)return;
    snapshotDirty ||= snapshot;
    if(!frame && !inDraw)frame=requestAnimationFrame(()=>{frame=0;draw();});
  }
  function draw() {
    if(isSidePanel)return;
    inDraw=true;
    try{
      overrides?.reconcile();
      if(!(holdSpacingBadges&&mode==="inspect"&&!eyedropper&&selected.length===1&&selected[0].isConnected))paintOverlay();
      if(snapshotDirty){snapshotDirty=false;details();}
      if(isTop && eyedropper && probe && !pixelPending && performance.now()-pixelTime>80)samplePixel();
    }finally{inDraw=false;}
    if(eyedropper&&probe || mode==='inspect'&&(selected.length||hovered)&&document.getAnimations().some(animation=>animation.playState==='running'))scheduleDraw(true);
  }
  function paintOverlay(){
    if(selected.some(el=>!el.isConnected))selected=selected.filter(el=>el.isConnected);
    spacingTargets=paintMeasurements({selected,hovered,mode,eyedropper,spacingHover,alt,obstacle:isTop&&view==='popover'?panel:null});
  }
  function setEyedropper(value,notify=true) {
    eyedropper=mode==='inspect' && !!value;probe=null;probeSerial++;pipette.hidden=true;alt=false;hovered=null;spacingHover=null;
    const button=root.querySelector('[data-eyedropper]');
    if(button){button.disabled=mode!=='inspect';button.setAttribute('aria-pressed',String(eyedropper));}
    if(notify && isTop)bridge(isSidePanel?'panel-settings':'settings',isSidePanel?{settings:{eyedropper}}:{});
  }
  function colorBytes(value) {
    if(!CSS.supports('color',value))return null;
    colorContext.clearRect(0,0,1,1);colorContext.fillStyle=value;colorContext.fillRect(0,0,1,1);
    return [...colorContext.getImageData(0,0,1,1).data];
  }
  function colorCandidates(el) {
    if(el===document.documentElement && document.body){const css=getComputedStyle(el);if(css.backgroundImage==='none' && colorBytes(css.backgroundColor)?.[3]===0)el=document.body;}
    if(!sources || performance.now()-sourceTime>500){sources=sourceReader(document);sourceTime=performance.now();}
    const candidates=[];
    for(let node=el;node;node=node.parentElement){const css=getComputedStyle(node);if(parseFloat(css.opacity)<1 || css.filter!=='none' || css.backdropFilter!=='none' || css.mixBlendMode!=='normal')return [];}
    for(let node=el;node && node!==host;node=node.parentElement) {
      const css=getComputedStyle(node);
      for(const property of node===el?['color','border-top-color','border-right-color','border-bottom-color','border-left-color','background-color']:['background-color']) {
        if(property==='background-color' && css.backgroundImage!=='none')continue;
        const actual=css.getPropertyValue(property),rgba=colorBytes(actual);
        if(!rgba || rgba[3]!==255)continue;
        const source=sources.read(node,property);
        if(source && /var\(/.test(source.value))candidates.push({rgba,token:tokenLabel(source.value),actual});
      }
      if(css.backgroundImage!=='none' || colorBytes(css.backgroundColor)?.[3]===255)break;
    }
    return candidates;
  }
  function showProbe(next) {
    if(!eyedropper || mode!=='inspect')return;
    probe=next;probeSerial++;pipette.hidden=true;
  }
  async function samplePixel() {
    const current=probe,serial=probeSerial;pixelPending=true;pixelTime=performance.now();
    try {
      const result=connected?await runtime.sendMessage({channel:'design-inspect',type:'pixel',x:current.x,y:current.y,width:innerWidth,height:innerHeight}):{error:'Pixel sampling requires the Chrome extension'};
      if(serial!==probeSerial || !eyedropper || !host.isConnected || result?.retry)return;
      const rgba=result?.rgba;
      const hex=rgba?'#'+rgba.slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase():null;
      const matches=rgba?(current.candidates || []).map(item=>({...item,error:Math.max(...item.rgba.map((v,i)=>Math.abs(v-rgba[i])))})).filter(item=>item.error<=3).sort((a,b)=>a.error-b.error):[];
      const candidate=matches[0] && !matches.some(item=>item.error===matches[0].error && item.token!==matches[0].token)?matches[0]:null;
      root.querySelector('.eyedropper-name').toggleAttribute('data-i18n',!candidate?.token&&!hex);root.querySelector('.eyedropper-name').textContent=candidate?.token || hex || 'Color unavailable';
      const description=root.querySelector('.eyedropper-value');description.toggleAttribute('data-i18n',!candidate?.actual&&!rgba);description.textContent=candidate?.actual || (rgba?'':result?.error || 'Could not sample this page');description.hidden=!description.textContent;
      const swatch=root.querySelector('.eyedropper-swatch');swatch.style.backgroundColor=hex || 'transparent';
      pipette.hidden=captureMasked;
      const r=pipette.getBoundingClientRect();
      pipette.style.left=Math.max(8,Math.min(current.x+18,innerWidth-r.width-8))+'px';
      pipette.style.top=Math.max(8,current.y+22+r.height>innerHeight?current.y-r.height-12:current.y+22)+'px';
    } catch(error) {
      if(serial===probeSerial){root.querySelector('.eyedropper-name').setAttribute('data-i18n','');root.querySelector('.eyedropper-value').setAttribute('data-i18n','');root.querySelector('.eyedropper-name').textContent='Color unavailable';root.querySelector('.eyedropper-value').textContent=error.message;root.querySelector('.eyedropper-value').hidden=false;root.querySelector('.eyedropper-swatch').style.backgroundColor='transparent';pipette.hidden=captureMasked;pipette.style.left=Math.min(current.x+18,innerWidth-280)+'px';pipette.style.top=Math.min(current.y+22,innerHeight-80)+'px';}
    } finally {pixelPending=false;}
  }
  // Only coordinates and CSS metadata cross window boundaries; screenshot pixels stay in the extension.
  function forwardProbe(data) {
    if(isTop)showProbe(data);else parent.postMessage({designInspectProbe:true,...data},'*');
  }
  listen(window,'message',event=>{
    if(!eyedropper || !event.data?.designInspectProbe)return;
    const child=[...document.querySelectorAll('iframe,frame')].find(frame=>frame.contentWindow===event.source);
    const data=event.data;
    if(!child || ![data.x,data.y,data.width,data.height].every(Number.isFinite) || data.width<=0 || data.height<=0)return;
    const r=child.getBoundingClientRect(),sx=r.width/child.offsetWidth,sy=r.height/child.offsetHeight;
    const x=r.left+(child.clientLeft+data.x*child.clientWidth/data.width)*sx,y=r.top+(child.clientTop+data.y*child.clientHeight/data.height)*sy;
    if(x<r.left || y<r.top || x>r.right || y>r.bottom)return;
    const candidates=Array.isArray(data.candidates)?data.candidates.slice(0,30).filter(c=>Array.isArray(c.rgba)&&c.rgba.length===4&&c.rgba.every(Number.isFinite)&&typeof c.token==='string'&&typeof c.actual==='string').map(c=>({...c,token:c.token.slice(0,300),actual:c.actual.slice(0,300)})):[];
    forwardProbe({x,y,width:innerWidth,height:innerHeight,candidates});
  });
  const ownEvent = event => event.composedPath().includes(host);
  let hostInModal=false;
  function syncPopoverLayer(enteringInspect=false){
    // Native light-dismiss and modal inertness use browser ancestry, not event bubbling.
    if(isSidePanel||!host.showPopover)return;
    const modal=[...document.querySelectorAll('dialog:modal')].at(-1);
    if(modal&&host.parentElement!==modal){modal.append(host);hostInModal=true;}
    else if(!modal&&hostInModal){document.documentElement.append(host);hostInModal=false;}
    const parent=[...document.querySelectorAll(':popover-open')].filter(node=>node!==host&&(!modal||modal.contains(node))).at(-1);
    if(modal||((mode==='inspect'||enteringInspect)&&parent)){
      if(!host.matches(':popover-open')){
        host.popover=parent?'auto':'manual';
        host.showPopover(parent?{source:parent}:{});
      }
    }else if(host.hasAttribute('popover')){
      if(host.matches(':popover-open'))host.hidePopover();
      host.removeAttribute('popover');
    }
  }
  listen(document,'toggle',event=>{if(event.target!==host)syncPopoverLayer();},{capture:true});
  listen(document,'close',()=>syncPopoverLayer(),{capture:true});
  function isolateControlEvent(event){
    if(!event.isTrusted)return;
    const captured=Number.isInteger(event.pointerId)?[...root.querySelectorAll('header,.resize-handle')].find(node=>node.hasPointerCapture(event.pointerId)):null;
    const target=captured||(event.type==='click'&&event.detail===0?root.activeElement:null)||root.elementFromPoint(event.clientX,event.clientY)||panel;
    const EventClass=event instanceof WheelEvent?WheelEvent:event instanceof PointerEvent?PointerEvent:MouseEvent;
    const forwarded=new EventClass(event.type,{
      bubbles:true,cancelable:true,composed:false,view:window,detail:event.detail,
      clientX:event.clientX,clientY:event.clientY,screenX:event.screenX,screenY:event.screenY,
      button:event.button,buttons:event.buttons,ctrlKey:event.ctrlKey,shiftKey:event.shiftKey,
      altKey:event.altKey,metaKey:event.metaKey,pointerId:event.pointerId,pointerType:event.pointerType,
      isPrimary:event.isPrimary,pressure:event.pressure,width:event.width,height:event.height,
      deltaX:event.deltaX,deltaY:event.deltaY,deltaZ:event.deltaZ,deltaMode:event.deltaMode
    });
    // Keep native focusing/selection on mousedown, but contain UI handlers in the shadow root.
    event.stopImmediatePropagation();
    const accepted=target.dispatchEvent(forwarded);
    if(!accepted||(['click','dblclick'].includes(event.type)&&!target.closest('select,option')))event.preventDefault();
  }
  let focusedInspectorControl=null;
  let hoverPoint=null,localHoverPoint=null,uiHoverHeld=false,hoverTransfer=false,hoverInInspector=false,pointerInInspector=false,hoverReplaying=false,hoverStartedAt=0,lastHoverEventTime=0;
  const deferredHoverEvents=[];
  function releaseUIHover(nextTarget=null,notify=true,time=Infinity){
    if(time<hoverStartedAt)return;
    if(notify&&(uiHoverHeld||hoverTransfer))bridge('release-ui-hover',{point:pointerPosition});
    uiHoverHeld=false;hoverTransfer=false;hoverInInspector=false;
    hoverReplaying=true;
    const retained=[];
    try{
      for(const item of deferredHoverEvents.splice(0)){
        if(!item.target.isConnected)continue;
        if(item.time>time||item.target.contains?.(nextTarget)){retained.push(item);continue;}
        const EventClass=item.type.startsWith('pointer')?PointerEvent:MouseEvent;
        item.target.dispatchEvent(new EventClass(item.type,{bubbles:item.bubbles,relatedTarget:nextTarget}));
      }
    }finally{deferredHoverEvents.push(...retained);hoverReplaying=false;}
  }
  function enterUIHover(event){
    const entered=!pointerInInspector;pointerInInspector=true;
    if(entered||!hoverInInspector){hoverInInspector=true;bridge('enter-ui-hover',{time:performance.timeOrigin+event.timeStamp});}
  }
  const deferredFocusEvents=[];
  function releaseFocusEvents(){
    for(const {target,type,bubbles,relatedTarget}of deferredFocusEvents.splice(0)){
      if(target===window||target.isConnected)target.dispatchEvent(new FocusEvent(type,{bubbles,relatedTarget}));
    }
  }
  for(const type of ['blur','focusout','focus','focusin'])listen(window,type,event=>{
    if(type==='focus'||type==='focusin')syncPopoverLayer();
    if(isSidePanel||mode!=='inspect')return;
    if(ownEvent(event)){
      event.stopImmediatePropagation();
      const target=(type==='blur'||type==='focusout')?focusedInspectorControl:root.activeElement;
      if(type==='focus'||type==='focusin')focusedInspectorControl=target;
      target?.dispatchEvent(new FocusEvent(type,{bubbles:event.bubbles,composed:false,relatedTarget:event.relatedTarget}));
      return;
    }
    if((type==='blur'||type==='focusout')&&(event.relatedTarget===host||!event.relatedTarget)){
      if(type==='blur'&&event.target===window)clearWindowFocusState();
      if(!deferredFocusEvents.some(item=>item.target===event.target&&item.type===type))deferredFocusEvents.push({target:event.target,type,bubbles:event.bubbles,relatedTarget:event.relatedTarget});
      event.stopImmediatePropagation();
    }
  },{capture:true});
  function isolateTypingEvent(event,editableOnly=true){
    if(isSidePanel||mode!=='inspect'||!ownEvent(event)||!root.activeElement||(editableOnly&&!root.activeElement.matches('input,textarea,select')))return false;
    event.stopImmediatePropagation();
    const accepted=root.activeElement.dispatchEvent(new KeyboardEvent(event.type,{
      key:event.key,code:event.code,location:event.location,repeat:event.repeat,
      ctrlKey:event.ctrlKey,shiftKey:event.shiftKey,altKey:event.altKey,metaKey:event.metaKey,
      bubbles:true,cancelable:true,composed:false
    }));
    if(!accepted||event.key==='Escape')event.preventDefault();
    return true;
  }
  for(const type of ['beforeinput','input','change'])listen(window,type,event=>{
    if(isSidePanel||mode!=='inspect'||!ownEvent(event))return;
    const target=root.activeElement||focusedInspectorControl;
    if(!target)return;
    event.stopImmediatePropagation();
    const accepted=target.dispatchEvent(new InputEvent(type,{bubbles:event.bubbles,cancelable:event.cancelable,composed:false,data:event.data,inputType:event.inputType,isComposing:event.isComposing}));
    if(!accepted)event.preventDefault();
  },{capture:true});
  listen(window,'wheel',event=>{
    if(!isSidePanel&&mode==='inspect'&&ownEvent(event))isolateControlEvent(event);
  },{capture:true,passive:false});
  function target(event) {
    // shortcut: inspect the outer element of Shadow DOM; add internal traversal when needed.
    return event.target instanceof Element && event.target !== host ? event.target : null;
  }
  function block(event) { event.preventDefault(); event.stopImmediatePropagation(); }
  let spacingEditPoint=null,spacingEditRequest=null;
  function openSpacingAt(meta,property,point){
    if(!isSidePanel&&view==='side-panel'){const editor=root.querySelector('.review-editor');if(editor)root.append(editor);}
    const bounds={left:point.x,right:point.x,top:point.y,bottom:point.y,width:0,height:0};
    reviewUI?.open(meta,property,{isConnected:true,getBoundingClientRect:()=>bounds}).catch(error=>console.debug('Design Inspect:',error.message));
  }
  function openRemoteSpacing(){
    if(!spacingEditPoint||spacingEditPoint.id!==spacingEditRequest?.anchorId)return;
    const request=spacingEditRequest,point=spacingEditPoint;spacingEditPoint=null;spacingEditRequest=null;
    const meta=remote?.snapshot?.edit;if(request.frameId===activeFrameId&&meta?.properties[request.property])openSpacingAt(meta,request.property,point);
  }
  function forwardSpacingPoint(data){
    if(isTop){if(data.hold)bridge('preserve-ui-hover',{point:{x:data.x,y:data.y},inspector:data.inspector||pointerInInspector,time:data.time});else if(data.hover)hoverPoint={x:data.x,y:data.y};else{spacingEditPoint=data;openRemoteSpacing();}}
    else parent.postMessage({designInspectSpacingPoint:true,...data},'*');
  }
  listen(window,'message',event=>{
    const data=event.data;if(!data?.designInspectSpacingPoint||typeof data.id!=='string'||data.id.length>100)return;
    const child=[...document.querySelectorAll('iframe,frame')].find(frame=>frame.contentWindow===event.source);
    if(!child||![data.x,data.y,data.width,data.height].every(Number.isFinite)||data.width<=0||data.height<=0)return;
    const r=child.getBoundingClientRect(),sx=r.width/child.offsetWidth,sy=r.height/child.offsetHeight;
    const x=r.left+(child.clientLeft+data.x*child.clientWidth/data.width)*sx,y=r.top+(child.clientTop+data.y*child.clientHeight/data.height)*sy;
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
    forwardSpacingPoint({id:data.id,x,y,width:innerWidth,height:innerHeight,hover:data.hover===true,hold:data.hold===true,inspector:data.inspector===true,time:data.time});
  });
  function editSpacingBadge(badge,point){
    const property=badge.dataset.spacingEdit;if(!property)return;
    if(!point){const r=badge.getBoundingClientRect();point={x:r.left+r.width/2,y:r.top+r.height/2};}
    if(!isTop){const anchorId=newReviewInstance();forwardSpacingPoint({...point,id:anchorId,width:innerWidth,height:innerHeight});bridge('review-open-spacing',{property,anchorId});return;}
    const meta=localSnapshot?.edit;if(meta?.properties[property])openSpacingAt(meta,property,point);
  }

  function setMode(nextMode, notify = true) {
    if(nextMode!==mode)localHoverPoint=null;
    if(nextMode==='use' && pinnedHover){pinnedHover=false;bridge('release-hover');}
    holdSpacingBadges=false;mode = nextMode; alt = false; hovered = null;spacingHover=null;
    if(mode==='use'){releaseFocusEvents();releaseUIHover();}
    syncPopoverLayer();
    setEyedropper(eyedropper,false);
    const eyedropperButton=root.querySelector('.eyedropper-button');if(eyedropperButton)eyedropperButton.hidden=mode==='use';
    syncInspectButton();syncSettings();
    details();
    if (notify && isTop) bridge(isSidePanel?"panel-settings":"settings",isSidePanel?{settings:{mode}}:{});
  }
  function setUnit(nextUnit,notify=true) {
    unit=nextUnit;syncSettings();
    details();if(notify && isTop)bridge(isSidePanel?'panel-settings':'settings',isSidePanel?{settings:{unit}}:{});
  }
  async function claim() {
    if(!reviewAfter)await compareReview(true);
    alt=false;spacingHover=null;spacingAnchor=pointerPosition;
    revealed.clear();lastDetails="";
    activeFrameId = localFrameId; remote = null;
    paintOverlay();
    details();
    bridge("select", {snapshot:localSnapshot});
  }
  const {shortcuts}=globalThis.designInspectUI;
  async function shortcut(key, shift) {
    if(!reviewAfter&&key==='Enter')await compareReview(true);
    if (activeFrameId !== localFrameId) {bridge("shortcut", {key, shift}); return;}
    if (key === shortcuts.children.key) {
      if (shift) selected = [...new Set(selected.map(el => el.parentElement).filter(el => el && el !== host))];
      else {
        const children = selected.flatMap(el => [...el.children]).filter(el => el !== host && el.getClientRects().length);
        if (children.length) selected = [...new Set(children)];
      }
    } else if (key === shortcuts.clear.key) selected = [];
    details();
  }
  for(const type of ['pointermove','pointerleave','pointerdown','pointerup','click','keydown','keyup','blur','animationstart','transitionrun','scroll','resize','load'])
    listen(window,type,()=>scheduleDraw(type!=='pointermove'),{capture:true,passive:true});
  listen(window, "pointermove", event => {
    const time=performance.timeOrigin+event.timeStamp;
    if(time<=lastHoverEventTime)return;
    lastHoverEventTime=time;
    pointerPosition={x:event.clientX,y:event.clientY};holdSpacingBadges=false;
    if(isSidePanel){enterUIHover(event);return;}
    if(event.clientX<0||event.clientY<0||event.clientX>=innerWidth||event.clientY>=innerHeight)return;
    if (ownEvent(event)) {
      if(mode==='inspect')enterUIHover(event);
      if(mode==='inspect')isolateControlEvent(event);
      if(root.elementFromPoint(event.clientX,event.clientY)?.closest('[data-spacing-edit]')){holdSpacingBadges=true;return;}
      const moved=!spacingAnchor || Math.hypot(event.clientX-spacingAnchor.x,event.clientY-spacingAnchor.y)>=2;
      if(moved)spacingAnchor=null;
      spacingHover=null;hovered = null;probe=null;probeSerial++;pipette.hidden=true; return;
    }
    pointerInInspector=false;
    if(mode==='inspect')bridge('move-ui-hover',{point:pointerPosition,time});
    localHoverPoint={x:event.clientX,y:event.clientY};
    if(event.clientX>=0&&event.clientY>=0&&event.clientX<innerWidth&&event.clientY<innerHeight)forwardSpacingPoint({id:'hover',hover:true,x:event.clientX,y:event.clientY,width:innerWidth,height:innerHeight});
    spacingAnchor=null;
    if(eyedropper){const el=target(event);if(el)forwardProbe({x:event.clientX,y:event.clientY,width:innerWidth,height:innerHeight,candidates:colorCandidates(el)});return;}
    const hit=mode==='inspect' && selected.length===1?spacingTargets.find(({area})=>event.clientX>=area.left&&event.clientX<=area.right&&event.clientY>=area.top&&event.clientY<=area.bottom):null;
    spacingHover=hit?{kind:hit.kind,value:hit.value}:null;hovered = target(event); alt = event.altKey;
    if(mode==='inspect')block(event);
  }, {capture:true});
  for (const type of ["pointerdown", "pointerup", "pointerout", "pointerleave", "mousedown", "mouseup", "mousemove", "mouseout", "mouseleave", "click", "dblclick", "contextmenu", "auxclick", "touchstart", "touchend", "dragstart"]) {
    listen(window, type, event => {
      // Window listeners cannot see inner nodes in a closed Shadow DOM.
      if((type==='pointerdown' || type==='click') && !ownEvent(event))toggleSettings(false);
      if(type==='pointerdown' && ownEvent(event)){
        const button=root.elementFromPoint(event.clientX,event.clientY)?.closest('header button,.header-button');
        if(button)button.dataset.pointerPressed='true';
      }
      if(type==='pointerup' || type==='pointerleave')for(const b of root.querySelectorAll('[data-pointer-pressed]'))delete b.dataset.pointerPressed;
      if(isSidePanel)return;
      if (ownEvent(event)) {
        if(type==='pointerout'&&event.relatedTarget!==host&&pointerInInspector){pointerInInspector=false;}
        const badge=root.elementFromPoint(event.clientX,event.clientY)?.closest('[data-spacing-edit]');
        if(badge){if(type==='pointerdown')editSpacingBadge(badge,{x:event.clientX,y:event.clientY});block(event);return;}
        // Handle the switch before site capture listeners see an outside click.
        // Preventing pointer/mouse defaults also keeps focus on the page's trigger.
        const control = root.elementFromPoint(event.clientX, event.clientY)?.closest("[data-mode], [data-eyedropper]");
        if(root.elementFromPoint(event.clientX,event.clientY)?.closest('[data-spacing-kind]')){block(event);return;}
        if (control) {
          if(type==='pointerdown'&&control.dataset.mode==='inspect')syncPopoverLayer(true);
          if (type === "click") {toggleSettings(false);if(control.dataset.mode)setMode(control.dataset.mode);else setEyedropper(!eyedropper);}
          block(event);
        } else if(mode==='inspect'&&type==='pointerdown'&&root.elementFromPoint(event.clientX,event.clientY)?.closest('button')) {
          block(event);
        } else if(mode==='inspect'&&!['touchstart','touchend'].includes(type)) {
          isolateControlEvent(event);
        }
        return;
      }
      if (mode !== "inspect") return;
      if(type==='mousemove')return;
      if(['pointerout','pointerleave','mouseout','mouseleave'].includes(type)){
        if(hoverReplaying)return;
        if(!pinnedHover&&localHoverPoint){
          const time=performance.timeOrigin+event.timeStamp;
          const pending=deferredHoverEvents.find(item=>item.target===event.target&&item.type===type);
          if(pending)pending.time=Math.max(pending.time,time);else deferredHoverEvents.push({target:event.target,type,bubbles:event.bubbles,time});
          const inspector=event.relatedTarget===host;
          if(!uiHoverHeld){
            uiHoverHeld=true;hoverStartedAt=time;
            forwardSpacingPoint({id:'hover',hover:true,hold:true,inspector,time,...localHoverPoint,width:innerWidth,height:innerHeight});
          }
          if(inspector)enterUIHover(event);
          block(event);
        }else if(pinnedHover)block(event);
        return;
      }
      if (!eyedropper && type === "click" && !event.altKey) { const el = target(event); if (el) {selected = [el]; claim();} }
      block(event);
    }, {capture:true, passive:false});
  }
  listen(window, "keydown", event => {
    const modeControl=ownEvent(event)&&root.activeElement?.closest('[data-mode], [data-eyedropper]');
    if(modeControl&&(event.key==='Enter'||event.key===' ')){
      block(event);if(!event.repeat&&!modeControl.disabled)modeControl.click();return;
    }
    if(isolateTypingEvent(event))return;
    const badge=ownEvent(event)&&root.activeElement?.closest('[data-spacing-edit]');if(badge&&(event.key==='Enter'||event.key===' ')){block(event);editSpacingBadge(badge);return;}
    if(ownEvent(event)&&root.activeElement?.matches('input,textarea'))return;
    if (mode !== "inspect") return;
    if((event.code===shortcuts.eyedropper.code || event.key.toLowerCase()===shortcuts.eyedropper.key) && !event.ctrlKey && !event.metaKey && !event.altKey){block(event);if(!event.repeat){if(isTop)setEyedropper(!eyedropper);else bridge('eyedropper-toggle');}return;}
    if(event.key===shortcuts.clear.key && eyedropper){block(event);if(isTop)setEyedropper(false);else bridge('eyedropper-toggle');return;}
    if(eyedropper){if(!ownEvent(event))block(event);return;}
    if(ownEvent(event)){if(event.key===shortcuts.measure.key){alt=event.altKey;bridge('modifiers',{alt});}isolateTypingEvent(event,false);return;}
    if (event.key===shortcuts.measure.key || alt !== event.altKey) bridge("modifiers", {alt:event.altKey});
    alt = event.altKey;
    if (event.key === shortcuts.children.key) {
      block(event);
      shortcut(event.key, event.shiftKey);
    } else if (event.key === shortcuts.clear.key) { shortcut(event.key, false); block(event); }
    else if ([" ", "Tab", "Alt"].includes(event.key)) block(event);
    else event.stopImmediatePropagation();
  }, {capture:true});
  listen(window, "keyup", event => {
    if (mode === "inspect" && (event.key===shortcuts.measure.key || alt !== event.altKey)) bridge("modifiers", {alt:event.altKey});
    alt = event.altKey;
    if(isolateTypingEvent(event,false))return;
    if (mode === "inspect" && !ownEvent(event)) event.stopImmediatePropagation();
  }, {capture:true});
  listen(window,"pointercancel",()=>{for(const b of root.querySelectorAll('[data-pointer-pressed]'))delete b.dataset.pointerPressed;},{capture:true});
  function clearWindowFocusState(){for(const b of root.querySelectorAll('[data-pointer-pressed]'))delete b.dataset.pointerPressed;if(isTop && alt && !document.hasFocus())bridge('modifiers',{alt:false});alt = false; hovered = null;probe=null;probeSerial++;pipette.hidden=true;}
  listen(window, "blur", clearWindowFocusState);
  listen(document, "pointerleave", () => {hovered = null;probe=null;probeSerial++;pipette.hidden=true;});
  listen(document,'pointerleave',()=>{pointerInInspector=false;});
  for(const type of ["scroll","resize"])listen(window,type,()=>{holdSpacingBadges=false;hideParameterHint();root.querySelector('.box-tooltip').hidden=true;probe=null;probeSerial++;pipette.hidden=true;if(eyedropper)bridge("pixel-invalidate");},{capture:true});
  const pipetteButton=panel.querySelector("[data-eyedropper]");pipetteButton.append(figmaIcon('eyedropper'));listen(pipetteButton,"click",()=>setEyedropper(!eyedropper));
  syncInspectButton();
  listen(panel.querySelector('.inspect-toggle'),'click',()=>setMode(mode==='inspect'?'use':'inspect'));
  panel.querySelector('.brand-label').append(figmaIcon('brand'));
  panel.querySelector('.inspect-label').append(figmaIcon('inspectLabel'));
  // Panel listeners see the full composed path, including dropdown controls.
  for(const type of ['pointerdown','click'])listen(panel,type,event=>{
    const path=event.composedPath();
    if(!path.includes(panel.querySelector('.settings-menu')) && !path.includes(panel.querySelector('.settings-button')))toggleSettings(false);
  },{capture:true});
  for(const label of panel.querySelectorAll('.settings-label'))label.setAttribute('aria-label',label.textContent);
  for(const b of panel.querySelectorAll('[data-unit],[data-theme-choice]')){
    const label=b.textContent;b.setAttribute('aria-label',label);
    b.replaceChildren(...(b.dataset.themeChoice?[figmaIcon(b.dataset.themeChoice),document.createTextNode(label)]:[document.createTextNode(label)]));
  }
  listen(panel.querySelector('.settings-button'),'click',event=>toggleSettings(panel.querySelector('.settings-menu').hidden,event.detail===0));
  for(const b of root.querySelectorAll('[data-unit]'))listen(b,'click',()=>{setUnit(b.dataset.unit);});
  for(const b of root.querySelectorAll('[data-theme-choice]'))listen(b,'click',()=>{setTheme(b.dataset.themeChoice,true);});

  for(const b of root.querySelectorAll('[data-view]'))listen(b,'click',async()=>{
    if(b.dataset.view===view)return;
    const result=await bridge('set-view',{view:b.dataset.view});
    if(!result?.ok){b.title=result?.error||'Could not switch view. Try again.';return;}
    toggleSettings(false);
  });
  panel.querySelector('.close').append(figmaIcon('close'));
  let frameOrigins=[];
  listen(panel.querySelector(".frame-access"), "click", async () => {
    const button = panel.querySelector(".frame-access");
    button.disabled = true;
    const result = await bridge("open-access",{origins:frameOrigins});
    button.disabled = false;
    if (!result || result.error) button.textContent = "Could not request access. Click to retry";
    else if (!result.granted) button.textContent = "Access denied. Click to retry";
    else if (result.blockedCount) button.textContent = "Iframe unavailable. Retry inspect";
  });
  let drag,resize;
  const resizeHandles=[...root.querySelectorAll('.resize-handle')];
  function syncHandles() {
    if(!isTop||isSidePanel||view==='side-panel')return;
    const bounds=panel.getBoundingClientRect();
    for(const handle of resizeHandles) {
      const vertical=['top','bottom'].includes(handle.dataset.edge);
      handle.style.left=`${vertical?bounds.left:(handle.dataset.edge==='left'?bounds.left:bounds.right)-4}px`;
      handle.style.top=`${vertical?(handle.dataset.edge==='top'?bounds.top:bounds.bottom)-4:bounds.top}px`;
      handle.style.width=`${vertical?bounds.width:8}px`;handle.style.height=`${vertical?8:bounds.height}px`;
      handle.setAttribute('aria-valuenow',String(Math.round(vertical?bounds.height:bounds.width)));handle.setAttribute('aria-valuemin',String(Math.min(vertical?tokenNumber('size-panel-min-height'):tokenNumber('size-panel-min-width'),(vertical?innerHeight:innerWidth)-tokenNumber('size-panel-viewport-clearance'))));handle.setAttribute('aria-valuemax',String((vertical?innerHeight:innerWidth)-tokenNumber('size-panel-viewport-clearance')));
    }
  }
  function resizePanel(edge,size,bounds) {
    const vertical=['top','bottom'].includes(edge),start=edge==='left'||edge==='top';
    const viewport=vertical?innerHeight:innerWidth,near=vertical?bounds.top:bounds.left,far=vertical?bounds.bottom:bounds.right;
    const maximum=Math.min(viewport-tokenNumber('size-panel-viewport-clearance'),start?far-tokenNumber('space-viewport-min'):viewport-near-tokenNumber('space-viewport-min')),minimum=Math.min(vertical?tokenNumber('size-panel-min-height'):tokenNumber('size-panel-min-width'),maximum);
    size=Math.max(minimum,Math.min(maximum,size));panel.style[vertical?'height':'width']=`${size}px`;
    place(vertical?bounds.left:(start?far-size:near),vertical?(start?far-size:near):bounds.top);updateDiagramRadii();syncHandles();
  }
  for(const handle of resizeHandles) {
    const vertical=['top','bottom'].includes(handle.dataset.edge),direction=handle.dataset.edge==='left'||handle.dataset.edge==='top'?-1:1;
    listen(handle,'pointerdown',event=>{resize={edge:handle.dataset.edge,position:vertical?event.clientY:event.clientX,bounds:panel.getBoundingClientRect()};handle.setPointerCapture(event.pointerId);event.preventDefault();});
    listen(handle,'pointermove',event=>{if(resize)resizePanel(resize.edge,(vertical?resize.bounds.height:resize.bounds.width)+((vertical?event.clientY:event.clientX)-resize.position)*direction,resize.bounds);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(handle,type,()=>{resize=null;});
    listen(handle,'keydown',event=>{const keys=vertical?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight'];if(!keys.includes(event.key))return;event.preventDefault();const r=panel.getBoundingClientRect();resizePanel(handle.dataset.edge,(vertical?r.height:r.width)+(event.key===keys[1]?16:-16)*direction,r);});
  }
  const panelObserver=isTop?new ResizeObserver(()=>{syncHandles();updateDiagramRadii();scheduleTableLayout();}):null;
  panelObserver?.observe(panel);
  async function loadPanelFonts() {
    await Promise.all(tokens.fontAssets.map(async font=>{
      try {
        const source=connected?new Uint8Array((await bridge('font',{font:font.key})).bytes):`url("${new URL('fonts/'+font.file,scriptSource || location.href).href}")`;
        const face=await new FontFace(font.family,source,{weight:font.weight}).load();
        if(abort.signal.aborted)return;panelFonts.push(face);document.fonts.add(face);syncHandles();updateDiagramRadii();scheduleTableLayout();
      }catch(error){console.debug('Design Inspect font:',error.message);}
    }));
  }
  let settingsIconUrl;
  async function loadSettingsIcon(){
    try{
      const svg=connected?(await bridge('settings-icon'))?.svg:await (await fetch(new URL('assets/icons/settings.svg',scriptSource||location.href))).text();
      if(!svg||abort.signal.aborted)return;
      settingsIconUrl=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
      panel.querySelector('.settings-icon').style.setProperty('--settings-icon',`url("${settingsIconUrl}")`);
    }catch(error){console.debug('Design Inspect settings icon:',error.message);}
  }
  const header = panel.querySelector("header");
  listen(header, "pointerdown", event => {
    if (isSidePanel || event.target.closest("button, select")) return;
    const r = panel.getBoundingClientRect(); drag = {x:event.clientX-r.left,y:event.clientY-r.top};
    header.setPointerCapture(event.pointerId); event.preventDefault();
  });
  function place(left, top) {
    if(isSidePanel)return;
    panel.style.left = `${Math.max(8, Math.min(left, innerWidth-panel.offsetWidth-8))}px`;
    panel.style.top = `${Math.max(8, Math.min(top, innerHeight-panel.offsetHeight-8))}px`;
    panel.style.right = "auto";
    syncHandles();
  }
  listen(header, "pointermove", event => { if (drag) place(event.clientX-drag.x, event.clientY-drag.y); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(header, type, () => {drag = null;});
  listen(window, "resize", () => { if(view==='side-panel')return;const r = panel.getBoundingClientRect();if(panel.style.left&&panel.style.left!=='auto')place(r.left, r.top);updateDiagramRadii(); });
  function receive(message, sender, respond) {
    scheduleDraw();
    if (message?.channel !== "design-inspect" || sender.id !== runtime.id) return;
    if(message.type==='ui-hover-transfer'){
      hoverTransfer=true;hoverInInspector=message.inspector;
      return;
    }
    if(message.type==='ui-hover-released'){
      const point=message.point;
      const nextTarget=message.frameId===localFrameId&&point?document.elementFromPoint(point.x,point.y):null;
      releaseUIHover(nextTarget,false,message.time);return;
    }
    if(message.type==='get-panel-state'&&isTop){respond(panelState);return;}
    if(message.type==='set-view'&&isTop){const returningToPopover=view==='side-panel'&&message.view==='popover';view=message.view;host.dataset.view=view;if(returningToPopover){panel.style.left='auto';panel.style.right='var(--di-space-viewport)';panel.style.top='var(--di-space-viewport)';}const editor=root.querySelector('.review-editor');if(view==='popover'&&editor?.parentNode!==panel)panel.insertBefore(editor,content);syncSettings();syncHandles();details();respond({ok:true});return;}
    if(message.type==='panel-settings'&&isTop&&!isSidePanel){
      const settings=message.settings||{};
      if(['inspect','use'].includes(settings.mode))setMode(settings.mode);
      if(['auto','px','rem','em'].includes(settings.unit))setUnit(settings.unit);
      if(['system','light','dark'].includes(settings.theme))setTheme(settings.theme,true);
      if(typeof settings.eyedropper==='boolean')setEyedropper(settings.eyedropper);
      details();respond({ok:true});return;
    }
    if (message.type === "get-state" && isTop) {respond({mode, unit,view, activeFrameId,eyedropper,hoverPoint,reviewContext:{url:location.href,width:innerWidth,height:innerHeight}}); return;}
    if(message.type==='review-open-spacing'&&isTop&&message.frameId===activeFrameId){spacingEditRequest=message;openRemoteSpacing();return;}
    if(message.type==='review-edit'){applyReview(message.command).then(respond,error=>respond({error:error.message}));return true;}
    if(message.type==='review-updated'&&isTop){reviewUI?.update(message.result);return;}
    if(message.type==='review-view'){reviewAfter=message.after;overrides?.compare(reviewAfter);reviewUI?.view(reviewAfter);lastDetails='';details();return;}
    if(message.type==='review-reset-preview'){overrides?.clear();reviewAfter=true;reviewUI?.view(true);lastDetails='';details();return;}
    if(message.type==='review-clear'){pendingRestore=[];restoreGeneration++;overrides?.clear();reviewAfter=true;reviewUI?.view(true);reviewInstance=newReviewInstance();lastDetails='';details();return;}
    if(message.type==='probe-clear' && isTop){probe=null;probeSerial++;pipette.hidden=true;return;}
    if(message.type==='eyedropper-toggle' && isTop){setEyedropper(!eyedropper);return;}
    if(message.type==='toggle-pinned-inspect' && isTop){pinnedHover=!!message.pinned;setMode(message.mode||'inspect');return;}
    if(message.type==='hover-pin-lost' && isTop){pinnedHover=false;return;}
    if(message.type==='capture-mask' && isTop){captureMasked=!!message.hidden;pipette.hidden=true;if(captureMasked){requestAnimationFrame(()=>requestAnimationFrame(()=>respond({ok:true})));return true;}respond({ok:true});return;}
    if (message.type === "destroy") {destroy(false); return;}
    if (message.type === "configure") {
      if(message.reviewContext)topReviewContext=message.reviewContext;
      if (Number.isInteger(message.frameId)) localFrameId = message.frameId;
      unit=message.unit;activeFrameId=message.activeFrameId;
      setMode(message.mode, false);setEyedropper(message.eyedropper,false);
    } else if (message.type === "active") {
      activeFrameId = message.activeFrameId;
      if (activeFrameId !== localFrameId) {selected = []; hovered = null;}
      else remote = null;
      details();
    } else if (["selection", "snapshot"].includes(message.type) && isTop) {
      if (message.type === "selection") {revealed.clear();lastDetails="";activeFrameId = message.frameId; if (activeFrameId !== 0) selected = [];}
      if (activeFrameId === message.frameId && activeFrameId !== 0) remote = {snapshot:message.snapshot, url:message.url};
      details();
    } else if (message.type === "shortcut" && mode === "inspect") shortcut(message.key, message.shift);
    else if(message.type==='pick' && mode==='inspect' && activeFrameId===localFrameId)pick(message.nodeId);
    else if (message.type === "modifiers") {
      alt = message.alt;
      // Chrome can throttle iframe animation frames while keyboard state still changes.
      draw();
    }
    else if (message.type === "frame-gone" && isTop && activeFrameId === message.frameId) {
      activeFrameId = 0; remote = null; details();
    } else if (message.type === "frame-status" && isTop) {
      const button = panel.querySelector(".frame-access");
      frameOrigins=message.origins||[];
      button.hidden = message.blocked.length === 0;
      button.textContent = "Allow iframe inspection";
    }
  }
  function destroy(notify = true) {
    localization.destroy();storage?.onChanged?.removeListener(languageChanged);
    mode='use';releaseFocusEvents();
    releaseUIHover();
    syncPopoverLayer();
    clearTimeout(restoreTimer);
    if(settingsIconUrl)URL.revokeObjectURL(settingsIconUrl);
    reviewUI?.destroy();
    overrides?.clear();
    if (notify && isTop) bridge("close");
    cancelAnimationFrame(frame);cancelAnimationFrame(tableLayoutFrame);hideParameterHint(); abort.abort(); frameObserver.disconnect();panelObserver?.disconnect();for(const face of panelFonts)document.fonts.delete(face); host.remove();
    if (connected) {runtime.onMessage.removeListener(receive);runtime.onMessage.removeListener(receivePanel);}
    panelConnection?.disconnect();
    delete globalThis[key];
  }
  listen(panel.querySelector('.all-properties'),'click',()=>{showAllProperties=!showAllProperties;details();});
  listen(panel.querySelector(".close"), "click", () => destroy());
  function receivePanel(message,sender){
    if(!isSidePanel||sender.id!==runtime.id||message.channel!=='design-inspect-panel'||message.tabId!==panelTabId)return;
    if(message.type==='panel-unavailable'){
      remote={snapshot:{title:'Open Design Inspect from the extension icon to inspect this page',rows:[]}};
      frameOrigins=[];panel.querySelector('.frame-access').hidden=true;details();return;
    }
    if(message.type==='panel-state'){
      const state=message.state;activeFrameId=state.activeFrameId;unit=state.unit;view='side-panel';
      remote={snapshot:state.snapshot};
      setTheme(state.theme);mode=state.mode;setMode(mode,false);setEyedropper(state.eyedropper,false);
      reviewAfter=state.reviewAfter;reviewUI?.view(reviewAfter);frameOrigins=state.frameOrigins||[];
      const access=panel.querySelector('.frame-access');access.hidden=!frameOrigins.length;
      details();return;
    }
    receive({...message,channel:'design-inspect'},sender,()=>{});
  }
  let panelConnection=null;
  const localization=globalThis.designInspectI18n.install(root,navigator.language,language=>{
    for(const button of root.querySelectorAll('[data-language]'))button.setAttribute('aria-pressed',String(button.dataset.language===language));
    if(isSidePanel)document.documentElement.lang=language;
    scheduleTableLayout();
  });
  let languageTouched=false;
  for(const button of root.querySelectorAll('[data-language]'))listen(button,'click',()=>{
    languageTouched=true;localization.setLanguage(button.dataset.language);
    storage?.local?.set({designInspectLanguage:localization.language});
  });
  storage?.local?.get('designInspectLanguage',settings=>{
    if(!abort.signal.aborted&&!languageTouched&&['en','ru'].includes(settings?.designInspectLanguage))localization.setLanguage(settings.designInspectLanguage);
  });
  const languageChanged=(changes,area)=>{
    if(area==='local'&&changes.designInspectLanguage){languageTouched=true;localization.setLanguage(changes.designInspectLanguage.newValue||navigator.language);}
  };
  storage?.onChanged?.addListener(languageChanged);

  globalThis[key] = { destroy };
  if(isTop){syncHandles();loadPanelFonts();loadSettingsIcon();}
  if (connected) {
    if(isSidePanel){
      runtime.onMessage.addListener(receivePanel);
      panelConnection=runtime.connect({name:`design-inspect-panel:${panelTabId}`});
      listen(document,'visibilitychange',()=>bridge('panel-visibility',{visible:document.visibilityState==='visible'}));
      bridge('panel-ready').then(state=>{if(state&&!abort.signal.aborted)receivePanel({channel:'design-inspect-panel',tabId:panelTabId,type:'panel-state',state},{id:runtime.id});});
    }else{runtime.onMessage.addListener(receive);bridge('ready').then(restoreReview);}
  }
  // CSSOM changes and script-driven geometry can occur without a DOM event.
  const fallback=setInterval(()=>{
    if(reviewUrl!==location.href || mode==='inspect'&&(selected.length||hovered))scheduleDraw(true);
  },500);
  abort.signal.addEventListener('abort',()=>clearInterval(fallback),{once:true});
  setMode(mode,false);
  draw();
})();
