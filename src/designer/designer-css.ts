export const DESIGNER_CSS = `
.dsd-root{display:grid;grid-template-rows:auto 1fr;height:100%;min-height:0;font:13px/1.4 system-ui,sans-serif;color:#1f2328;background:#f6f8fa}
.dsd-root *{box-sizing:border-box}
.dsd-toolbar{display:flex;gap:8px;align-items:center;padding:6px 10px;border-block-end:1px solid #d0d7de;background:#fff;flex-wrap:wrap}
.dsd-toolbar label{display:flex;gap:4px;align-items:center}
.dsd-main{display:grid;grid-template-columns:minmax(180px,240px) 1fr minmax(240px,320px);min-height:0}
.dsd-splitter{background:#d0d7de;cursor:col-resize;touch-action:none}
.dsd-splitter:hover{background:#8c959f}
.dsd-splitter:focus-visible{outline:2px solid #0969da;outline-offset:-2px;background:#0969da}
.dsd-side{display:flex;flex-direction:column;min-height:0;overflow:auto;background:#fff;border-inline-end:1px solid #d0d7de}
.dsd-side.dsd-right{border-inline-end:0;border-inline-start:1px solid #d0d7de}
.dsd-panel{padding:8px;border-block-end:1px solid #d0d7de}
.dsd-panel h2{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#57606a}
.dsd-btn{padding:4px 8px;border:1px solid #d0d7de;border-radius:6px;background:#f6f8fa;color:inherit;font:inherit;cursor:pointer}
.dsd-btn:disabled{opacity:.5;cursor:default}
.dsd-btn:focus-visible,.dsd-row:focus-visible,.dsd-tab:focus-visible,.dsd-frame:focus-visible,iframe:focus-visible,[role=combobox]:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #0969da;outline-offset:1px}
.dsd-tools{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.dsd-tool{touch-action:none}
.dsd-tree{list-style:none;margin:0;padding:0}
.dsd-tree .dsd-tree{padding-inline-start:14px}
.dsd-row{display:flex;gap:6px;align-items:center;padding:2px 4px;border-radius:4px;cursor:default}
.dsd-row[aria-selected=true]{background:#ddf4ff}
.dsd-row.dsd-hidden{opacity:.5}
.dsd-row .dsd-grip{cursor:grab;touch-action:none;color:#57606a}
.dsd-badge{margin-inline-start:auto;padding:0 6px;border-radius:8px;background:#ffebe9;color:#cf222e;font-size:11px}
.dsd-drop-before{box-shadow:inset 0 2px 0 #0969da}
.dsd-drop-after{box-shadow:inset 0 -2px 0 #0969da}
.dsd-drop-inside{box-shadow:inset 0 0 0 2px #0969da}
.dsd-canvas{position:relative;overflow:auto;background:#e6e6e6;min-height:0}
.dsd-stage{position:relative;transform-origin:0 0;width:max-content}
.dsd-stage iframe{display:block;border:0;background:#fff}
.dsd-overlay{position:absolute;inset:0;pointer-events:none}
.dsd-sel{position:absolute;border:2px solid #0969da;background:rgba(9,105,218,.08)}
.dsd-col-band{position:absolute;background:rgba(9,105,218,.06);border-inline:1px dashed #0969da}
.dsd-col-sel{position:absolute;border:2px solid #cf222e;background:rgba(207,34,46,.12)}
.dsd-hover{position:absolute;border:1px dashed #0969da}
.dsd-indicator{position:absolute;background:#0969da;border-radius:1px}
.dsd-guide{position:absolute;background:#d1242f}
.dsd-frame{position:absolute;border:2px solid #0969da;background:rgba(9,105,218,.08);pointer-events:auto;cursor:move;touch-action:none}
.dsd-handle{position:absolute;width:10px;height:10px;margin:-5px;background:#fff;border:2px solid #0969da;pointer-events:auto;touch-action:none}
.dsd-rotate{position:absolute;left:50%;top:-24px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;border:2px solid #0969da;cursor:grab;pointer-events:auto;touch-action:none}
.dsd-move-handle{position:absolute;top:-22px;inset-inline-start:0;padding:0 4px;background:#0969da;color:#fff;border-radius:4px 4px 0 0;font-size:11px;cursor:grab;pointer-events:auto;touch-action:none}
.dsd-expr{display:flex;flex-direction:column;gap:6px;padding:4px;border:1px solid #d0d7de;border-radius:6px;background:#f6f8fa}
.dsd-expr-node{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.dsd-expr-children{flex-basis:100%;padding-inline-start:12px;border-inline-start:2px solid #d0d7de}
.dsd-expr-arg{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-block:2px}
.dsd-path{position:relative}
.dsd-options{position:absolute;z-index:5;inset-inline-start:0;margin:0;padding:2px;list-style:none;max-height:180px;overflow:auto;background:#fff;border:1px solid #d0d7de;border-radius:6px;min-width:220px}
.dsd-options li{padding:2px 6px;cursor:pointer}
.dsd-options li[aria-selected=true]{background:#ddf4ff}
.dsd-warn{color:#7d4e00}
.dsd-preview{padding:4px 6px;background:#fff;border:1px dashed #8c959f;border-radius:6px;font-size:12px}
.dsd-segment-list{margin:0;padding:0;list-style:none}
.dsd-chip{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsd-rule{margin-block:6px;border:1px solid #d0d7de;border-radius:6px}
.dsd-muted{color:#57606a;font-size:11px}
.dsd-column,.dsd-footer-row{margin-block:6px;border:1px solid #d0d7de;border-radius:6px}
.dsd-column[data-selected=true]{border-color:#cf222e;box-shadow:0 0 0 1px #cf222e}
.dsd-footer-cell{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-block:4px}
.dsd-note{padding:4px 8px;background:#fff8c5;border-block-end:1px solid #d4a72c;color:#4d2d00;font-size:12px}
.dsd-tabs{display:flex;border-block-end:1px solid #d0d7de}
.dsd-tab{flex:1;padding:6px;border:0;background:transparent;font:inherit;cursor:pointer;border-block-end:2px solid transparent}
.dsd-tab[aria-selected=true]{border-block-end-color:#0969da;font-weight:600}
.dsd-field{display:grid;grid-template-columns:110px 1fr;gap:6px;align-items:center;margin-block-end:4px}
.dsd-field input,.dsd-field select,.dsd-field textarea{width:100%;font:inherit;padding:2px 4px}
.dsd-field .dsd-error{grid-column:2;color:#cf222e;font-size:11px}
.dsd-json{width:100%;min-height:320px;font:12px/1.4 ui-monospace,monospace}
.dsd-diag{margin:0;padding:0;list-style:none}
.dsd-diag li{padding:2px 0}
.dsd-sev-error{color:#cf222e}
.dsd-sev-warning{color:#9a6700}
.dsd-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.dsd-root *{transition:none!important;animation:none!important}}
`;
