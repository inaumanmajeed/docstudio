import { hashValue, isJsonValue, parseVersion } from '../core/index.js';
import { DEFAULT_MAX_IMAGE_BYTES, matchesMime } from '../render/index.js';
export const STORAGE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export const COMPONENT_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const ASSET_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
];
export const DEFAULT_STORAGE_LIMITS = {
    maxTemplateBytes: 5 * 1024 * 1024,
    maxAssetBytes: DEFAULT_MAX_IMAGE_BYTES,
    maxNotesChars: 1000,
    maxItems: 10_000,
};
export function failure(code, message) {
    return { ok: false, code, message };
}
export function success(value) {
    return { ok: true, value };
}
export function checkId(id) {
    return STORAGE_ID.test(id) ? success(id) : failure('INVALID_ID', 'the identifier is not valid');
}
export function checkComponentName(name) {
    return COMPONENT_NAME.test(name)
        ? success(name)
        : failure('INVALID_ID', 'the component name is not valid');
}
export function checkVersion(version) {
    return parseVersion(version) === undefined
        ? failure('INVALID_ID', 'the version is not valid')
        : success(version);
}
export function sizeOf(value) {
    return new TextEncoder().encode(JSON.stringify(value)).length;
}
export function checkTemplate(value, limits) {
    if (!isJsonValue(value))
        return failure('INVALID_VALUE', 'the value is not JSON');
    if (sizeOf(value) > limits.maxTemplateBytes)
        return failure('TOO_LARGE', 'the value is too large');
    return success(value);
}
export function checkAsset(asset, limits) {
    if (!ASSET_MIME_TYPES.includes(asset.mime)) {
        return failure('INVALID_VALUE', 'the media type is not supported');
    }
    if (asset.bytes.length === 0)
        return failure('INVALID_VALUE', 'the asset is empty');
    if (asset.bytes.length > limits.maxAssetBytes)
        return failure('TOO_LARGE', 'the asset is too large');
    if (!matchesMime(asset.mime, asset.bytes)) {
        return failure('INVALID_VALUE', 'the content does not match the media type');
    }
    return success(asset);
}
export function checkPublish(request, limits) {
    const name = checkComponentName(request.name);
    if (!name.ok)
        return name;
    const version = checkVersion(request.version);
    if (!version.ok)
        return version;
    if (request.notes.length > limits.maxNotesChars) {
        return failure('INVALID_VALUE', 'the notes are too long');
    }
    const template = checkTemplate(request.template, limits);
    if (!template.ok)
        return template;
    const hash = hashValue(template.value);
    if (!hash.ok)
        return failure('INVALID_VALUE', 'the template could not be hashed');
    return success({ template: template.value, hash: hash.hash });
}
