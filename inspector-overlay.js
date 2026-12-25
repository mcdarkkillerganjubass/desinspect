globalThis.designInspectOverlay=function createOverlay({svg,host,tokenColor,tokenNumber,connected,length,formatSpacing}){
  function node(tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el); return el;
  }
  function box(el, color, fill) {
    const r = el.getBoundingClientRect();
    node("rect", { x:r.left, y:r.top, width:r.width, height:r.height, stroke:color, fill });
    return r;
  }
  function spacing(el,spacingHover,spacingTargets) {
    const areas=globalThis.designInspectSpacing.measure(el,host);
    if(!areas)return;
    const colors={margin:tokenColor('color-overlay-margin-label'),padding:tokenColor('color-overlay-padding-label'),gap:tokenColor('color-overlay-gap-label')};
    for(const kind of ['margin','padding','gap'])if(areas[kind].length) {
      // One path composites intersections once, keeping grid gutter crossings pale.
      const d=areas[kind].map(r=>`M ${r.left} ${r.top} H ${r.right} V ${r.bottom} H ${r.left} Z`).join(' ');
      node('path',{class:`spacing-${kind}`,d});
      areas[kind].forEach(area=>{
        const raw=kind==='gap'?areas.values.gap[area.axis==='x'?'column':'row']:areas.values[kind][area.side];
        const value=formatSpacing(raw,el);
        spacingTargets.push({area,kind,value});
      });
      if(spacingHover?.kind===kind) {
        for(const area of areas[kind]) {
          const raw=kind==='gap'?areas.values.gap[area.axis==='x'?'column':'row']:areas.values[kind][area.side];
          const value=formatSpacing(raw,el);
          spacingBadge(value,(area.left+area.right)/2,(area.top+area.bottom)/2,colors[kind],kind==='padding'||kind==='gap',kind==='gap'?(area.axis==='x'?'column-gap':'row-gap'):`${kind}-${area.side}`);
        }
      }
    }
  }
  function spacingBadge(value,x,y,color,whiteText=false,property) {
    const text=node('text',{class:'spacing-value',x,y});text.textContent=value;
    const bounds=text.getBBox(),box={x:bounds.x-3,y:bounds.y-2,width:bounds.width+6,height:bounds.height+4};
    const luminance=color.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255).map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
    const ink=whiteText?tokenColor('color-overlay-label-light'):luminance[0]*.2126+luminance[1]*.7152+luminance[2]*.0722>.179?tokenColor('color-overlay-label-dark'):tokenColor('color-overlay-label-light');
    const plate=node('rect',{class:'spacing-value-bg',...box,rx:tokenNumber('radius-overlay-label'),fill:color});text.setAttribute('fill',ink);svg.insertBefore(plate,text);
    if(connected&&property){for(const item of [text,plate]){item.classList.add('spacing-edit');item.dataset.spacingEdit=property;}text.setAttribute('role','button');text.setAttribute('tabindex','0');text.setAttribute('aria-label',`Edit ${property}: ${value}`);plate.setAttribute('aria-hidden','true');}
  }
  function measurement(route,element) {
    const value = length(route.distance, element);
    if (parseFloat(value) === 0) return;
    const [x1,y1] = route.start, [x2,y2] = route.corner;
    const horizontal = route.axis === "x";
    let path = `M ${x1} ${y1} L ${x2} ${y2}`;
    for (const [x,y] of [route.start,route.corner]) path += horizontal ? ` M ${x} ${y-4} L ${x} ${y+4}` : ` M ${x-4} ${y} L ${x+4} ${y}`;
    const guide = `M ${x2} ${y2} L ${route.end[0]} ${route.end[1]}`;
    const hasGuide = x2 !== route.end[0] || y2 !== route.end[1];
    if (hasGuide) node("path", {d:guide,class:"measure-line measure-guide"});
    node("path", {d:path,class:"measure-line measure-axis", "data-axis":route.axis});
    const label = node("text", {class:"measure-label",x:(x1+x2)/2 + (horizontal ? 0 : 8),y:(y1+y2)/2 - (horizontal ? 8 : 0),"text-anchor":horizontal ? "middle" : "start","dominant-baseline":horizontal ? "auto" : "middle"});
    label.style.textAnchor = horizontal ? "middle" : "start";
    label.textContent = value;
    const bounds=label.getBBox(),box={x:bounds.x-3,y:bounds.y-2,width:bounds.width+6,height:bounds.height+4};
    const plate=node("rect",{class:"measure-label-bg",...box,rx:3});svg.insertBefore(plate,label);
    return {label,plate,box};
  }
  return function paint({selected,hovered,mode,eyedropper,spacingHover,alt,obstacle}){
    const spacingTargets=[];
    svg.replaceChildren();
    if (mode === "inspect" && !eyedropper) {
      if(selected.length===1)spacing(selected[0],spacingHover,spacingTargets);
      for (const el of selected) box(el,tokenColor('color-overlay-selected'),"none");
      if (hovered?.isConnected && !selected.includes(hovered)) box(hovered, alt?tokenColor('color-overlay-measure'):tokenColor('color-overlay-hover'),tokenColor('color-overlay-hover-fill'));
      if (alt && selected.length === 1 && hovered?.isConnected && hovered !== selected[0]) {
        const a = selected[0].getBoundingClientRect(), b = hovered.getBoundingClientRect();
        const badges=globalThis.designInspectGeometry.routes(a,b).map(route=>measurement(route,selected[0])).filter(Boolean);
        const obstacles=obstacle?[obstacle.getBoundingClientRect()]:[];
        const positions=globalThis.designInspectGeometry.labelPositions(badges.map(b=>b.box),{width:innerWidth,height:innerHeight},obstacles);
        for(let i=0;i<badges.length;i++) {
          const {label,plate,box}=badges[i],position=positions[i];
          label.setAttribute('transform',`translate(${position.x-box.x} ${position.y-box.y})`);plate.setAttribute('x',position.x);plate.setAttribute('y',position.y);
        }
      }
    }
    return spacingTargets;
  };
};
