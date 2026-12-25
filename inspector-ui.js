(() => {
  const choices=[
    ['Units','unit',[['auto','Auto'],['px','px'],['rem','rem'],['em','em']]],
    ['Theme','themeChoice',[['system','System'],['light','Light'],['dark','Dark']]],
    ['View','view',[['side-panel','Side panel'],['popover','Popover']]],
    ['Language','language',[['en','English'],['ru','Russian']]]
  ];
  function choiceGroup(label,setting,options){
    const group=document.createElement('div');group.className='settings-section';
    group.setAttribute('role','group');group.setAttribute('aria-label',label);
    const title=document.createElement('div');title.className='settings-label';title.dataset.i18nKey=label;title.textContent=label;
    if(setting==='view')title.setAttribute('aria-label',label);
    const controls=document.createElement('div');controls.className='settings-options';
    for(const [value,text] of options){
      const button=document.createElement('button');button.type='button';button.dataset[setting]=value;
      button.dataset.i18nKey=text;button.textContent=text;button.setAttribute('aria-pressed',String(value===options[0][0]));controls.append(button);
    }
    group.append(title,controls);return group;
  }
  function mount(root,tokens){
  root.innerHTML = `
    <style>
      ${tokens.styleSheet}





      * { box-sizing:border-box; }
      [hidden] { display:none!important; }
      .panel { position:fixed; top:var(--di-space-viewport); right:var(--di-space-viewport); width:var(--di-size-panel-min-width); height:75vh; min-width:min(var(--di-size-panel-min-width),calc(100vw - var(--di-size-panel-viewport-clearance))); max-width:calc(100vw - var(--di-size-panel-viewport-clearance)); min-height:min(var(--di-size-panel-min-height),calc(100vh - var(--di-size-panel-viewport-clearance))); max-height:calc(100vh - var(--di-size-panel-viewport-clearance)); display:flex; flex-direction:column; overflow:hidden; pointer-events:auto; background:var(--di-color-surface-panel); color:var(--di-color-text-primary); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-panel); box-shadow:var(--di-shadow-floating); font:var(--di-font-ui); }
      button { color:inherit; background:var(--di-color-surface-control-hover); border:0; border-radius:var(--di-radius-button-default); padding:var(--di-space-control-horizontal) var(--di-space-group); font:inherit; line-height:var(--di-font-line-height-compact); cursor:pointer; }
      button:focus-visible, select:focus-visible, [tabindex]:focus-visible { outline:var(--di-border-focus-strong-width) solid var(--di-color-text-secondary); outline-offset:var(--di-space-inline-tight); }
      .icon-button { display:inline-flex; align-items:center; justify-content:center; flex:none; width:var(--di-size-control); height:var(--di-size-control); padding:var(--di-space-related); background:transparent; color:var(--di-color-text-secondary); }
      .element-info.icon-button, .element-tree-toggle.icon-button { width:var(--di-size-control); height:var(--di-size-control); padding:var(--di-space-related); }
      .icon-button:hover { color:var(--di-color-text-primary); background:var(--di-color-surface-control-hover); }
      .eyedropper-popover { position:fixed; z-index:var(--di-layer-probe); max-width:min(var(--di-size-tooltip-max-width),calc(100vw - var(--di-size-icon))); display:grid; grid-template-columns:var(--di-size-icon) minmax(0,1fr); gap:var(--di-space-related) var(--di-space-group); padding:var(--di-space-tooltip-inset); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-popover); background:var(--di-color-surface-panel); color:var(--di-color-text-primary); box-shadow:var(--di-shadow-probe); font:var(--di-font-code-compact); pointer-events:none; overflow-wrap:anywhere; }
      .eyedropper-swatch { width:var(--di-size-icon); height:var(--di-size-icon); border-radius:var(--di-radius-section); box-shadow:inset 0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-default); }
      .eyedropper-value { grid-column:2; color:var(--di-color-text-secondary); font-size:var(--di-font-size-caption); }
      .segmented { display:inline-flex; align-items:center; gap:var(--di-space-inline-tight); height:var(--di-size-control); padding:0; border-radius:var(--di-radius-field); box-shadow:inset 0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-default); background:var(--di-color-surface-section); }
      .segmented button { flex:none; height:var(--di-size-control); min-height:var(--di-size-control); padding:0 var(--di-space-header-divider); border-radius:var(--di-radius-button-default); color:var(--di-color-text-secondary); background:transparent; font-size:var(--di-font-size-body); line-height:var(--di-size-icon); }
      .segmented button[aria-pressed=true] { color:var(--di-color-text-on-accent); background:var(--di-color-action); }
      .segmented button:hover { color:var(--di-color-text-primary); }
      .modes button { display:flex; align-items:center; justify-content:center; width:var(--di-size-control); padding:var(--di-space-related); }
      .content { flex:1; min-height:0; overflow:auto; padding:0; }
      .selection-header { flex:none; padding:0 var(--di-space-selection-inset); max-height:40vh; overflow:auto; border-bottom:var(--di-border-hairline-width) solid var(--di-color-border-default); }
      .identity-row { display:flex; align-items:flex-start; gap:var(--di-space-related); min-width:0; margin-bottom:var(--di-space-group); }
      .name { flex:1; min-width:0; margin:0; padding:var(--di-space-related) 0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--di-color-text-primary); font:var(--di-font-code-compact); }
      .shortcut-onboarding .table-row>.table-parameter { padding-block:calc(var(--di-space-related) + var(--di-space-inline-tight) + var(--di-border-hairline-width)); }
      .shortcut-onboarding .table-row { grid-template-columns:minmax(0,var(--shortcut-label-width,1fr)) max-content minmax(0,1fr); }
      .shortcut-onboarding .table-row>.table-value { grid-column:2; }
      .shortcut-keys { display:flex; flex-wrap:nowrap; align-items:center; gap:var(--di-space-related); flex:none; }
      .shortcut-keys kbd { display:inline-flex; flex:none; white-space:nowrap; align-items:center; justify-content:center; min-width:24px; padding:var(--di-space-inline-tight) var(--di-space-related); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-control); color:var(--di-color-text-primary); font:inherit; }
      .empty { margin:0 0 var(--di-space-section); color:var(--di-color-text-secondary); }
      .element-details, .element-tree { margin:0 0 var(--di-space-section); max-height:min(var(--di-size-selection-max-height),calc(40vh - var(--di-size-settings-section-height))); overflow:auto; padding:var(--di-space-tooltip-inset); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-field); background:var(--di-color-surface-section); }
      .dom-markup { display:flex; flex-direction:column; gap:var(--di-space-group); color:var(--di-color-text-primary); font:var(--di-font-code-markup); }
      .attribute-list { margin:0; }
      .tree-item { display:flex; align-items:center; gap:var(--di-space-group); width:100%; padding:var(--di-space-related) var(--di-space-group); text-align:start; background:transparent; font:var(--di-font-body); }
      .tree-item:hover,.tree-item[aria-current=true] { background:var(--di-color-surface-control-hover); }
      .tree-relation { flex:none; width:var(--di-size-tree-relation-width); font:var(--di-font-ui-caption); color:var(--di-color-text-secondary); }
      .tree-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font:inherit; }
      .value-stack { display:grid; grid-template-columns:minmax(0,1fr); row-gap:var(--di-space-label-offset); }
      .color-preview { width:var(--di-size-icon); height:var(--di-size-icon); border-radius:var(--di-radius-section); grid-column:2; grid-row:1; align-self:start; box-shadow:0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-default); background-image:conic-gradient(var(--di-color-text-secondary) 25%,var(--di-color-border-default) 0 50%,var(--di-color-text-secondary) 0 75%,var(--di-color-border-default) 0); background-size:var(--di-space-group) var(--di-space-group); }
      .color-preview::after { content:""; display:block; width:100%; height:100%; border-radius:inherit; background:var(--preview-color); }
      .value-header { display:flex; align-items:flex-start; gap:var(--di-space-related); min-width:0; }
      .token-control { display:inline-flex; align-items:center; min-width:0; }
      .token { color:var(--di-color-text-primary); background:none; padding:0; text-align:start; min-width:0; overflow-wrap:anywhere; font:var(--di-font-code-compact); }
      .token:hover { color:var(--di-color-text-primary); text-decoration:none; }
      .value-toggle { flex:none; display:inline-flex; align-items:center; justify-content:center; width:var(--di-size-icon); height:var(--di-size-icon); padding:0; background:transparent; color:var(--di-color-text-secondary); }
      .value-toggle .ui-icon { width:var(--di-size-icon); height:var(--di-size-icon); }
      .value-toggle:hover { background:var(--di-color-surface-control-hover); color:var(--di-color-text-primary); }
      .actual, .source-note, .value-chain { display:block; color:var(--di-color-text-secondary); font:var(--di-font-code-caption-compact); }
      .value-chain { overflow-wrap:anywhere; }
      .layout-name { cursor:help; text-decoration:underline dotted var(--di-color-text-secondary); text-underline-offset:var(--di-space-label-offset); }
      .copy-feedback, .size-tooltip { position:fixed; max-width:calc(100vw - var(--di-size-icon)); padding:var(--di-space-control-horizontal) var(--di-space-tooltip-inset); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-feedback); background:var(--di-color-surface-section); color:var(--di-color-text-primary); box-shadow:var(--di-shadow-feedback); font:var(--di-font-ui-caption); }
      .dimension-values { display:grid; gap:var(--di-space-label-offset); }
      .screen-size { font:var(--di-font-code-label); }
      .css-size { display:flex; align-items:flex-start; gap:var(--di-space-header-divider); min-width:0; max-width:100%; color:var(--di-color-text-secondary); }
      .css-size-value { min-width:0; overflow-wrap:anywhere; font:var(--di-font-code-caption-compact); }
      .css-size .token { font-size:var(--di-font-size-caption); }
      .css-size-badge { flex:none; padding:0 var(--di-space-related); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-section); background:var(--di-color-surface-section); color:var(--di-color-text-secondary); font:var(--di-font-ui-caption); cursor:help; }
      .frame-access { display:flex; flex:none; align-self:stretch; align-items:center; justify-content:flex-start; width:100%; margin:0 0 var(--di-space-group); padding:var(--di-space-section); border:0; border-radius:var(--di-radius-section-outer); background:var(--di-color-action); color:var(--di-color-text-on-accent); font:var(--di-font-control); text-align:left; }
      .frame-access:hover { background:var(--di-color-action-hover); }
      .frame-access:active { background:var(--di-color-action-pressed); }
      .box-model { margin:var(--di-space-group) 0 var(--di-space-section); }
      .corner-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:var(--di-space-group); margin:var(--di-space-related) 0; }
      .radius-marker { display:inline-flex; align-items:center; gap:var(--di-space-related); min-width:0; color:var(--di-color-text-primary); font:var(--di-font-code-caption-compact); }
      .radius-marker[data-side=right] { grid-column:2; justify-self:end; flex-direction:row-reverse; text-align:right; }
      .radius-marker .ui-icon { flex:none; width:var(--di-space-selection-inset); height:var(--di-space-selection-inset); }
      .radius-marker span { overflow-wrap:anywhere; }
      .box-layer { position:relative; display:grid; grid-template-columns:minmax(var(--di-size-control),var(--di-size-panel-viewport-clearance)) minmax(0,1fr) minmax(var(--di-size-control),var(--di-size-panel-viewport-clearance)); grid-template-rows:var(--di-size-box-label-height) minmax(var(--di-size-box-content-compact-height),auto) var(--di-size-box-label-height); border:var(--di-border-hairline-width) solid; border-radius:var(--di-radius-box-layer); min-width:0; }
      .box-margin { background:var(--di-color-box-margin-tint); border-color:var(--di-color-box-margin); color:var(--di-color-box-margin); }
      .box-stroke { background:var(--di-color-box-border-tint); border-color:var(--di-color-box-border); color:var(--di-color-box-border); }
      .box-padding { background:var(--di-color-box-padding-tint); border-color:var(--di-color-box-padding); color:var(--di-color-box-padding); }
      dt[data-spacing=gap] { color:var(--di-color-accent-gap); }
      .spacing-margin { fill:var(--di-color-overlay-margin); fill-opacity:var(--di-opacity-overlay); stroke:none; }
      .spacing-padding { fill:var(--di-color-overlay-padding); fill-opacity:var(--di-opacity-overlay); stroke:none; }
      .spacing-gap { fill:var(--di-color-overlay-gap); fill-opacity:var(--di-opacity-overlay-gap); stroke:none; }
      .spacing-value-bg { stroke:none; pointer-events:none; }
      .spacing-value { font:var(--di-font-code-caption-compact); text-anchor:middle; dominant-baseline:middle; stroke:none; pointer-events:none; }
      .box-title { position:absolute; top:var(--di-space-related); left:var(--di-space-field-inset); font:var(--di-font-ui-caption); }
      .box-value { display:flex; align-items:center; justify-content:center; min-width:0; padding:var(--di-space-pixel-alignment); font:var(--di-font-code-caption-compact); }
      .box-value span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .box-left, .box-right { flex-direction:column; gap:0; text-align:center; }
      .box-left span, .box-right span { max-width:100%; white-space:normal; overflow:visible; text-overflow:clip; overflow-wrap:anywhere; text-align:center; }
      .box-value .box-unit { font-size:var(--di-font-size-caption); opacity:var(--di-opacity-tertiary); }
      .box-value.has-token span { text-decoration:underline dotted; text-underline-offset:var(--di-space-label-offset); }
      .box-top { grid-area:1 / 2; } .box-right { grid-area:2 / 3; } .box-bottom { grid-area:3 / 2; } .box-left { grid-area:2 / 1; }
      .box-inner { grid-area:2 / 2; min-width:0; }
      .box-center { display:flex; flex-direction:column; justify-content:center; align-items:center; min-height:var(--di-size-box-content-compact-height); padding:var(--di-space-related) var(--di-space-inline-tight); background:var(--di-color-box-content-tint); color:var(--di-color-box-content); border:var(--di-border-hairline-width) solid var(--di-color-box-content-border); border-radius:var(--di-radius-box-layer); font:var(--di-font-code-caption-compact); text-align:center; overflow-wrap:anywhere; }
      .box-center small { font:var(--di-font-ui-caption); opacity:var(--di-opacity-tertiary); margin-bottom:var(--di-space-inline-tight); }
      h3 { font-size:var(--di-font-size-body); line-height:var(--di-size-icon); color:var(--di-color-text-primary); text-transform:none; letter-spacing:0; margin:var(--di-space-selection-inset) 0 var(--di-space-control-horizontal); font-weight:var(--di-font-weight-strong); }
      dl { margin:0; }
      .override-marker { display:inline-flex; align-items:center; justify-content:center; width:var(--di-size-icon); height:var(--di-size-icon); margin-left:var(--di-space-related); border-radius:var(--di-radius-section); background:var(--di-color-surface-control-hover); color:var(--di-color-text-primary); vertical-align:middle; }
      .resize-handle { position:fixed; width:var(--di-size-resize-hit-area); pointer-events:auto; cursor:ew-resize; touch-action:none; }
      .resize-handle[data-edge=top], .resize-handle[data-edge=bottom] { height:var(--di-size-resize-hit-area); cursor:ns-resize; }
      .resize-handle:focus-visible { outline:var(--di-border-hairline-width) solid var(--di-color-text-secondary); background:var(--di-color-surface-control-hover); }
      .spacing-edit { pointer-events:auto; cursor:pointer; }
      .spacing-edit:focus-visible { outline:var(--di-border-focus-width) solid var(--di-color-action); }
      svg.measurements { position:fixed; inset:0; width:100%; height:100%; overflow:visible; pointer-events:none; }
      svg.ui-icon { display:block; width:var(--di-size-icon); height:var(--di-size-icon); fill:none; stroke:currentColor; stroke-width:1.5; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
      rect { vector-effect:non-scaling-stroke; }
      .measure-line { stroke:var(--di-color-overlay-measure); stroke-width:var(--di-space-pixel-alignment); fill:none; }
      .measure-guide { stroke-dasharray:4 4; }
      .measure-label { fill:var(--di-color-overlay-label-dark); font:var(--di-font-code-caption-compact); text-anchor:middle; stroke:none; }
      .measure-label-bg { fill:var(--di-color-overlay-measure); stroke:none; }
      .content { padding:0; }
      .box-model { padding:var(--di-space-group) var(--di-space-section); }
      h3 { margin:var(--di-space-related) 0; padding:var(--di-space-related) var(--di-space-section) 0; font:var(--di-font-heading); }
      .selection-header { padding:0 var(--di-space-section); border-bottom:0; }
      .identity-row { margin-bottom:var(--di-space-related); }
      .element-details,.element-tree { background:var(--di-color-surface-section); border:0; margin:0 calc(-1 * var(--di-space-section)) var(--di-space-related); padding:var(--di-space-related) var(--di-space-section); border-radius:var(--di-radius-popover) var(--di-radius-popover) var(--di-radius-box-layer) var(--di-radius-box-layer); }
      .element-tree { margin-bottom:0; padding:var(--di-space-related); }

      /* Exact geometry from Figma 2:952; SVGs retain their original viewBoxes. */
      .panel { border-color:var(--di-color-surface-panel); }
      .figma-icon { display:block; flex:none; pointer-events:none; }
      .selection-header { padding:var(--di-space-section) var(--di-space-section) var(--di-space-related); }
      .identity-row { align-items:center; gap:var(--di-space-inline-tight); margin:0; }
      .identity-label { display:flex; align-items:baseline; gap:var(--di-space-inline-tight); flex:1; min-width:0; overflow:hidden; }
      .identity-label .name { flex:0 1 auto; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      .name { padding:0; font:var(--di-font-selection-name); }
      .element-info,.element-tree-toggle { background:transparent; color:var(--di-color-text-secondary); border-radius:var(--di-radius-control-round); }
      .element-info:hover,.element-tree-toggle:hover { background:transparent; color:var(--di-color-text-hover); }
      .element-info[aria-expanded=true],.element-tree-toggle[aria-expanded=true] { color:var(--di-color-action); }
      .element-info[aria-expanded=true]:hover,.element-tree-toggle[aria-expanded=true]:hover { color:var(--di-color-action-hover); }
      .element-details,.element-tree { margin-top:var(--di-space-related); }

      /* Header states and segmented settings from Figma section 7:986. */


      /* Header components: a single set of dimensions and states from 7:986. */
      header { position:relative; flex:none; display:flex; align-items:center; justify-content:space-between; gap:var(--di-space-group); height:var(--di-size-header-height); padding:var(--di-space-section) var(--di-space-section) var(--di-space-header-divider); border-bottom:var(--di-border-hairline-width) solid var(--di-color-surface-panel); cursor:grab; touch-action:none; }
      .brand { display:flex; align-items:center; gap:var(--di-space-inline-tight); width:var(--di-size-brand-width); height:var(--di-size-control); flex:none; }
      .brand-label { display:block; width:var(--di-size-brand-prefix-width); height:var(--di-size-line-heading); flex:none; }
      .tool-modes { display:flex; align-items:center; gap:var(--di-space-related); width:auto; height:var(--di-size-control); flex:none; }
      header button { appearance:none; -webkit-appearance:none; box-sizing:border-box; margin:0; box-shadow:none; text-decoration:none; cursor:pointer; flex:none; }
      .inspect-toggle { display:flex; align-items:center; gap:var(--di-space-related); width:var(--di-size-inspect-width); height:var(--di-size-control); padding:var(--di-space-inline-tight) var(--di-space-related) var(--di-space-inline-tight) var(--di-space-control-horizontal); border:0; border-radius:var(--di-radius-control); background:var(--di-color-surface-control); color:var(--di-color-action); }
      .inspect-toggle[aria-pressed=true] { background:var(--di-color-action); color:var(--di-color-text-on-accent); }
      .inspect-label { display:block; width:var(--di-size-brand-label-width); height:var(--di-size-line-heading); flex:none; }
      .inspect-state { display:flex; align-items:center; width:var(--di-size-icon); height:var(--di-size-icon); flex:none; }
      .eyedropper-button,.settings-button,.close { display:flex; align-items:center; justify-content:center; width:var(--di-size-control); height:var(--di-size-control); padding:var(--di-space-related); border:0; border-radius:var(--di-radius-control-round); background:var(--di-color-surface-control); color:var(--di-color-text-primary); }
      .close { padding:var(--di-space-label-offset); border:var(--di-border-hairline-width) solid var(--di-color-border-default); background:transparent; color:var(--di-color-text-secondary); }
      .eyedropper-button[aria-pressed=true],.settings-button[aria-expanded=true] { background:var(--di-color-action); color:var(--di-color-text-on-accent); }
      .eyedropper-button:disabled,.settings-button:disabled { opacity:var(--di-opacity-disabled); cursor:default; }
      .settings-icon { display:block; width:var(--di-size-icon); height:var(--di-size-icon); background:currentColor; mask:var(--settings-icon) center/contain no-repeat; -webkit-mask:var(--settings-icon) center/contain no-repeat; }
      .header-button.header-button { background:var(--di-color-surface-control); color:var(--di-color-text-primary); }
      header button:hover,.header-button.header-button:hover { background:var(--di-color-surface-control-hover); }
      .inspect-toggle[aria-pressed=true]:hover,.eyedropper-button[aria-pressed=true]:hover,.settings-button[aria-expanded=true]:hover { background:var(--di-color-action-hover); color:var(--di-color-text-on-accent); }
      header button:active,header button[data-pointer-pressed],.header-button.header-button:active,.header-button.header-button[data-pointer-pressed] { background:var(--di-color-surface-control-pressed); }
      .inspect-toggle[aria-pressed=true]:active,.inspect-toggle[aria-pressed=true][data-pointer-pressed],.eyedropper-button[aria-pressed=true]:active,.eyedropper-button[aria-pressed=true][data-pointer-pressed],.settings-button[aria-expanded=true]:active,.settings-button[aria-expanded=true][data-pointer-pressed] { background:var(--di-color-action-pressed); color:var(--di-color-text-on-accent); }
      header button:focus,.header-button.header-button:focus { outline:none; }
      header button:focus-visible,.header-button.header-button:focus-visible,.settings-options button:focus-visible { outline:var(--di-border-hairline-width) solid var(--di-color-action); outline-offset:var(--di-space-inline-tight); }
      .dropdown-surface { pointer-events:auto; border:var(--di-border-hairline-width) solid var(--di-color-border-subtle); border-radius:var(--di-radius-popover); background:var(--di-color-surface-popover); color:var(--di-color-text-primary); box-shadow:var(--di-shadow-floating); }
      .settings-menu { position:fixed; z-index:var(--di-layer-popover); top:var(--di-size-settings-offset-top); right:var(--di-size-settings-offset-right); display:flex; flex-direction:column; gap:var(--di-space-section); width:var(--di-size-settings-width); height:auto; padding:var(--di-space-control-horizontal) var(--di-space-group) var(--di-space-group); }
      .settings-section { display:grid; grid-template-rows:var(--di-size-line-heading) var(--di-size-control); gap:var(--di-space-related); width:var(--di-size-settings-content-width); height:var(--di-size-settings-section-height); flex:none; margin:0; padding:0; }
      .settings-label { display:block; width:var(--di-size-settings-content-width); height:var(--di-size-line-heading); margin:0; padding:0; font:var(--di-font-settings); }
      .settings-options { display:flex; gap:var(--di-space-pixel-alignment); width:var(--di-size-settings-content-width); height:var(--di-size-control); }
      .settings-options button { appearance:none; display:flex; align-items:center; justify-content:center; gap:var(--di-space-related); flex:1 1 0; min-width:0; height:var(--di-size-control); margin:0; padding:0 var(--di-space-related); border:0; border-radius:0; background:transparent; color:var(--di-color-text-primary); font:var(--di-font-control); text-align:center; box-shadow:inset 0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-default); cursor:pointer; }
      .settings-options button:first-child { border-radius:var(--di-radius-control) 0 0 var(--di-radius-control); }
      .settings-options button:last-child { border-radius:0 var(--di-radius-control) var(--di-radius-control) 0; }
      .settings-options button[aria-pressed=true] { background:var(--di-color-action); color:var(--di-color-text-on-accent); box-shadow:none; }
      .settings-options button:hover { background:var(--di-color-surface-control-hover); }
      .settings-options button:active { background:var(--di-color-surface-control-pressed); }
      .settings-options button[aria-pressed=true]:hover { background:var(--di-color-action-hover); }
      .settings-options button[aria-pressed=true]:active { background:var(--di-color-action-pressed); }
      .settings-options button:focus { outline:none; }
      .settings-options button:focus-visible { outline:var(--di-border-hairline-width) solid var(--di-color-action); outline-offset:var(--di-space-inline-tight); }
      header .figma-icon,.settings-menu .figma-icon { max-width:none; max-height:none; margin:0; padding:0; border:0; }
      .inspect-state .figma-icon,.eyedropper-button .figma-icon,.close .figma-icon { width:var(--di-size-icon); height:var(--di-size-icon); }

      .box-model { display:flex; flex-direction:column; gap:var(--di-space-related); margin:var(--di-space-related) 0; padding:var(--di-space-section); background:var(--di-color-surface-popover); border-radius:var(--di-radius-box-layer); }
      .corner-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:var(--di-space-group); height:var(--di-font-size-caption); margin:0; }
      .radius-marker { gap:var(--di-space-related); color:var(--di-color-text-primary); font:var(--di-font-caption); }
      .radius-marker .figma-icon { width:var(--di-size-icon-corner); height:var(--di-size-icon-corner); color:var(--di-color-text-primary); }
      .box-layer { display:grid; grid-template-columns:var(--di-size-box-side-track) minmax(0,1fr) var(--di-size-box-side-track); grid-template-rows:var(--di-size-box-end-track) minmax(var(--di-size-box-content-min-height),auto) var(--di-size-box-end-track); border:var(--di-border-hairline-width) solid; min-width:0; border-radius:var(--di-radius-box-layer); }
      .box-margin { color:var(--di-color-box-margin); border-color:var(--di-color-box-margin); background:linear-gradient(var(--di-color-box-margin-tint),var(--di-color-box-margin-tint)),var(--di-color-box-canvas); }
      .box-stroke { color:var(--di-color-box-border); border-color:var(--di-color-box-border); background:linear-gradient(var(--di-color-box-border-tint),var(--di-color-box-border-tint)),var(--di-color-box-canvas); }
      .box-padding { color:var(--di-color-box-padding); border-color:var(--di-color-box-padding); background:linear-gradient(var(--di-color-box-padding-tint),var(--di-color-box-padding-tint)),var(--di-color-box-canvas); }
      .box-center { min-height:var(--di-size-box-content-min-height); padding:var(--di-space-related); color:var(--di-color-box-content); border:var(--di-border-hairline-width) solid var(--di-color-box-content-border); background:linear-gradient(var(--di-color-box-content-tint),var(--di-color-box-content-tint)),var(--di-color-box-canvas); font:var(--di-font-caption); }
      .box-title { top:var(--di-space-label-offset); left:var(--di-space-tooltip-inset); font:var(--di-font-caption); }
      .box-value { padding:0; font:var(--di-font-caption); }
      .box-measurement { display:inline-flex; align-items:center; justify-content:center; gap:var(--di-space-inline-tight); min-width:0; font:var(--di-font-caption); }
      .box-value .box-unit { font-size:var(--di-font-size-caption); opacity:var(--di-opacity-secondary); }
      .box-left .box-measurement,.box-right .box-measurement { flex-direction:column; gap:0; }
      .box-var { appearance:none; display:inline-block; margin:0; padding:0; border:0; border-radius:0; background:none; color:inherit; opacity:var(--di-opacity-secondary); font:var(--di-font-caption); text-decoration:none; border-bottom:var(--di-border-hairline-width) dashed currentColor; padding-bottom:var(--di-space-pixel-alignment); cursor:help; }
      .box-var:hover,.box-var:focus-visible { opacity:1; }
      .box-tooltip { position:fixed; z-index:var(--di-layer-tooltip); max-width:min(var(--di-size-tooltip-max-width),calc(100vw - var(--di-size-icon))); padding:var(--di-space-group) var(--di-space-section); border:var(--di-border-hairline-width) solid var(--di-color-border-default); border-radius:var(--di-radius-popover); background:var(--di-color-surface-popover); color:var(--di-color-text-primary); box-shadow:var(--di-shadow-floating); pointer-events:none; overflow-wrap:anywhere; }
      .box-tooltip-title { font:var(--di-font-body); }
      .box-tooltip-description { margin-top:var(--di-space-related); color:var(--di-color-text-secondary); font:var(--di-font-tooltip-description); }
      .dimension-values { display:flex; align-items:center; flex-wrap:wrap; gap:var(--di-space-group); }
      .dimension-value { display:inline-flex; align-items:center; gap:var(--di-space-related); }
      .dimension-icon { width:var(--di-size-icon); height:var(--di-size-icon); color:var(--di-color-icon-muted); }
      .screen-size { font:var(--di-font-body); }
      .border-meta { display:block; font:var(--di-font-body); }

      /* Shared table row. The parameter column is 35% of the complete row. */
      .content { display:flex; flex-direction:column; gap:var(--di-space-related); padding:0; }
      .content>* { flex:none; }
      .content>:last-child { flex:1 0 auto; }
      .property-section { width:100%; min-width:0; padding:var(--di-space-related) 0; border-radius:var(--di-radius-section-outer); background:var(--di-color-surface-panel); overflow:hidden; }
      .property-section h3 { height:var(--di-size-line-section-heading); margin:0; padding:var(--di-space-related) var(--di-space-section); color:var(--di-color-text-primary); font:var(--di-font-heading); }
      .property-section h3 .figma-icon { width:var(--di-size-heading-vector-width); height:var(--di-size-line-heading); max-width:none; }
      .property-group,.size-table,.attribute-list { display:block; width:100%; min-width:0; margin:0; padding:0; border:0; border-radius:0; background:transparent; }
      .border-values { display:flex; flex-direction:column; gap:0; }
      .border-component { position:relative; margin:0; padding:0; font:var(--di-font-body); }
      .border-component .token { font:inherit; }
      .border-component>.color-preview { position:absolute; left:calc(0px - var(--di-space-group) - var(--di-size-table-marker) / 2 - var(--di-space-selection-inset) / 2); top:var(--di-space-inline-tight); width:var(--di-space-selection-inset); height:var(--di-space-selection-inset); margin:0; border-radius:var(--di-radius-round); box-shadow:inset 0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-swatch); }

      .table-row { display:grid; grid-template-columns:minmax(0,var(--di-size-table-parameter-limit)) var(--di-size-table-marker) minmax(0,1fr); align-items:start; width:100%; min-width:0; margin:0; padding:0; gap:0; border:0; border-bottom:var(--di-border-hairline-width) solid var(--di-color-border-default); font:var(--di-font-body); }
      .table-row:last-child { border-bottom:0; }
      .basic-properties:has([data-group=Appearance]) .size-table .table-row { border-bottom:var(--di-border-hairline-width) solid var(--di-color-border-default); }
      .table-row>.table-parameter { grid-column:1; grid-row:1; min-width:0; width:100%; max-width:100%; margin:0; padding:var(--di-space-related) var(--di-space-section); color:var(--di-color-text-secondary); font:var(--di-font-body); text-align:start; overflow-wrap:anywhere; white-space:normal; }
      .table-row>.table-marker { grid-column:2; grid-row:1; display:flex; justify-content:center; align-items:flex-start; min-width:0; padding:var(--di-space-related); }
      .table-row>.table-value { grid-column:3; grid-row:1; min-width:0; margin:0; padding:var(--di-space-related) var(--di-space-section) var(--di-space-related) var(--di-space-group); color:var(--di-color-text-primary); font:var(--di-font-body); text-align:start; overflow-wrap:anywhere; white-space:normal; user-select:text; }
      .table-marker .color-preview,.review-suggestion-marker .color-preview { display:block; flex:none; width:var(--di-space-selection-inset); height:var(--di-space-selection-inset); margin:var(--di-space-inline-tight) 0 0; border-radius:var(--di-radius-round); box-shadow:inset 0 0 0 var(--di-space-pixel-alignment) var(--di-color-border-swatch); }
      .table-marker .color-preview:after { border-radius:inherit; }
      .table-row .token { font:var(--di-font-body); text-decoration:none; }
      .table-row .value-stack { width:100%; min-width:0; row-gap:var(--di-space-related); }
      .table-row .value-header { min-width:0; gap:var(--di-space-related); }
      .table-row .token-control { display:flex; flex-wrap:nowrap; align-items:flex-start; min-width:0; max-width:100%; gap:var(--di-space-related); }
      .table-row .token-control>.token { flex:0 1 auto; min-width:0; max-width:100%; }
      .table-row .value-toggle { flex:none; width:var(--di-size-icon); height:var(--di-size-icon); margin-top:var(--di-space-pixel-alignment); }
      .table-row .actual,.table-row .source-note,.table-row .value-chain { margin-top:var(--di-space-related); font:var(--di-font-caption); color:var(--di-color-text-secondary); overflow-wrap:anywhere; }
      .table-parameter.layout-name { text-decoration:none; }
      .table-parameter:has(.layout-property-icon) { display:flex; align-items:flex-start; gap:var(--di-space-group); }
      .layout-property-icon { width:var(--di-size-icon); height:var(--di-size-icon); margin-top:var(--di-space-pixel-alignment); color:var(--di-color-icon-muted); }
      .parameter-text { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2; min-width:0; overflow:hidden; overflow-wrap:anywhere; }
      .table-parameter:has(.override-marker) { display:flex; align-items:flex-start; gap:var(--di-space-related); }
      .table-parameter>.parameter-text { flex:1; }
      .table-parameter>.layout-property-icon,.table-parameter>.override-marker { flex:none; }
      .table-row .table-parameter[data-spacing=gap] { color:var(--di-color-accent-gap); }
      .element-details { padding:var(--di-space-related) 0; border-radius:var(--di-radius-section-outer); }
      .element-details .dom-markup { gap:0; }
      .box-model { margin:0; }


      .panel { background:var(--di-color-surface-panel); border:var(--di-border-panel-width) solid var(--di-color-border-panel); }
      .property-section,.box-model,.element-details,.element-tree { background:var(--di-color-surface-section); border-radius:var(--di-radius-section); }
      .property-section { overflow:hidden; }
      .content>.property-section:last-of-type { border-bottom-left-radius:var(--di-radius-section-outer); border-bottom-right-radius:var(--di-radius-section-outer); }
      .content>:first-child:is(.property-section,.box-model) { border-top-left-radius:var(--di-radius-section-outer); border-top-right-radius:var(--di-radius-section-outer); }
      .panel:has(.element-details:not([hidden]),.element-tree:not([hidden])) .content>:first-child { border-top-left-radius:var(--di-radius-section); border-top-right-radius:var(--di-radius-section); }
      .element-details:not([hidden]),.element-tree:not([hidden]) { border-top-left-radius:var(--di-radius-section-outer); border-top-right-radius:var(--di-radius-section-outer); }
      .table-row { grid-template-columns:minmax(0,var(--table-parameter-width,var(--di-size-table-parameter-limit))) var(--di-size-table-marker) minmax(0,1fr); }
      .table-row .value-stack { display:flex; flex-direction:column; gap:var(--di-space-related); }
      .table-row .value-header { display:flex; width:100%; align-items:flex-start; justify-content:space-between; gap:var(--di-space-related); }
      .table-row .value-header>.token { flex:1 1 auto; min-width:0; }
      .value-actions { display:flex; align-items:flex-start; justify-content:flex-end; gap:var(--di-space-related); flex:none; margin-left:auto; }
      .table-row .value-actions .value-toggle { display:flex; align-items:center; justify-content:center; width:var(--di-size-icon); height:var(--di-size-icon); margin:0; padding:0; border:0; background:transparent; color:var(--di-color-text-secondary); }
      .table-row .value-actions .value-toggle .figma-icon { width:var(--di-size-icon); height:var(--di-size-icon); }
      .table-row .value-actions .value-toggle[aria-expanded=true] { color:var(--di-color-action); }
      .table-row .value-actions .value-toggle:hover { background:transparent; color:var(--di-color-text-hover); }
      .table-row .value-actions .value-toggle[aria-expanded=true]:hover { color:var(--di-color-action-hover); }
      .table-row .value-chain,.table-row .value-descriptions,.table-row .actual,.table-row .source-note { margin:0; color:var(--di-color-text-secondary); font:var(--di-font-caption); overflow-wrap:anywhere; }
      .table-row .value-descriptions { display:flex; flex-direction:column; gap:var(--di-space-related); }
      .table-row .value-chain:not([hidden])+.value-descriptions:not([hidden]) { border-top:var(--di-border-hairline-width) solid var(--di-color-border-description); padding-top:var(--di-space-related); }

      .all-properties { display:block; flex:none; width:100%; margin:0 0 var(--di-space-related); padding:var(--di-space-section); border:0; border-radius:var(--di-radius-section); background:var(--di-color-surface-section); color:var(--di-color-text-primary); font:var(--di-font-body); text-align:start; }
      .all-properties:hover { background:var(--di-color-surface-control-hover); }
      .all-properties[aria-pressed=true] { color:var(--di-color-action); }
      .panel:not(:has(.element-details:not([hidden]),.element-tree:not([hidden]))) .all-properties:not([hidden]) { border-top-left-radius:var(--di-radius-section-outer); border-top-right-radius:var(--di-radius-section-outer); }
      .panel:has(.all-properties:not([hidden])) .content>:first-child { border-top-left-radius:var(--di-radius-section); border-top-right-radius:var(--di-radius-section); }
      .selection-header:empty { display:none; }
      .content>.content-message { margin:0; padding:var(--di-space-section); background:var(--di-color-surface-section); color:var(--di-color-text-secondary); border-radius:var(--di-radius-section-outer); font:var(--di-font-body); text-align:left; }
      .notes-onboarding p { margin:0; padding:var(--di-space-related) var(--di-space-section); font:var(--di-font-body); color:var(--di-color-text-secondary); }
      .content-message>span { font:inherit; }
      .inspect-message-label { white-space:nowrap; }
      .inspect-message-label .figma-icon { display:inline-block; width:1em; height:1em; margin-left:var(--di-space-related); vertical-align:-0.125em; }
      .settings-options button[data-theme-choice]>.figma-icon { flex:none; }
      :host(:lang(ru)) .settings-menu { width:min(var(--di-size-panel-min-width),calc(100vw - var(--di-size-panel-viewport-clearance))); }
      .settings-menu { max-width:calc(100vw - var(--di-space-viewport)); max-height:calc(100vh - var(--di-space-viewport)); overflow:auto; }
      .settings-section,.settings-label,.settings-options { width:100%; min-width:0; }
      .settings-label { height:auto; overflow-wrap:anywhere; }
      .settings-section { height:auto; grid-template-rows:auto minmax(var(--di-size-control),auto); }
      .settings-options { height:auto; min-height:var(--di-size-control); }
      .settings-options button { height:auto; min-height:var(--di-size-control); overflow-wrap:anywhere; }

    </style>
    <div class="eyedropper-popover" role="tooltip" hidden><span class="eyedropper-swatch"></span><span class="eyedropper-name"></span><span class="eyedropper-value"></span></div>
    <div class="box-tooltip" id="box-variable-tooltip" role="tooltip" hidden></div><div class="box-tooltip" id="parameter-name-tooltip" role="tooltip" hidden></div>
    <svg class="measurements" aria-hidden="true"></svg>
    <section class="panel" aria-label="Design Inspect">
      <header><div class="brand"><span class="brand-label" aria-label="/des"></span><button class="inspect-toggle" data-mode="use" aria-label="Stop inspecting" aria-pressed="true"><span class="inspect-label" aria-hidden="true"></span><span class="inspect-state"></span></button></div><div class="tool-modes"><button class="eyedropper-button icon-button" data-eyedropper aria-label="Eyedropper" title="Eyedropper — I" aria-pressed="false"></button><button class="settings-button icon-button" aria-label="Settings" title="Settings" aria-expanded="false" aria-controls="inspector-settings"><span class="settings-icon" aria-hidden="true"></span></button><button class="close icon-button" aria-label="Close inspector"></button></div></header>
      <div class="settings-menu dropdown-surface" id="inspector-settings" role="dialog" aria-label="Units, theme and view" hidden></div>
      <button class="frame-access" hidden>Allow iframe inspection</button>
      <div class="selection-header"></div>
      <button class="all-properties" aria-pressed="false" hidden>Show all properties</button>
      <div class="content" aria-live="polite"></div>
    </section><div class="resize-handle" data-edge="top" role="separator" aria-orientation="horizontal" aria-label="Resize inspector from top" tabindex="0"></div><div class="resize-handle" data-edge="bottom" role="separator" aria-orientation="horizontal" aria-label="Resize inspector from bottom" tabindex="0"></div><div class="resize-handle" data-edge="left" role="separator" aria-orientation="vertical" aria-label="Resize inspector from left" tabindex="0"></div><div class="resize-handle" data-edge="right" role="separator" aria-orientation="vertical" aria-label="Resize inspector from right" tabindex="0"></div><div class="copy-feedback" role="status" aria-live="polite" hidden></div><div class="size-tooltip" id="css-size-help" role="tooltip" hidden>CSS size</div>`;
    root.querySelector(".settings-menu").append(...choices.map(choice=>choiceGroup(...choice)));
  }
  function createPropertyRow(parameter,{attribute=false}={},bindParameterHint){
    const row=document.createElement('div'),label=document.createElement('dt'),marker=document.createElement('span'),value=document.createElement('dd');
    row.className=attribute?'attribute-row table-row':'row table-row';row.dataset.parameter=parameter;
    label.className='table-parameter'+(attribute?' attr-name':'');bindParameterHint(label,parameter);
    const text=document.createElement('span');text.className='parameter-text';text.textContent=parameter;label.append(text);
    marker.className='table-marker';value.className='table-value'+(attribute?' attr-value':'');
    if(attribute){row.setAttribute('role','row');label.setAttribute('role','rowheader');value.setAttribute('role','cell');}
    row.append(label,marker,value);return {row,label,marker,value};
  }
  const shortcuts={
    eyedropper:{label:'Eyedropper',key:'i',code:'KeyI',display:'I'},
    clear:{label:'Clear selection',key:'Escape',display:'Esc'},
    children:{label:'Select children',key:'Enter',mac:'Return'},
    parent:{label:'Select parent',key:'Enter',mac:'Return',shift:true},
    measure:{label:'Measure distance to the selected element',key:'Alt',mac:'⌥ Option'}
  };
  function shortcutOnboarding(shortcutMac){
    const section=document.createElement('section');section.className='property-section shortcut-onboarding';section.setAttribute('aria-label','Inspect mode shortcuts');
    const heading=document.createElement('h3');heading.dataset.i18nKey='Inspect mode shortcuts';heading.textContent=heading.dataset.i18nKey;section.append(heading);
    const list=document.createElement('dl');list.className='property-group shortcut-list';
    for(const {label,key,display,mac,shift} of Object.values(shortcuts)){
      const keys=[...(shift?['Shift']:[]),(shortcutMac&&mac)||display||key];
      const row=document.createElement('div'),text=document.createElement('dt'),value=document.createElement('dd'),tags=document.createElement('span');
      row.className='table-row';text.className='table-parameter';text.dataset.i18nKey=label;text.textContent=label;value.className='table-value';tags.className='shortcut-keys';
      for(const key of keys){if(tags.children.length){const plus=document.createElement('span');plus.textContent='+';tags.append(plus);}const tag=document.createElement('kbd');tag.textContent=key;tags.append(tag);}value.append(tags);row.append(text,value);list.append(row);
    }
    section.append(list);return section;
  }
  function notesOnboarding(){
    const section=document.createElement('section');section.className='property-section notes-onboarding';
    const heading=document.createElement('h3');heading.dataset.i18nKey='Fix notes';heading.textContent='Fix notes';section.append(heading);
    for(const text of [
      'Fix notes describe the changes you want to make to a website in Markdown, so you can share them with an AI agent or developer. Switch to inspect mode, select an element and edit its properties or add a free-form comment. Recording starts automatically.',
      'All changes are collected in one note until you stop recording or start a new one. Click “Show before” to compare the result. Copy or download the note as Markdown.'
    ]){
      const paragraph=document.createElement('p');paragraph.dataset.i18nKey=text;paragraph.textContent=text;section.append(paragraph);
    }
    return section;
  }
  globalThis.designInspectUI={mount,createPropertyRow,shortcutOnboarding,notesOnboarding,shortcuts};
})();
