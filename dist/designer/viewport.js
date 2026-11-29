export const PX_PER_MM = 96 / 25.4;
export const EMPTY_METRICS = {
    originX: 0,
    originY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    zoom: 1,
    width: 0,
    height: 0,
};
export function mmToView(mm, origin, scroll, zoom) {
    return origin - scroll + mm * PX_PER_MM * zoom;
}
export function viewToMm(px, origin, scroll, zoom) {
    return (px - origin + scroll) / (PX_PER_MM * zoom);
}
export function sameMetrics(a, b) {
    return (a.originX === b.originX &&
        a.originY === b.originY &&
        a.scrollLeft === b.scrollLeft &&
        a.scrollTop === b.scrollTop &&
        a.zoom === b.zoom &&
        a.width === b.width &&
        a.height === b.height);
}
export function fitZoom(viewport, page, mode, margin) {
    const marginX = typeof margin === 'number' ? margin : margin.x;
    const marginY = typeof margin === 'number' ? margin : margin.y;
    if (page.width <= 0 || page.height <= 0)
        return 1;
    const byWidth = (viewport.width - marginX * 2) / page.width;
    const byHeight = (viewport.height - marginY * 2) / page.height;
    const raw = mode === 'width' ? byWidth : Math.min(byWidth, byHeight);
    if (!Number.isFinite(raw) || raw <= 0)
        return 1;
    return Math.min(4, Math.max(0.1, Math.floor(raw * 100) / 100));
}
export function scrollForAnchor(mm, pointer, origin, zoom) {
    return Math.max(0, origin + mm * PX_PER_MM * zoom - pointer);
}
export function clampZoom(value) {
    if (!Number.isFinite(value))
        return 1;
    return Math.min(4, Math.max(0.1, Math.round(value * 100) / 100));
}
