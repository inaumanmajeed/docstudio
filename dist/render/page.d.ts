export interface PageBox {
    readonly width: number;
    readonly height: number;
    readonly margins: readonly [number, number, number, number];
    readonly background: string | undefined;
}
export declare function pageBoxOf(page: Readonly<Record<string, unknown>>): PageBox;
export declare function pageRule(box: PageBox, reservedTop: number, reservedBottom: number, boxes: string): string;
export declare function screenCss(box: PageBox): string;
export declare function printColorCss(box: PageBox): string;
export declare const FRAME_CSS = ".ds-frame{width:100%;border-collapse:collapse}.ds-frame>thead{display:table-header-group}.ds-frame>tfoot{display:table-footer-group}.ds-frame>thead>tr>td,.ds-frame>tbody>tr>td,.ds-frame>tfoot>tr>td{padding:0}";
export declare function marginBoxes(header: string | undefined, footer: string | undefined): string;
export declare const TEMPLATE_BASE_CSS = "*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0}p{margin:0}.ds-tpl{width:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}";
