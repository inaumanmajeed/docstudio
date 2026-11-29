export const INSPECTOR_CSS = `
.dsd-insp{padding:0;--ch:28px}
.dsd-insp>.dsd-group{margin-inline:0}
.dsd-insp-head{display:flex;align-items:center;gap:10px;min-height:54px;padding:10px 12px;border-block-end:1px solid var(--l);background:var(--p)}
.dsd-insp-icon{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;background:var(--ao);color:var(--as)}
.dsd-insp-title{display:grid;flex:1 1 96px;min-width:0}
.dsd-insp-title h2{margin:0;font-size:13px;font-weight:600;line-height:1.25;letter-spacing:0;text-transform:none;color:var(--t);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-insp-sub{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;min-width:0}
.dsd-insp-title code{max-width:100%;padding:0;background:none;color:var(--m);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-insp-actions{display:flex;flex:none;gap:2px}
.dsd-insp-head .dsd-chip-tag{flex:none;padding:0 7px;border-radius:999px;background:var(--b);color:var(--m);font-size:11px;font-weight:500;line-height:17px}
.dsd-insp-hint{margin:0;padding:10px 12px;border-block-end:1px solid var(--l);color:var(--m);font-size:12px;line-height:1.4}
.dsd-insp .dsd-group{border-block-end:1px solid var(--l)}
.dsd-insp .dsd-group:last-child{border-block-end:0}
.dsd-insp .dsd-group-head{min-height:36px;padding:0 12px;font-size:12px;font-weight:600;color:var(--t)}
.dsd-insp .dsd-group-head:hover{background:var(--p2)}
.dsd-insp .dsd-group-head .dsd-icon{color:var(--f)}
.dsd-insp .dsd-group-body{display:grid;gap:10px;min-width:0;padding:4px 12px 14px}
.dsd-insp .dsd-group-body[hidden]{display:none}
.dsd-field{display:grid;gap:4px;min-width:0;margin:0}
.dsd-field>label,.dsd-field-label{color:var(--m);font-size:11.5px;font-weight:500;line-height:1.3;overflow-wrap:anywhere}
.dsd-field input:not([type=checkbox]):not([type=color]),.dsd-field select{width:100%;min-width:0;height:var(--ch);min-height:0;padding-block:0}
.dsd-field textarea{width:100%;min-width:0;min-height:56px;padding:6px 8px;resize:vertical}
.dsd-field[data-inline=true]{grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:12px}
.dsd-field[data-inline=true]>label{color:var(--t);font-size:12px}
.dsd-field .dsd-error{color:var(--d);font-size:11.5px;line-height:1.3;grid-column:1/-1}
.dsd-hint-text{color:var(--m);font-size:11px;line-height:1.3}
.dsd-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,112px),1fr));gap:10px 8px;min-width:0}
.dsd-grid>.dsd-field[data-kind=json],.dsd-grid>.dsd-field[data-kind=text],.dsd-grid>.dsd-field[data-kind=color],.dsd-grid>.dsd-field[data-kind=expression],.dsd-grid>.dsd-field[data-kind=align]{grid-column:1/-1}
.dsd-mini{display:flex;align-items:center;min-width:0;height:var(--ch);border:1px solid var(--ls);border-radius:var(--r);background:var(--p)}
.dsd-mini:focus-within{border-color:var(--a);box-shadow:0 0 0 2px var(--ao)}
.dsd-mini[data-invalid=true]{border-color:var(--d)}
.dsd-mini>label{flex:none;width:26px;color:var(--m);font-size:11px;font-weight:600;text-align:center;user-select:none}
.dsd-mini input{height:100%!important;border:0!important;border-radius:0;background:transparent;outline:0!important;box-shadow:none}
.dsd-mini .dsd-unit{flex:1;min-width:0;height:100%}
.dsd-unit{position:relative;display:flex;align-items:center;min-width:0}
.dsd-unit>input{padding-inline-end:26px!important}
.dsd-unit>span{position:absolute;inset-inline-end:8px;color:var(--m);font-size:11px;pointer-events:none}
.dsd-unit[data-invalid=true]>input,.dsd-field input[aria-invalid=true],.dsd-field select[aria-invalid=true],.dsd-field textarea[aria-invalid=true]{border-color:var(--d)}
.dsd-color{display:flex;align-items:center;gap:6px;min-width:0}
.dsd-color[data-invalid=true] input[type=text]{border-color:var(--d)}
.dsd-swatch{flex:none;width:var(--ch)!important;height:var(--ch)!important;min-height:0!important;padding:2px!important;border-radius:var(--r);cursor:pointer}
.dsd-color input[type=text]{flex:1 1 0;min-width:0}
.dsd-switch{appearance:none;position:relative;flex:none;width:30px!important;height:18px!important;min-height:0!important;padding:0!important;border:0!important;border-radius:9px;background:var(--ls);cursor:pointer}
.dsd-switch::after{content:"";position:absolute;top:2px;inset-inline-start:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #1018284d}
.dsd-switch:checked{background:var(--a)}
.dsd-switch:checked::after{inset-inline-start:14px}
.dsd-switch:disabled{opacity:.45;cursor:default}
.dsd-spacing{display:grid;gap:6px;min-width:0}
.dsd-spacing-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.dsd-spacing-head .dsd-ibtn{width:24px;height:24px}
.dsd-insp .dsd-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;width:100%}
.dsd-seg[data-icons=true] .dsd-seg-item{justify-content:center;padding-inline:0}
.dsd-seg[data-icons=true] .dsd-seg-item span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.dsd-insp .dsd-segments,.dsd-insp .dsd-condition{display:grid;gap:8px}
.dsd-insp .dsd-segment-list{display:grid;gap:4px;margin:0;padding:0;list-style:none}
.dsd-insp .dsd-segment-list>li{display:grid;gap:6px;min-width:0}
.dsd-segment-row{display:flex;align-items:center;gap:2px;min-width:0}
.dsd-segment-row .dsd-chip{flex:1 1 0;justify-content:flex-start;min-width:0;text-align:start}
.dsd-segment-row .dsd-ibtn{flex:none;width:26px;height:26px}
.dsd-add-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px}
.dsd-swatch[data-empty=true]{background:repeating-linear-gradient(45deg,#fff 0 4px,#eaecf0 4px 8px)}
.dsd-swatch[data-empty=true]::-webkit-color-swatch{opacity:.0}
@container (max-width:239px){.dsd-insp-head{flex-wrap:wrap}.dsd-insp-actions{flex-basis:100%;justify-content:flex-end}}

.dsd-select{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;min-width:0;height:var(--ch,28px);padding:0 8px;border:1px solid var(--ls);border-radius:var(--r);background:var(--p);color:var(--t);font:inherit;text-align:start;cursor:pointer}
.dsd-select:hover:not(:disabled){border-color:var(--f)}
.dsd-select[aria-expanded=true]{border-color:var(--a);box-shadow:0 0 0 2px var(--ao)}
.dsd-select[aria-invalid=true]{border-color:var(--d)}
.dsd-select:disabled{opacity:.45;cursor:default}
.dsd-select[data-placeholder=true] .dsd-select-value{color:var(--m)}
.dsd-select-value{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-select .dsd-icon{flex:none;color:var(--f)}
.dsd-select-list{position:absolute;z-index:60;overflow-y:auto;padding:4px;border:1px solid var(--l);border-radius:8px;background:var(--p);box-shadow:var(--pp);overscroll-behavior:contain}
.dsd-select-group{padding:6px 8px 2px;color:var(--m);font-size:11px;font-weight:600}
.dsd-select-option{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;padding:4px 8px;border-radius:6px;color:var(--t);cursor:pointer}
.dsd-select-option[data-active=true]{background:var(--b)}
.dsd-select-option[aria-selected=true]{color:var(--as);font-weight:600}
.dsd-select-option .dsd-icon{flex:none;color:var(--a)}
.dsd-select:focus-visible{outline:2px solid var(--a);outline-offset:-1px}

.dsd-tabs{scrollbar-width:none}
.dsd-tabs::-webkit-scrollbar{display:none}

.dsd-btn{min-height:28px;padding:0 10px;border:1px solid var(--ls);border-radius:var(--r);background:var(--p);color:var(--t);font-size:12.5px;font-weight:500;box-shadow:none}
.dsd-btn:hover:not(:disabled){background:var(--p2);border-color:var(--f)}
.dsd-btn:disabled{opacity:.5}
.dsd-btn.dsd-primary:not(:disabled){background:var(--a);border-color:var(--as);color:#fff}
.dsd-btn.dsd-primary:hover:not(:disabled){background:var(--as)}
.dsd-toggle{min-width:30px;padding:0 8px}
.dsd-toggle[data-style=bold]{font-weight:700}
.dsd-toggle[data-style=italic]{font-style:italic;font-family:Georgia,serif}
.dsd-quick-toggles{display:flex;gap:6px}
.dsd-panel:not(.dsd-insp){padding:0 0 16px}
.dsd-panel:not(.dsd-insp)>h2{margin:0;padding:14px 12px 10px;border-block-end:1px solid var(--l);color:var(--t);font-size:13px;font-weight:600;letter-spacing:0;text-transform:none}
.dsd-panel:not(.dsd-insp)>:not(h2):not(.dsd-group){margin-inline:12px}
.dsd-panel:not(.dsd-insp)>h2+*{margin-block-start:12px}
.dsd-panel:not(.dsd-insp)>.dsd-group{margin-inline:0}
.dsd-panel h3{margin:18px 0 8px;color:var(--t);font-size:12px;font-weight:600}
.dsd-panel:not(.dsd-insp)>h3{margin-inline:12px}
.dsd-panel label:not(.dsd-check):not([for]){display:grid;gap:4px;margin-block-end:10px;color:var(--m);font-size:11.5px;font-weight:500}
.dsd-panel label:not([for]) input:not([type=checkbox]),.dsd-panel label:not([for]) textarea{width:100%;min-width:0;color:var(--t);font-size:13px;font-weight:400}
.dsd-panel:not(.dsd-insp) textarea{width:calc(100% - 24px);max-width:100%;box-sizing:border-box;min-height:120px;padding:8px;font:12px/1.5 ui-monospace,monospace}
.dsd-panel:not(.dsd-insp) input:not([type=checkbox]):not([type=color]){height:var(--ch,28px);min-height:0;padding-block:0}
.dsd-panel:not(.dsd-insp) ul{padding-inline-start:18px}
.dsd-panel:not(.dsd-insp)>[role=group],.dsd-panel:not(.dsd-insp)>ul>li{min-width:0}
.dsd-align{display:flex;gap:2px}
.dsd-align .dsd-ibtn{flex:1 1 0;width:auto}
.dsd-mini input:focus-visible{box-shadow:inset 0 0 0 1px var(--a)!important}
`;
