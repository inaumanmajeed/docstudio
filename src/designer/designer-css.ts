import { INSPECTOR_CSS } from './inspector-css.js';

const TOKENS = `
.dsd-root{--b:#f2f4f7;--p:#fff;--p2:#f8f9fb;--l:#e4e7ec;--ls:#d0d5dd;--t:#1d2433;--m:#667085;--f:#98a2b3;--a:#3b5bfd;--as:#2d46d1;--ao:#eef1ff;--al:#c7d0fe;--d:#d92d20;--do:#fef3f2;--w:#b54708;--wo:#fffaeb;--k:#067647;--ko:#ecfdf3;--r:6px;--sh:0 1px 2px #1018280f,0 1px 3px #1018281a;--pp:0 12px 28px -6px #10182838,0 2px 6px #10182814}
`;

const BASE = `
.dsd-root{overflow:hidden;display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr);height:100%;min-height:0;~l;font:13px/1.45 system-ui,sans-serif;~t;~g;}
.dsd-root *{box-sizing:border-box}
.dsd-root h2,.dsd-root h3{margin:0}
.dsd-root code{font:12px ui-monospace,monospace;~g;padding:1px 5px;border-radius:4px;~t}
.dsd-icon{flex:none;display:block}
.dsd-root input,.dsd-root select,.dsd-root textarea{font:inherit;color:inherit;~b;border:1px solid var(--ls);~r;padding:4px 8px;min-height:28px;}
.dsd-root input[type=checkbox],.dsd-root input[type=radio]{min-height:0;accent-color:var(--a)}
.dsd-root select{appearance:none;padding-inline-end:26px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23667085' stroke-width='2'%3E%3Cpath d='M3.5 6 8 10.5 12.5 6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-size:12px;background-position:right 8px center}
.dsd-root [aria-invalid=true]{border-color:var(--d)}
.dsd-btn:focus-visible,.dsd-ibtn:focus-visible,.dsd-seg-item:focus-visible,.dsd-row:focus-visible,.dsd-tab:focus-visible,.dsd-group-head:focus-visible,.dsd-frame:focus-visible,iframe:focus-visible,[role=combobox]:focus-visible,.dsd-root input:focus-visible,.dsd-root select:focus-visible,.dsd-root textarea:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.dsd-root input:focus-visible,.dsd-root select:focus-visible,.dsd-root textarea:focus-visible{outline-offset:-1px;border-color:var(--a)}
.dsd-btn{~f;~a;~q;gap:6px;min-height:28px;padding:3px 10px;border:1px solid var(--ls);~r;~b;~t;font:inherit;~w;~u;box-shadow:0 1px 0 #1018280a;}
.dsd-btn:hover:not(:disabled){~h;border-color:var(--f)}
.dsd-btn:disabled{opacity:.45;cursor:default;box-shadow:none}
.dsd-btn[aria-pressed=true]{~o;border-color:var(--al);color:var(--as)}
.dsd-ibtn{~l;flex:none;display:inline-grid;place-items:center;width:28px;height:28px;padding:0;border:0;~r;background:transparent;~c;~u;}
.dsd-ibtn:hover:not(:disabled){~g;~t}
.dsd-ibtn:disabled{opacity:.35;cursor:default}
.dsd-ibtn[aria-pressed=true]{~o;color:var(--as)}
`;

const SHELL = `
.dsd-top{~l;z-index:5}
.dsd-toolbar{~d;gap:6px;~a;min-height:46px;padding:0 12px;~e;~b;~x}
.dsd-tgroup{~d;flex:none;gap:6px;~a}
.dsd-sep{width:1px;height:20px;margin-inline:6px;background:var(--l)}
.dsd-spacer{flex:1}
.dsd-zoom{width:76px;min-height:28px;padding-block:2px;text-align:start}
.dsd-seg{~f;gap:1px;padding:2px;~B;border-radius:8px;~g}
.dsd-seg-item{~f;~a;gap:5px;padding:3px 10px;border:0;border-radius:6px;background:transparent;~c;font:inherit;~w;~u}
.dsd-seg-item[aria-checked=true]{~b;~t;box-shadow:var(--sh)}
.dsd-status{~f;~a;gap:6px;padding:2px 10px;border-radius:999px;background:var(--ko);color:var(--k);~s;~w}
.dsd-status::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.dsd-status[data-state=unsaved]{background:var(--wo);color:var(--w)}
.dsd-main{~l;display:grid;min-height:0}
.dsd-main[data-start=closed]>.dsd-side:not(.dsd-right),.dsd-main[data-end=closed]>.dsd-right,.dsd-main[data-start=closed]>.dsd-splitter:nth-child(2),.dsd-main[data-end=closed]>.dsd-splitter:nth-child(4){visibility:hidden;~v}
.dsd-splitter{background:linear-gradient(var(--l),var(--l)) center/1px 100% no-repeat;cursor:col-resize;~y}
.dsd-splitter:focus-visible{outline:2px solid var(--a);outline-offset:-2px;background-color:var(--ao)}
.dsd-side{~d;~k;min-height:0;min-width:0;overflow:auto;~b;container-type:inline-size;~l}
.dsd-side:not(.dsd-right){overflow:auto}
.dsd-toolbox,.dsd-layers{flex:none}
.dsd-layers{border-block-end:0}
.dsd-toolbox>.dsd-group>.dsd-group-head,.dsd-layers>.dsd-group>.dsd-group-head{~t;~m;~z;text-transform:uppercase;letter-spacing:.07em}
.dsd-layers>.dsd-group>.dsd-group-body{padding-inline:6px}
.dsd-fill{flex:1 1 auto;min-height:0;~d;~k}
.dsd-fill .dsd-json{flex:1 1 auto;min-height:160px;resize:none;width:auto;align-self:stretch}
.dsd-fill>.dsd-group[data-open=true]:first-child{flex:1 1 auto;min-height:0;~d;~k}
.dsd-fill>.dsd-group[data-open=true]:first-child>.dsd-group-body{flex:1 1 auto;min-height:0;~d;~k}
.dsd-root .dsd-panel .dsd-group-body textarea{width:100%;margin-inline:0}
.dsd-fill .dsd-empty{flex:1;~q}
.dsd-scrim{~p;inset:0;z-index:15;background:#10182859}
.dsd-panel{padding:12px;~e}
.dsd-panel h2{margin:0 0 10px;~z;~m;text-transform:uppercase;letter-spacing:.07em;~c}
.dsd-panel h3{margin:14px 0 8px;~s;~m;~t}
.dsd-tabs{~d;gap:2px;padding:6px 8px 0;~e;flex:none;overflow-x:auto}
.dsd-tab{~f;flex:1 1 auto;~q;~a;gap:6px;padding:7px 6px;border:0;border-block-end:2px solid transparent;background:transparent;~c;font:inherit;~w;~n;~u;border-radius:6px 6px 0 0}
.dsd-tab[aria-selected=true]{~t;border-block-end-color:var(--a)}
.dsd-note{padding:6px 12px;background:var(--wo);color:var(--w);~s}
.dsd-cond{display:inline-grid;place-items:center;color:var(--w);flex:none}
.dsd-ghost{~f;~a;gap:8px;height:32px;padding:0 12px;border:1px solid var(--a);~r;~b;color:var(--as);~w;box-shadow:var(--pp);cursor:grabbing;~n}
.dsd-dragging,.dsd-dragging *{cursor:grabbing!important;user-select:none}
.dsd-canvas[data-drop=refused]{box-shadow:inset 0 0 0 2px #fda29b;cursor:not-allowed}
.dsd-drop-hint{position:sticky;bottom:12px;inset-inline:0;margin:0 auto;width:max-content;max-width:90%;padding:6px 12px;border-radius:999px;background:#101828;color:#fff;~s;~w;z-index:6;~j}
.dsd-sr,.dsd-live,.dsd-group-body>div>h3:first-child,.dsd-group-body>h3:first-child,.dsd-group-body>section>h3:first-child{~p;width:1px;height:1px;~v;clip:rect(0 0 0 0);margin:0;~n}
.dsd-empty{~d;~k;~a;gap:6px;padding:28px 16px;~c;text-align:center;~s}
.dsd-empty strong{~t;font-size:13px}
.dsd-muted{~c;~z}
.dsd-warn{color:var(--w)}
@media (pointer:coarse){.dsd-ibtn{width:36px;height:36px}.dsd-btn,.dsd-tool,.dsd-tab,.dsd-row{min-height:40px}.dsd-handle{width:16px;height:16px;margin:-8px}.dsd-root input,.dsd-root select{min-height:36px}}
@media (max-width:700px){.dsd-toolbar{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-inline:max(8px,env(safe-area-inset-left))}.dsd-toolbar>*{flex:none}.dsd-spacer{flex:0 0 4px}}
@media (max-width:900px){
.dsd-status{font-size:0;padding:5px 7px;gap:0}
.dsd-seg-item span{display:none}
.dsd-seg-item{padding:3px 8px}
.dsd-toolbar{gap:4px;padding:0 8px}
.dsd-sep{margin-inline:2px}
.dsd-main{grid-template-columns:minmax(0,1fr)!important}
.dsd-main .dsd-splitter{display:none}
.dsd-side{~p;z-index:20;top:0;bottom:0;width:min(88vw,340px);box-shadow:var(--pp);inset-inline-start:0;border-inline-end:1px solid var(--l)}
.dsd-side.dsd-right{inset-inline-start:auto;inset-inline-end:0;border-inline-end:0;border-inline-start:1px solid var(--l)}
.dsd-main[data-start=closed] .dsd-side:not(.dsd-right),.dsd-main[data-end=closed] .dsd-right{display:none}
.dsd-workspace{grid-column:1}
}
`;

const SCROLL = `
@supports not selector(::-webkit-scrollbar){.dsd-root *{scrollbar-width:thin;scrollbar-color:#98a2b3 transparent}}
.dsd-root ::-webkit-scrollbar{width:5px;height:5px}
.dsd-root ::-webkit-scrollbar-track{background:transparent}
.dsd-root ::-webkit-scrollbar-thumb{background:#98a2b3;border-radius:3px}
.dsd-root ::-webkit-scrollbar-corner{background:transparent}
`;

const TOOLS = `
.dsd-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:4px}
.dsd-tool{justify-content:flex-start;gap:8px;padding:0 10px;height:32px;~s;~n;~y;box-shadow:none;border-color:var(--l)}
.dsd-tool .dsd-icon{~c;}
.dsd-tool:hover:not(:disabled){border-color:var(--al);~o}
.dsd-tree{~i;margin:0;padding:0}
.dsd-tree .dsd-tree{margin-inline-start:6px;padding-inline-start:3px;border-inline-start:1px solid var(--l)}
.dsd-row{~l;~d;gap:6px;~a;min-height:28px;padding:2px 4px 2px 6px;~r;~t;cursor:default;border:1px solid transparent}
.dsd-row[aria-selected=true]{~o;border-color:var(--al)}
.dsd-row.dsd-hidden{color:var(--f)}
.dsd-row[data-region]{~c}
.dsd-row .dsd-grip{display:grid;place-items:center;cursor:grab;~y;color:var(--f)}
.dsd-row-icon{~c;display:grid;place-items:center}
.dsd-row[aria-selected=true] .dsd-row-icon{color:var(--a)}
.dsd-row-name{flex:1;min-width:0;~v;text-overflow:ellipsis;~n}
.dsd-row-act{width:24px;height:24px}
.dsd-toolbox .dsd-group .dsd-group:last-child,.dsd-layers .dsd-region-group,.dsd-layers>.dsd-group,.dsd-side .dsd-layers{border-block-end:0}
.dsd-region-head{padding:6px 4px;~z;text-transform:uppercase;letter-spacing:.06em;border-radius:var(--r)}
.dsd-region-head[aria-pressed=true]{~o;color:var(--as)}
.dsd-region-group>.dsd-group-body{padding:0 0 6px}
.dsd-badge{margin-inline-start:auto;padding:0 6px;border-radius:9px;background:var(--do);color:var(--d);~z;~m;line-height:16px}
.dsd-drop-before{box-shadow:inset 0 2px 0 var(--a)}
.dsd-drop-after{box-shadow:inset 0 -2px 0 var(--a)}
.dsd-drop-inside{box-shadow:inset 0 0 0 2px var(--a);~o}
`;

const CANVAS = `
.dsd-workspace{display:grid;grid-template:22px minmax(0,1fr)/22px minmax(0,1fr);min-width:0;min-height:0;direction:ltr;~b}
.dsd-ruler-corner{~h;border-inline-end:1px solid var(--l);~e}
.dsd-ruler{display:block;~h;~v;font:10px system-ui,sans-serif;~c;user-select:none}
.dsd-ruler-x{~e}
.dsd-ruler-y{border-inline-end:1px solid var(--l)}
.dsd-ruler-page{fill:#fff}
.dsd-ruler-range{fill:#3b5bfd2e}
.dsd-ruler-marker{stroke:#f04438;stroke-width:1;shape-rendering:crispEdges}
.dsd-ruler-marker-label{fill:#fff;font-size:10px;~m}
.dsd-ruler-ticks{stroke:var(--f);stroke-width:1;fill:none;shape-rendering:crispEdges}
.dsd-ruler-label{fill:var(--m);font-size:10px}
.dsd-root[dir=rtl] .dsd-canvas{direction:rtl}
.dsd-canvas{~l;scrollbar-gutter:stable;min-height:0;padding:28px 8px 64px;background-color:#e8eaef;}
.dsd-canvas>div{margin-inline:auto}
.dsd-canvas>.dsd-note{margin:-28px -8px 20px;position:sticky;top:-28px;z-index:3}
.dsd-stage{~l;transform-origin:0 0;width:max-content}
.dsd-stage>div:first-child{filter:drop-shadow(0 4px 12px #1018283d);background:#fff}
.dsd-stage iframe{display:block;border:0;background:transparent}
.dsd-overlay{~p;inset:0;~j}
.dsd-sel{~p;border:1.5px solid var(--a);background:#3b5bfd12}
.dsd-hover{~p;border:1px dashed var(--a);background:#3b5bfd0a}
.dsd-col-band{~p;background:#3b5bfd0f;border-inline:1px dashed var(--a)}
.dsd-col-sel{~p;border:2px solid var(--d);background:#d92d201a}
.dsd-indicator{~p;background:var(--a);border-radius:2px;box-shadow:0 0 0 2px #3b5bfd40}
.dsd-guide{~p;background:#f04438;box-shadow:0 0 0 .5px #f0443859;~j;z-index:3}
.dsd-frame{~p;border:1.5px solid var(--a);background:#3b5bfd12;pointer-events:auto;cursor:move;~y}
.dsd-handle{~p;width:9px;height:9px;margin:-4.5px;background:#fff;border:1.5px solid var(--a);border-radius:2px;pointer-events:auto;~y}
.dsd-rotate{~p;left:50%;top:-26px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;border:1.5px solid var(--a);cursor:grab;pointer-events:auto;~y}
.dsd-bind-pop{position:fixed;z-index:30;width:260px;max-height:300px;~d;~k;~b;border:1px solid var(--ls);border-radius:8px;box-shadow:var(--pp);~v}
.dsd-bind-pop h3{margin:0;padding:8px 10px;~z;~m;~c;text-transform:uppercase;letter-spacing:.06em;~e}
.dsd-bind-pop ul{margin:0;padding:4px;~i;overflow:auto}
.dsd-bind-pop li button{~d;~a;gap:8px;width:100%;padding:5px 8px;border:0;border-radius:5px;background:transparent;~t;font:inherit;~s;text-align:start;~u}
.dsd-bind-pop li button:hover,.dsd-bind-pop li button:focus-visible{~o}
.dsd-bind-pop li span{margin-inline-start:auto;~c}
.dsd-bind-pop p{margin:0;padding:10px;~c;~s}
.dsd-move-handle{~p;top:-21px;inset-inline-start:-1px;padding:1px 7px;background:var(--a);color:#fff;border-radius:4px 4px 0 0;~z;~w;cursor:grab;pointer-events:auto;~y;~n}
.dsd-canvas-empty{~p;inset:0;~d;~q;align-items:flex-start;padding-top:120px;~j;z-index:2}
.dsd-canvas-empty .dsd-empty{padding:22px 28px;~b;border:1px dashed var(--ls);border-radius:10px;box-shadow:var(--sh)}
`;

const FORMS = `
.dsd-panel table{width:100%;border-collapse:collapse;~s}
.dsd-panel th,.dsd-panel td{padding:4px 6px;text-align:start;~e}
.dsd-panel textarea{width:100%}
.dsd-panel>label,.dsd-group-body>label,[data-testid=publish-form]>label{~d;~k;gap:4px;margin-block-end:8px;~c;~s}
.dsd-panel>label input,.dsd-panel>label select,.dsd-panel>label textarea,.dsd-group-body>label input,.dsd-group-body>label textarea,[data-testid=publish-form]>label input,[data-testid=publish-form]>label select,[data-testid=publish-form]>label textarea{width:100%}
.dsd-btnrow{~d;gap:6px;~x;~a;margin-block:8px}
.dsd-btnrow>.dsd-btn{height:30px;min-height:30px;padding-block:0;margin:0!important;~a;~q}
.dsd-primary:not(:disabled){background:var(--a);border-color:var(--as);color:#fff}
.dsd-primary:hover:not(:disabled){background:var(--as);border-color:var(--as);color:#fff}
.dsd-primary:disabled{background:var(--p2);color:var(--m)}
.dsd-alert,.dsd-error[role=alert],div.dsd-error{margin-block:8px;padding:8px 10px;border:1px solid #fda29b;~r;background:var(--do);color:var(--d);~s}
.dsd-paths{~i;margin:6px 0;padding:0!important;~d;~k;gap:2px}
.dsd-diag .dsd-btn{min-height:20px;padding:0 8px;~z;text-transform:capitalize}
.dsd-diag-path{flex-basis:100%;~c;overflow-wrap:anywhere}
.dsd-library{~i;margin:8px 0;padding:0!important;~d;~k;gap:8px}
.dsd-pins{~i;margin:8px 0 0;padding:0}
.dsd-pins>li{padding-block:10px}
.dsd-pins>li+li{border-block-start:1px solid var(--l)}
.dsd-pins>li:first-child{padding-block-start:0}
.dsd-pin-actions{~d;justify-content:space-between;gap:6px;~x;margin-block:6px}
.dsd-pin-actions>.dsd-btn{flex:1 1 auto;min-height:30px;padding-inline:8px;~q}
.dsd-range{~d;~a;gap:10px;min-height:28px}
.dsd-root .dsd-range input[type=range]{appearance:none;flex:1 1 auto;min-width:0;height:4px!important;min-height:4px!important;padding:0!important;border:0!important;border-radius:2px;cursor:pointer}
.dsd-range input[type=range]::-webkit-slider-runnable-track{height:4px;background:transparent}
.dsd-range input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;~b;border:2px solid var(--a);box-shadow:var(--sh)}
.dsd-range input[type=range]::-moz-range-track{height:4px;background:transparent}
.dsd-range input[type=range]::-moz-range-thumb{width:12px;height:12px;border-radius:50%;~b;border:2px solid var(--a);box-shadow:var(--sh)}
.dsd-range input[type=range]:focus-visible{outline:2px solid var(--al);outline-offset:6px}
.dsd-range input[type=range]:disabled{opacity:.45;cursor:default}
.dsd-range output{min-width:34px;text-align:end;~t;~s}
.dsd-tooltip{position:fixed;z-index:40;width:max-content;max-width:260px;padding:5px 9px;border-radius:6px;background:#101828;color:#fff;font-size:12px;line-height:1.35;font-weight:500;box-shadow:var(--pp);pointer-events:none;transform:translateX(-50%);overflow-wrap:anywhere}
.dsd-tooltip[data-above=true]{transform:translate(-50%,-100%)}
.dsd-action{height:30px;min-height:30px;padding-inline:12px}
.dsd-modal{position:fixed;inset:0;z-index:35;~d;~q;align-items:center;padding:24px;background:#10182873}
.dsd-modal-card{~d;~k;width:min(1000px,100%);height:min(94vh,100%);~b;border-radius:12px;box-shadow:var(--pp);~v}
.dsd-modal-head{~d;~a;gap:12px;padding:10px 16px;~e;flex:none}
.dsd-modal-head h2{~z;~m;~c;text-transform:uppercase;letter-spacing:.07em;margin:0}
.dsd-modal-slot{flex:1 1 auto;min-height:0;~d}
.dsd-modal-frame{flex:1 1 auto;min-height:0;width:100%;border:0;background:#e6e6e6}
.dsd-modal .dsd-alert{margin:12px 16px 0;flex:none;max-height:40%;overflow:auto}
@media (max-width:700px){.dsd-modal{padding:0}.dsd-modal-card{height:100%;border-radius:0}}
.dsd-suggest{~d;~x;~a;gap:4px;margin-block-end:8px}
.dsd-chip-btn{min-height:24px;padding:0 8px;~s}
.dsd-library>li{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:end;padding:10px;~B;border-radius:8px;~b}
.dsd-library>li>strong,.dsd-library>li>p,.dsd-library>li>ul{grid-column:1/-1;margin:0}
.dsd-root .dsd-library>li>label{~d;~k;gap:4px;margin:0!important;~c;~s;min-width:0}
.dsd-library>li>.dsd-btn,.dsd-library>li .dsd-select{height:30px;min-height:30px;box-sizing:border-box}
.dsd-versions{~i;padding:0!important;~d;~k;gap:2px;~s;~c}
.dsd-versions li{~d;gap:8px;~a;justify-content:space-between}
.dsd-panel>.dsd-group{margin-inline:-12px}
.dsd-toolbox>.dsd-group{border-block-end:0}
.dsd-toolbox>.dsd-group .dsd-group-body{padding-block-start:0}
.dsd-toolbox .dsd-group-body{padding-inline:8px}
.dsd-panel>.dsd-group:last-child{border-block-end:0}
.dsd-group-body[hidden]{display:none}
.dsd-group{~e}
.dsd-group-head{~d;~a;gap:6px;width:100%;padding:9px 12px;border:0;background:transparent;~t;font:inherit;~s;~m;text-align:start;~u}
.dsd-group-head .dsd-icon{~c}
.dsd-group-body{padding:2px 12px 12px}
.dsd-json{width:100%;min-height:320px;font:12px/1.5 ui-monospace,monospace;resize:vertical;~h}
.dsd-diag{margin:0;padding:0;~i;~d;~k;gap:6px}
.dsd-diag li{~d;~x;gap:4px 8px;~a;padding:8px 10px;~B;~r;~h;~s}
.dsd-diag .dsd-sev-error{border-color:var(--d);background:var(--do)}
.dsd-diag .dsd-sev-warning{border-color:var(--w);background:var(--wo)}
.dsd-sev-error{color:var(--d)}
.dsd-sev-warning{color:var(--w)}
.dsd-expr{~d;~k;gap:6px;padding:8px;~B;~r;~h}
.dsd-expr-node{~d;~x;gap:6px;~a}
.dsd-expr-children{flex-basis:100%;padding-inline-start:12px;border-inline-start:2px solid var(--ls)}
.dsd-expr-arg{~d;~x;gap:6px;~a;margin-block:2px}
.dsd-path{~l}
.dsd-options{~p;z-index:25;inset-inline-start:0;margin:4px 0 0;padding:4px;~i;max-height:200px;overflow:auto;~b;border:1px solid var(--ls);border-radius:8px;box-shadow:var(--pp);min-width:240px}
.dsd-options li{padding:5px 8px;border-radius:5px;~u}
.dsd-options li[aria-selected=true]{~o}
.dsd-preview{padding:6px 8px;~b;border:1px dashed var(--ls);~r;~s}
.dsd-segment-list{margin:0;padding:0;~i;~d;~k;gap:6px}
.dsd-chip{max-width:100%;~v;text-overflow:ellipsis;~n}
.dsd-rule,.dsd-column,.dsd-footer-row{margin-block:8px;padding:8px;~B;border-radius:8px;~b}
.dsd-column[data-selected=true]{border-color:var(--d);box-shadow:0 0 0 1px var(--d)}
.dsd-footer-cell{~d;~x;gap:6px;~a;margin-block:6px}
.dsd-table-designer label:not(.dsd-check){display:grid;gap:4px;margin-block-end:8px;color:var(--m)}
.dsd-table-designer label select,.dsd-table-designer label input:not([type=checkbox]){width:100%}
.dsd-table-designer .dsd-column,.dsd-table-designer .dsd-brow{display:grid;gap:8px;min-width:0;margin-inline:0}
.dsd-table-designer legend{padding:0 4px;font-weight:600;color:var(--t)}
.dsd-check{display:flex;align-items:center;gap:6px;color:var(--t)}
.dsd-trio{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px}
.dsd-trio label{margin:0}
.dsd-column-actions,.dsd-brow-tools{display:flex;flex-wrap:wrap;gap:4px}
.dsd-column-actions .dsd-btn,.dsd-brow-tools .dsd-btn{min-height:24px;padding:0 8px;font-size:12px}
.dsd-more{border-top:1px solid var(--l);padding-top:6px}
.dsd-more>summary{cursor:pointer;color:var(--m);font-weight:600;padding:4px 0}
.dsd-more[open]>summary{margin-block-end:8px}
.dsd-quick{display:grid;gap:8px}
.dsd-quick-toggles{display:flex;gap:16px}
.dsd-quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
.dsd-quick-grid .dsd-field{margin:0}
.dsd-setup{display:grid;gap:12px}
.dsd-setup-size{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end}
.dsd-setup-size .dsd-field{margin:0;min-width:0}
.dsd-setup-size input{width:100%;min-width:0}
.dsd-setup-size .dsd-btn{grid-column:1/-1}
.dsd-templates{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.dsd-template{display:grid;justify-items:center;gap:4px;padding:8px 4px;border:1px solid var(--l);border-radius:8px;background:var(--p);color:var(--t);font:inherit;font-size:12px;cursor:pointer}
.dsd-template:hover:not(:disabled){border-color:var(--al);background:var(--ao)}
.dsd-template:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.dsd-brows{display:grid;gap:8px;margin-block-end:8px}
.dsd-brow{padding:8px;border:1px solid var(--l);border-radius:8px}
.dsd-brow-cells{display:grid;gap:6px;overflow-x:auto}
.dsd-bcell{display:grid;gap:3px;min-width:0}
.dsd-bcell label{margin:0;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsd-bcell input{width:100%;min-width:0}
.dsd-bcell-format{min-height:22px;padding:0 6px;font-size:11px}
.dsd-bcell-calc{min-height:28px}
.dsd-cellpanel{display:grid;gap:8px;padding:8px;border-radius:8px;background:var(--p2)}
.dsd-hint{margin:0 0 8px;color:var(--m)}
`;

const SHORT: Readonly<Record<string, string>> = {
  a: 'align-items:center',
  c: 'color:var(--m)',
  p: 'position:absolute',
  s: 'font-size:12px',
  t: 'color:var(--t)',
  b: 'background:var(--p)',
  w: 'font-weight:500',
  g: 'background:var(--b)',
  r: 'border-radius:var(--r)',
  h: 'background:var(--p2)',
  e: 'border-block-end:1px solid var(--l)',
  k: 'flex-direction:column',
  z: 'font-size:11px',
  n: 'white-space:nowrap',
  l: 'position:relative',
  x: 'flex-wrap:wrap',
  o: 'background:var(--ao)',
  v: 'overflow:hidden',
  y: 'touch-action:none',
  i: 'list-style:none',
  f: 'display:inline-flex',
  d: 'display:flex',
  q: 'justify-content:center',
  u: 'cursor:pointer',
  m: 'font-weight:600',
  j: 'pointer-events:none',
  B: 'border:1px solid var(--l)',
};

export const DESIGNER_CSS =
  `${TOKENS}${BASE}${SCROLL}${SHELL}${TOOLS}${CANVAS}${FORMS}${INSPECTOR_CSS}`.replace(
    /~(\w)/g,
    (match, key: string) => SHORT[key] ?? match,
  );
