const TOKENS = `
.dsd-root{--bg:#f2f4f7;--panel:#fff;--panel-2:#f8f9fb;--line:#e4e7ec;--line-strong:#d0d5dd;--text:#1d2433;--muted:#667085;--faint:#98a2b3;--accent:#3b5bfd;--accent-strong:#2d46d1;--accent-soft:#eef1ff;--accent-line:#c7d0fe;--danger:#d92d20;--danger-soft:#fef3f2;--warn:#b54708;--warn-soft:#fffaeb;--ok:#067647;--ok-soft:#ecfdf3;--r:6px;--shadow:0 1px 2px rgba(16,24,40,.06),0 1px 3px rgba(16,24,40,.1);--pop:0 12px 28px -6px rgba(16,24,40,.22),0 2px 6px rgba(16,24,40,.08)}
`;

const BASE = `
.dsd-root{display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%;min-height:0;position:relative;font:13px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased}
.dsd-root *{box-sizing:border-box}
.dsd-root h2,.dsd-root h3{margin:0}
.dsd-root code{font:12px ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--bg);padding:1px 5px;border-radius:4px;color:var(--text)}
.dsd-icon{flex:none;display:block}
.dsd-root input,.dsd-root select,.dsd-root textarea{font:inherit;color:inherit;background:var(--panel);border:1px solid var(--line-strong);border-radius:var(--r);padding:4px 8px;min-height:28px;transition:border-color .12s,box-shadow .12s}
.dsd-root input:hover,.dsd-root select:hover,.dsd-root textarea:hover{border-color:var(--faint)}
.dsd-root input:disabled,.dsd-root select:disabled,.dsd-root textarea:disabled{background:var(--bg);color:var(--faint);cursor:not-allowed}
.dsd-root input[type=checkbox],.dsd-root input[type=radio]{min-height:0;accent-color:var(--accent)}
.dsd-root select{appearance:none;padding-inline-end:26px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 16 16' fill='none' stroke='%23667085' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 6 8 10.5 12.5 6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center}
.dsd-root[dir=rtl] select{background-position:left 8px center}
.dsd-root [aria-invalid=true]{border-color:var(--danger)}
.dsd-btn:focus-visible,.dsd-ibtn:focus-visible,.dsd-seg-item:focus-visible,.dsd-row:focus-visible,.dsd-tab:focus-visible,.dsd-group-head:focus-visible,.dsd-frame:focus-visible,iframe:focus-visible,[role=combobox]:focus-visible,.dsd-root input:focus-visible,.dsd-root select:focus-visible,.dsd-root textarea:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.dsd-root input:focus-visible,.dsd-root select:focus-visible,.dsd-root textarea:focus-visible{outline-offset:-1px;border-color:var(--accent)}
.dsd-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:3px 10px;border:1px solid var(--line-strong);border-radius:var(--r);background:var(--panel);color:var(--text);font:inherit;font-weight:500;cursor:pointer;box-shadow:0 1px 0 rgba(16,24,40,.04);transition:background .12s,border-color .12s,box-shadow .12s}
.dsd-btn:hover:not(:disabled){background:var(--panel-2);border-color:var(--faint)}
.dsd-btn:active:not(:disabled){background:var(--bg)}
.dsd-btn:disabled{opacity:.45;cursor:default;box-shadow:none}
.dsd-btn[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent-line);color:var(--accent-strong)}
.dsd-ibtn{position:relative;display:inline-grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--r);background:transparent;color:var(--muted);cursor:pointer;transition:background .12s,color .12s}
.dsd-ibtn:hover:not(:disabled){background:var(--bg);color:var(--text)}
.dsd-ibtn:disabled{opacity:.35;cursor:default}
.dsd-ibtn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent-strong)}
.dsd-ibtn[data-tone=danger]:hover:not(:disabled){background:var(--danger-soft);color:var(--danger)}
[data-tip]{position:relative}
[data-tip]::after{content:attr(data-tip);position:absolute;z-index:30;top:calc(100% + 6px);left:50%;transform:translateX(-50%);padding:3px 8px;border-radius:5px;background:#101828;color:#fff;font-size:11px;font-weight:500;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .1s .35s}
[data-tip]:hover::after,[data-tip]:focus-visible::after{opacity:1}
[data-tip]:disabled::after,.dsd-seg-item::after{display:none}
`;

const SHELL = `
.dsd-top{position:relative;z-index:5}
.dsd-toolbar{display:flex;gap:6px;align-items:center;min-height:46px;padding:0 12px;border-block-end:1px solid var(--line);background:var(--panel);flex-wrap:wrap}
.dsd-tgroup{display:flex;gap:2px;align-items:center}
.dsd-sep{width:1px;height:20px;margin-inline:6px;background:var(--line)}
.dsd-spacer{flex:1}
.dsd-zoom{width:76px;min-height:28px;padding-block:2px;text-align:start}
.dsd-seg{display:inline-flex;gap:1px;padding:2px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.dsd-seg-item{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border:0;border-radius:6px;background:transparent;color:var(--muted);font:inherit;font-weight:500;cursor:pointer}
.dsd-seg-item:hover{color:var(--text)}
.dsd-seg-item[aria-checked=true]{background:var(--panel);color:var(--text);box-shadow:var(--shadow)}
.dsd-status{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:999px;background:var(--ok-soft);color:var(--ok);font-size:12px;font-weight:500}
.dsd-status::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.dsd-status[data-state=unsaved]{background:var(--warn-soft);color:var(--warn)}
.dsd-main{position:relative;display:grid;grid-template-columns:minmax(180px,260px) 1fr minmax(260px,340px);min-height:0}
.dsd-main[data-start=closed]>.dsd-side:not(.dsd-right),.dsd-main[data-end=closed]>.dsd-right,.dsd-main[data-start=closed]>.dsd-splitter:nth-child(2),.dsd-main[data-end=closed]>.dsd-splitter:nth-child(4){visibility:hidden;overflow:hidden}
.dsd-splitter{background:linear-gradient(var(--line),var(--line)) center/1px 100% no-repeat;cursor:col-resize;touch-action:none;transition:background-color .12s}
.dsd-splitter:hover{background-color:var(--accent-soft)}
.dsd-splitter:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;background-color:var(--accent-soft)}
.dsd-side{display:flex;flex-direction:column;min-height:0;min-width:0;overflow:auto;background:var(--panel)}
.dsd-panel{padding:12px;border-block-end:1px solid var(--line)}
.dsd-panel h2{margin:0 0 10px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--muted)}
.dsd-panel h3{margin:14px 0 8px;font-size:12px;font-weight:600;color:var(--text)}
.dsd-tabs{display:flex;gap:2px;padding:6px 8px 0;border-block-end:1px solid var(--line);flex:none;overflow-x:auto}
.dsd-tab{display:inline-flex;flex:1 1 auto;justify-content:center;align-items:center;gap:6px;padding:7px 6px;border:0;border-block-end:2px solid transparent;background:transparent;color:var(--muted);font:inherit;font-weight:500;white-space:nowrap;cursor:pointer;border-radius:6px 6px 0 0}
.dsd-tab:hover{color:var(--text);background:var(--panel-2)}
.dsd-tab[aria-selected=true]{color:var(--text);border-block-end-color:var(--accent)}
.dsd-pill{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--danger);color:#fff;font-size:11px;font-weight:600}
.dsd-statusbar{display:flex;gap:16px;align-items:center;min-height:26px;padding:0 12px;border-block-start:1px solid var(--line);background:var(--panel);color:var(--muted);font-size:11px}
.dsd-statusbar span{display:inline-flex;gap:4px;align-items:center}
.dsd-note{padding:6px 12px;background:var(--warn-soft);border-block-end:1px solid #fedf89;color:#7a2e0e;font-size:12px}
.dsd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.dsd-cond{display:inline-grid;place-items:center;color:var(--warn);flex:none}
.dsd-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.dsd-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:28px 16px;color:var(--muted);text-align:center;font-size:12px}
.dsd-empty strong{color:var(--text);font-size:13px}
.dsd-muted{color:var(--muted);font-size:11px}
.dsd-warn{color:var(--warn)}
@media (max-width:900px){
.dsd-main{grid-template-columns:minmax(0,1fr)!important}
.dsd-main .dsd-splitter{display:none}
.dsd-side{position:absolute;z-index:20;top:0;bottom:0;width:min(88vw,340px);box-shadow:var(--pop);inset-inline-start:0;border-inline-end:1px solid var(--line)}
.dsd-side.dsd-right{inset-inline-start:auto;inset-inline-end:0;border-inline-end:0;border-inline-start:1px solid var(--line)}
.dsd-main[data-start=closed] .dsd-side:not(.dsd-right),.dsd-main[data-end=closed] .dsd-right{display:none}
.dsd-workspace{grid-column:1}
}
`;

const TOOLS = `
.dsd-cat{margin:8px 0 4px;font-size:11px;font-weight:600;color:var(--muted)}
.dsd-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:4px}
.dsd-tool{justify-content:flex-start;gap:8px;padding:0 10px;height:32px;font-size:12px;white-space:nowrap;touch-action:none;box-shadow:none;border-color:var(--line)}
.dsd-tool .dsd-icon{color:var(--muted);transition:color .12s}
.dsd-tool:hover:not(:disabled){border-color:var(--accent-line);background:var(--accent-soft)}
.dsd-tool:hover:not(:disabled) .dsd-icon{color:var(--accent)}
.dsd-tool:active:not(:disabled){cursor:grabbing}
.dsd-tree{list-style:none;margin:0;padding:0}
.dsd-tree .dsd-tree{margin-inline-start:11px;padding-inline-start:6px;border-inline-start:1px solid var(--line)}
.dsd-row{position:relative;display:flex;gap:6px;align-items:center;min-height:28px;padding:2px 4px 2px 6px;border-radius:var(--r);color:var(--text);cursor:default;border:1px solid transparent}
.dsd-row:hover{background:var(--bg)}
.dsd-row[aria-selected=true]{background:var(--accent-soft);border-color:var(--accent-line)}
.dsd-row.dsd-hidden{color:var(--faint)}
.dsd-row[data-region]{color:var(--muted)}
.dsd-row .dsd-grip{display:grid;place-items:center;cursor:grab;touch-action:none;color:var(--faint);opacity:0}
.dsd-row:hover .dsd-grip,.dsd-row:focus-within .dsd-grip{opacity:1}
.dsd-row-icon{color:var(--muted);display:grid;place-items:center}
.dsd-row[aria-selected=true] .dsd-row-icon{color:var(--accent)}
.dsd-row-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-row-act{opacity:0;width:24px;height:24px}
.dsd-row:hover .dsd-row-act,.dsd-row:focus-within .dsd-row-act,.dsd-row-act[aria-pressed=true]{opacity:1}
.dsd-region{display:flex;align-items:center;gap:6px;margin:10px 0 4px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.dsd-badge{margin-inline-start:auto;padding:0 6px;border-radius:9px;background:var(--danger-soft);color:var(--danger);font-size:11px;font-weight:600;line-height:16px}
.dsd-drop-before{box-shadow:inset 0 2px 0 var(--accent)}
.dsd-drop-after{box-shadow:inset 0 -2px 0 var(--accent)}
.dsd-drop-inside{box-shadow:inset 0 0 0 2px var(--accent);background:var(--accent-soft)}
`;

const CANVAS = `
.dsd-workspace{display:grid;grid-template:22px minmax(0,1fr)/22px minmax(0,1fr);min-width:0;min-height:0;direction:ltr;background:var(--panel)}
.dsd-ruler-corner{background:var(--panel-2);border-inline-end:1px solid var(--line);border-block-end:1px solid var(--line)}
.dsd-ruler{display:block;background:var(--panel-2);overflow:hidden;font:10px ui-sans-serif,system-ui,sans-serif;color:var(--muted);user-select:none}
.dsd-ruler-x{border-block-end:1px solid var(--line)}
.dsd-ruler-y{border-inline-end:1px solid var(--line)}
.dsd-ruler-page{fill:#fff}
.dsd-ruler-range{fill:rgba(59,91,253,.18)}
.dsd-ruler-ticks{stroke:var(--faint);stroke-width:1;fill:none;shape-rendering:crispEdges}
.dsd-ruler-label{fill:var(--muted);font-size:10px}
.dsd-root[dir=rtl] .dsd-canvas{direction:rtl}
.dsd-readout{position:absolute;top:calc(100% + 8px);inset-inline-start:0;padding:2px 8px;border-radius:4px;background:#101828;color:#fff;font:11px ui-monospace,monospace;white-space:nowrap;pointer-events:none;z-index:4}
.dsd-canvas{position:relative;overflow:auto;min-height:0;padding:28px 8px 64px;background-color:#e8eaef;background-image:radial-gradient(#cbd0da 1px,transparent 1px);background-size:18px 18px}
.dsd-canvas>div:not(.dsd-note):not(.dsd-canvas-empty){margin-inline:auto}
.dsd-canvas>.dsd-note{margin:-28px -8px 20px;position:sticky;top:-28px;z-index:3}
.dsd-stage{position:relative;transform-origin:0 0;width:max-content}
.dsd-stage>div:first-child{filter:drop-shadow(0 8px 18px rgba(16,24,40,.2)) drop-shadow(0 1px 3px rgba(16,24,40,.18))}
.dsd-stage iframe{display:block;border:0;background:transparent}
.dsd-overlay{position:absolute;inset:0;pointer-events:none}
.dsd-sel{position:absolute;border:1.5px solid var(--accent);background:rgba(59,91,253,.07)}
.dsd-hover{position:absolute;border:1px dashed var(--accent);background:rgba(59,91,253,.04)}
.dsd-col-band{position:absolute;background:rgba(59,91,253,.06);border-inline:1px dashed var(--accent)}
.dsd-col-sel{position:absolute;border:2px solid var(--danger);background:rgba(217,45,32,.1)}
.dsd-indicator{position:absolute;background:var(--accent);border-radius:2px;box-shadow:0 0 0 2px rgba(59,91,253,.25)}
.dsd-guide{position:absolute;background:#f04438;box-shadow:0 0 0 .5px rgba(240,68,56,.35);pointer-events:none;z-index:3}
.dsd-frame{position:absolute;border:1.5px solid var(--accent);background:rgba(59,91,253,.07);pointer-events:auto;cursor:move;touch-action:none}
.dsd-handle{position:absolute;width:9px;height:9px;margin:-4.5px;background:#fff;border:1.5px solid var(--accent);border-radius:2px;pointer-events:auto;touch-action:none}
.dsd-rotate{position:absolute;left:50%;top:-26px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;border:1.5px solid var(--accent);cursor:grab;pointer-events:auto;touch-action:none}
.dsd-move-handle{position:absolute;top:-21px;inset-inline-start:-1px;padding:1px 7px;background:var(--accent);color:#fff;border-radius:4px 4px 0 0;font-size:11px;font-weight:500;cursor:grab;pointer-events:auto;touch-action:none;white-space:nowrap}
.dsd-canvas-empty{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.dsd-canvas-empty .dsd-empty{padding:22px 28px;background:var(--panel);border:1px dashed var(--line-strong);border-radius:10px;box-shadow:var(--shadow)}
`;

const FORMS = `
.dsd-panel ul:not(.dsd-tree):not(.dsd-options):not(.dsd-diag):not(.dsd-segment-list){margin:4px 0;padding-inline-start:18px}
.dsd-panel table{width:100%;border-collapse:collapse;font-size:12px}
.dsd-panel th,.dsd-panel td{padding:4px 6px;text-align:start;border-block-end:1px solid var(--line);vertical-align:top}
.dsd-panel th{color:var(--muted);font-weight:500}
.dsd-panel textarea{width:100%}
.dsd-panel>label{display:flex;flex-direction:column;gap:4px;margin-block-end:8px;color:var(--muted);font-size:12px}
.dsd-panel>label input,.dsd-panel>label select,.dsd-panel>label textarea{width:100%}
.dsd-btnrow{display:flex;gap:6px;flex-wrap:wrap;margin-block:8px}
.dsd-primary:not(:disabled){background:var(--accent);border-color:var(--accent-strong);color:#fff}
.dsd-primary:hover:not(:disabled){background:var(--accent-strong);border-color:var(--accent-strong)}
.dsd-alert,.dsd-error[role=alert],div.dsd-error{margin-block:8px;padding:8px 10px;border:1px solid #fda29b;border-radius:var(--r);background:var(--danger-soft);color:var(--danger);font-size:12px}
.dsd-alert p{margin:0 0 6px}
.dsd-paths{list-style:none;margin:6px 0;padding:0!important;display:flex;flex-direction:column;gap:2px}
.dsd-paths li{display:flex;gap:8px;align-items:baseline;justify-content:space-between;padding:2px 0}
.dsd-table th[scope=row]{width:34%;color:var(--text);font-weight:500}
.dsd-diag li{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.dsd-diag .dsd-btn{min-height:20px;padding:0 8px;font-size:11px;text-transform:capitalize}
.dsd-diag-path{flex-basis:100%;color:var(--muted);overflow-wrap:anywhere}
.dsd-library{list-style:none;margin:8px 0;padding:0!important;display:flex;flex-direction:column;gap:8px}
.dsd-library>li{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}
.dsd-library>li>strong{flex:1 1 100%;font-size:13px}
.dsd-library>li>p,.dsd-library>li>ul{flex:1 1 100%;margin:0}
.dsd-library label{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:12px}
.dsd-versions{list-style:none;padding:0!important;display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--muted)}
.dsd-versions li{display:flex;gap:8px;align-items:center;justify-content:space-between}
.dsd-group{border-block-end:1px solid var(--line)}
.dsd-group-head{display:flex;align-items:center;gap:6px;width:100%;padding:9px 12px;border:0;background:transparent;color:var(--text);font:inherit;font-size:12px;font-weight:600;text-align:start;cursor:pointer}
.dsd-group-head:hover{background:var(--panel-2)}
.dsd-group-head .dsd-icon{color:var(--muted)}
.dsd-group-body{padding:2px 12px 12px}
.dsd-count{margin-inline-start:auto;padding:0 6px;border-radius:9px;background:var(--bg);color:var(--muted);font-size:11px;font-weight:500}
.dsd-field{display:grid;grid-template-columns:minmax(72px,104px) minmax(0,1fr);gap:6px 10px;align-items:center;margin-block-end:6px}
.dsd-field>span:first-child,.dsd-field>label{color:var(--muted);font-size:12px}
.dsd-field input,.dsd-field select,.dsd-field textarea{width:100%}
.dsd-field .dsd-error{grid-column:2;color:var(--danger);font-size:11px}
.dsd-identity{display:flex;align-items:center;gap:8px;padding:12px;border-block-end:1px solid var(--line);background:var(--panel-2)}
.dsd-identity strong{font-size:13px}
.dsd-panel>.dsd-identity{margin:-12px -12px 0}
.dsd-panel>.dsd-chip-tag{margin-inline-start:auto;padding:0 8px;border-radius:999px;background:var(--bg);color:var(--muted);font-size:11px;font-weight:500;line-height:18px}
.dsd-chip-tag[data-position=fixed]{background:var(--accent-soft);color:var(--accent-strong)}
.dsd-actions{margin:0 -12px 8px}
.dsd-actions{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;border-block-end:1px solid var(--line)}
.dsd-json{width:100%;min-height:320px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;resize:vertical;background:var(--panel-2)}
.dsd-diag{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.dsd-diag li{padding:8px 10px;border:1px solid var(--line);border-radius:var(--r);background:var(--panel-2);font-size:12px;border-inline-start-width:3px}
.dsd-sev-error{color:var(--danger)}
.dsd-sev-warning{color:var(--warn)}
.dsd-diag li:has(.dsd-sev-error){border-inline-start-color:var(--danger);background:var(--danger-soft)}
.dsd-diag li:has(.dsd-sev-warning){border-inline-start-color:#f79009;background:var(--warn-soft)}
.dsd-expr{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--line);border-radius:var(--r);background:var(--panel-2)}
.dsd-expr-node{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.dsd-expr-children{flex-basis:100%;padding-inline-start:12px;border-inline-start:2px solid var(--line-strong)}
.dsd-expr-arg{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-block:2px}
.dsd-path{position:relative}
.dsd-options{position:absolute;z-index:25;inset-inline-start:0;margin:4px 0 0;padding:4px;list-style:none;max-height:200px;overflow:auto;background:var(--panel);border:1px solid var(--line-strong);border-radius:8px;box-shadow:var(--pop);min-width:240px}
.dsd-options li{padding:5px 8px;border-radius:5px;cursor:pointer}
.dsd-options li[aria-selected=true]{background:var(--accent-soft)}
.dsd-preview{padding:6px 8px;background:var(--panel);border:1px dashed var(--line-strong);border-radius:var(--r);font-size:12px}
.dsd-segment-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.dsd-chip{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-rule,.dsd-column,.dsd-footer-row{margin-block:8px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}
.dsd-column[data-selected=true]{border-color:var(--danger);box-shadow:0 0 0 1px var(--danger)}
.dsd-footer-cell{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-block:6px}
.dsd-library,.dsd-instance,.dsd-versions,.dsd-pins,.dsd-table-designer,.dsd-repeater,.dsd-format,.dsd-condition{display:block}
@media (prefers-reduced-motion:reduce){.dsd-root *{transition:none!important;animation:none!important}}
`;

export const DESIGNER_CSS = `${TOKENS}${BASE}${SHELL}${TOOLS}${CANVAS}${FORMS}`;
