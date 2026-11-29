export const DOCS_CSS = `
:root{--bg:#fff;--panel:#f8f9fb;--line:#e4e7ec;--ls:#d0d5dd;--t:#1d2433;--m:#667085;--a:#3b5bfd;--as:#2d46d1;--ao:#eef1ff;--ok:#067647;--w:#b54708;--wo:#fffaeb;--d:#d92d20;--do:#fef3f2;--code:#0f172a;--codet:#e2e8f0;--top:56px}
*,*::before,*::after{box-sizing:border-box}
html{scroll-padding-top:calc(var(--top) + 16px)}
body{margin:0;background:var(--bg);color:var(--t);font:16px/1.65 system-ui,sans-serif}
a{color:var(--as);text-underline-offset:2px}
a:focus-visible,button:focus-visible,input:focus-visible,pre:focus-visible,[role=region]:focus-visible,h1:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.dx-skip{position:absolute;left:8px;top:-48px;z-index:100;background:var(--as);color:#fff;padding:8px 12px;border-radius:6px}
.dx-skip:focus{top:8px}
.dx-top{position:sticky;top:0;z-index:40;display:flex;align-items:center;gap:20px;height:var(--top);padding:0 20px;background:#101828;color:#f2f4f7}
.dx-brand{color:#fff;font-weight:700;font-size:17px;text-decoration:none;white-space:nowrap}
.dx-brand span{font-weight:500;color:#d0d5dd}
.dx-sections{display:flex;gap:4px;align-self:stretch}
.dx-sections a{display:flex;align-items:center;padding:0 12px;color:#d0d5dd;text-decoration:none;font-size:14px;font-weight:500;border-block-end:2px solid transparent;border-block-start:2px solid transparent;white-space:nowrap}
.dx-sections a:hover{color:#fff}
.dx-sections a[aria-current=page]{color:#fff;border-block-end-color:#8098f9}
.dx-back{margin-inline-start:auto;color:#d0d5dd;font-size:14px;white-space:nowrap;text-decoration:none;border:1px solid #475467;border-radius:6px;padding:5px 12px}
.dx-back:hover{background:#1d2939;color:#fff}
.dx-menu{display:none;background:none;border:1px solid #475467;color:#fff;border-radius:6px;padding:5px 10px;font:inherit;font-size:14px}
.dx-search{position:relative;flex:1;max-width:420px;min-width:160px}
.dx-search input{width:100%;height:34px;padding:0 30px 0 12px;border-radius:8px;border:1px solid #475467;background:#1d2939;color:#fff;font:inherit;font-size:14px}
.dx-search input::placeholder{color:#98a2b3}
.dx-clear{position:absolute;right:6px;top:5px;width:24px;height:24px;border:0;background:none;color:#98a2b3;cursor:pointer;font:inherit}
.dx-results{position:absolute;top:42px;left:0;right:0;max-height:70vh;overflow:auto;background:#fff;color:var(--t);border:1px solid var(--ls);border-radius:10px;box-shadow:0 12px 28px -6px #10182838;padding:6px}
.dx-hit{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:6px;cursor:pointer}
.dx-hit.dx-active{background:var(--ao)}
.dx-hit-path{font-size:12px;color:#475467}
.dx-hit-snippet{font-size:13px;color:#475467}
.dx-results mark{background:#fef0c7;color:var(--t);border-radius:2px}
.dx-empty{margin:0;padding:12px;color:var(--m);font-size:14px}
.dx-body{display:grid;grid-template-columns:280px minmax(0,1fr);min-height:calc(100vh - var(--top))}
.dx-side{border-inline-end:1px solid var(--line);background:var(--panel)}
.dx-nav{position:sticky;top:var(--top);max-height:calc(100vh - var(--top));overflow:auto;padding:20px 12px 40px 14px}
.dx-nav h2{margin:0 0 10px 8px;font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--m)}
.dx-group{margin:0 0 2px}
.dx-group button{display:flex;align-items:center;gap:4px;width:100%;padding:6px 8px 6px 4px;border:0;background:none;font:inherit;font-weight:600;font-size:13.5px;color:var(--t);text-align:start;cursor:pointer;border-radius:6px}
.dx-group button:hover{background:#eceff4}
.dx-chev{flex:none;color:#98a2b3;transform:rotate(0)}
.dx-group button[aria-expanded=true] .dx-chev{transform:rotate(90deg);color:var(--m)}
.dx-group ul{list-style:none;margin:2px 0 8px 11px;padding:0 0 0 10px;border-inline-start:1px solid var(--ls)}
.dx-group li{position:relative}
.dx-group li a{position:relative;display:block;padding:5px 10px;border-radius:6px;font-size:13.5px;line-height:1.4;color:#475467;text-decoration:none}
.dx-group li a:hover{background:#eceff4;color:var(--t)}
.dx-group li a[aria-current=page]{background:var(--as);color:#fff;font-weight:600}
.dx-main{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:40px;padding:32px 40px 80px;max-width:1180px;width:100%}
.dx-content{min-width:0;max-width:780px}
.dx-crumbs ol{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0 0 16px;padding:0;font-size:13px;color:var(--m)}
.dx-crumbs li+li::before{content:"/";margin-inline-end:6px;color:var(--ls)}
.dx-crumbs a{color:var(--m);text-decoration:none}
.dx-crumbs a:hover{text-decoration:underline}
.dx-article h1{margin:0 0 8px;font-size:34px;line-height:1.2;letter-spacing:-.01em}
.dx-lead{margin:0 0 28px;font-size:18px;color:var(--m)}
.dx-article h2{margin:40px 0 12px;font-size:24px;line-height:1.3;padding-top:8px;border-top:1px solid var(--line)}
.dx-article h3{margin:28px 0 8px;font-size:18px}
.dx-article h4{margin:20px 0 6px;font-size:15px}
.dx-article p,.dx-article li{max-width:72ch}
.dx-article li{margin:4px 0}
.dx-anchor{margin-inline-start:8px;color:var(--m);text-decoration:none;font-weight:400;opacity:0}
h2:hover .dx-anchor,h3:hover .dx-anchor,h4:hover .dx-anchor,.dx-anchor:focus{opacity:1}
code{font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f2f4f7;border:1px solid var(--line);border-radius:4px;padding:1px 5px}
.dx-code{margin:16px 0;border-radius:10px;overflow:hidden;background:var(--code)}
.dx-code figcaption{display:flex;justify-content:space-between;align-items:center;padding:6px 12px;background:#1e293b;color:#94a3b8;font-size:12px}
.dx-code button{background:#334155;border:0;color:#e2e8f0;border-radius:5px;padding:2px 10px;font:inherit;font-size:12px;cursor:pointer}
.dx-code pre{margin:0;padding:14px 16px;overflow:auto;color:var(--codet);font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace}
.dx-code code{background:none;border:0;padding:0;color:inherit}
.dx-t-keyword{color:#c4b5fd}.dx-t-string{color:#86efac}.dx-t-number{color:#fdba74}.dx-t-type{color:#7dd3fc}.dx-t-prop{color:#93c5fd}.dx-t-punct{color:#94a3b8}
.dx-table{margin:16px 0;overflow:auto;border:1px solid var(--line);border-radius:10px}
.dx-table table{width:100%;border-collapse:collapse;font-size:14px}
.dx-table th,.dx-table td{padding:9px 12px;text-align:start;vertical-align:top;border-bottom:1px solid var(--line)}
.dx-table th{background:var(--panel);font-weight:600;white-space:nowrap}
.dx-table tr:last-child td{border-bottom:0}
.dx-callout{margin:18px 0;padding:12px 16px;border-radius:10px;border:1px solid var(--line);background:var(--panel)}
.dx-callout>strong{display:block;margin-bottom:4px;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
.dx-callout p{margin:4px 0}
.dx-note{border-color:var(--a);background:var(--ao)}
.dx-tip{border-color:var(--ok);background:#ecfdf3}
.dx-warning{border-color:var(--w);background:var(--wo)}
.dx-danger{border-color:var(--d);background:var(--do)}
.dx-steps{list-style:none;counter-reset:step;margin:20px 0;padding:0}
.dx-steps>li{position:relative;counter-increment:step;margin:0 0 16px;padding-inline-start:44px;min-height:32px}
.dx-steps>li::before{content:counter(step);position:absolute;inset-inline-start:0;top:0;width:30px;height:30px;border-radius:50%;background:var(--as);color:#fff;display:grid;place-items:center;font-weight:600;font-size:14px}
.dx-steps p{margin:0 0 6px}
blockquote{margin:16px 0;padding:8px 16px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--m)}
.dx-article img{max-width:100%;border-radius:8px;border:1px solid var(--line)}
.dx-toc{position:sticky;top:calc(var(--top) + 24px);align-self:start;font-size:13px}
.dx-toc h2{margin:0 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--m)}
.dx-toc ul{list-style:none;margin:0;padding:0}
.dx-toc a{display:block;padding:3px 12px;color:var(--m);text-decoration:none;line-height:1.4}
.dx-toc .dx-l3 a{padding-inline-start:24px}
.dx-toc a:hover{color:var(--t)}
.dx-toc a[aria-current=location]{color:var(--as);background:var(--ao);border-radius:6px;font-weight:600}
.dx-pn{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:56px}
.dx-pn a{display:flex;flex-direction:column;gap:2px;padding:14px 16px;border:1px solid var(--ls);border-radius:10px;text-decoration:none;color:var(--t);font-weight:600}
.dx-pn a:hover{border-color:var(--a);background:var(--ao)}
.dx-pn a span{font-size:12px;font-weight:500;color:var(--m);text-transform:uppercase;letter-spacing:.05em}
.dx-next{text-align:end}
.dx-muted{color:var(--m)}
.dx-broken{color:var(--d)}
.dx-symbol{margin:24px 0;padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:#fff}
.dx-symbol h3{display:flex;align-items:center;gap:10px;margin:0 0 6px;font-size:17px}
.dx-symbol h3 code{background:none;border:0;padding:0;font-size:16px;font-weight:700}
.dx-kind{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;padding:2px 8px;border-radius:999px;background:var(--panel);color:var(--m);border:1px solid var(--line)}
.dx-kind-function{background:var(--ao);color:var(--as);border-color:#c7d0fe}
.dx-count{font-size:13px;font-weight:500;color:var(--m)}
.dx-returns,.dx-errors{margin:6px 0;font-size:14px}
.dx-symbol details{margin:8px 0}
.dx-symbol summary{cursor:pointer;font-size:14px;font-weight:600;color:var(--as)}
.dx-uimap{margin:20px 0}
.dx-uimap-stage{position:relative;width:100%;border:1px solid var(--ls);border-radius:10px;overflow:hidden;background:var(--panel)}
.dx-uimap-stage img{display:block;width:100%;height:100%;border:0;border-radius:0}
.dx-uimap-region{position:absolute;border:2px solid #f04438;border-radius:4px;background:#f0443814;text-decoration:none}
.dx-uimap-region span{position:absolute;top:-1px;left:-1px;min-width:22px;height:22px;padding:0 5px;display:grid;place-items:center;border-radius:0 0 6px 0;background:#b42318;color:#fff;font-size:12px;font-weight:700}
.dx-uimap-region.dx-active{background:#f0443833}
.dx-uimap figcaption ol{columns:2;gap:24px;margin:12px 0 0;padding-inline-start:24px;font-size:14px}
.dx-uimap figcaption li.dx-active a{font-weight:700}
.dx-sec-m{display:none}
.dx-scrim{position:fixed;inset:var(--top) 0 0;z-index:30;background:#10182859}
@media (max-width:1180px){.dx-main{grid-template-columns:minmax(0,1fr)}.dx-toc{display:none}}
@media (max-width:900px){
.dx-menu{display:inline-block}
.dx-sections{display:none}
.dx-top{gap:10px;padding:0 12px}
.dx-search{min-width:0}
.dx-back{display:none}
.dx-body{grid-template-columns:minmax(0,1fr)}
.dx-side{position:fixed;z-index:35;top:var(--top);bottom:0;left:0;width:min(86vw,320px);transform:translateX(-102%);overflow:auto;box-shadow:0 12px 28px -6px #10182838}
.dx-side.dx-open{transform:none;visibility:visible}
.dx-side:not(.dx-open){visibility:hidden}
.dx-main{padding:20px 16px 60px}
.dx-article h1{font-size:28px}
.dx-uimap figcaption ol{columns:1}
.dx-sec-m{display:flex;flex-direction:column;gap:2px;padding:12px 12px 4px 16px;border-bottom:1px solid var(--line)}
.dx-sec-m a{padding:8px 10px;border-radius:6px;text-decoration:none;color:var(--t);font-weight:600;font-size:14px}
.dx-sec-m a[aria-current=page]{background:var(--ao);color:var(--as)}
.dx-pn{grid-template-columns:1fr}
}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
`;
