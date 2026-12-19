import { describe, expect, it } from 'vitest';
import { extensionForType, sniffImageType } from './imageType';

/** Builds a byte array with the given prefix, padded to a sniffable length. */
function bytes(...prefix: number[]): Uint8Array {
  const buf = new Uint8Array(32);
  buf.set(prefix);
  return buf;
}

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const GIF = bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);

function webp(): Uint8Array {
  const buf = new Uint8Array(32);
  buf.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  buf.set([0x57, 0x45, 0x42, 0x50], 8); // "WEBP"
  return buf;
}

describe('sniffImageType', () => {
  it('recognises the formats we accept', () => {
    expect(sniffImageType(JPEG)).toBe('image/jpeg');
    expect(sniffImageType(PNG)).toBe('image/png');
    expect(sniffImageType(GIF)).toBe('image/gif');
    expect(sniffImageType(webp())).toBe('image/webp');
  });

  it('rejects SVG, which could carry script into a public bucket', () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(sniffImageType(svg)).toBeNull();
  });

  it('rejects HTML disguised with an image extension', () => {
    const html = new TextEncoder().encode('<!DOCTYPE html><script>alert(1)</script>');
    expect(sniffImageType(html)).toBeNull();
  });

  it('rejects a Windows executable', () => {
    expect(sniffImageType(bytes(0x4d, 0x5a, 0x90, 0x00))).toBeNull();
  });

  it('rejects input too short to identify', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it('ignores a PNG signature that is only partially correct', () => {
    // Right first four bytes, wrong trailer -- must not pass as PNG.
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00))).toBeNull();
  });
});

describe('extensionForType', () => {
  it('maps accepted types to a single stored extension', () => {
    expect(extensionForType('image/jpeg')).toBe('jpg');
    expect(extensionForType('image/png')).toBe('png');
  });

  it('returns null for anything not accepted', () => {
    expect(extensionForType('image/svg+xml')).toBeNull();
    expect(extensionForType(null)).toBeNull();
  });
});
