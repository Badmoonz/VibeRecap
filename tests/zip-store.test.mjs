import assert from "node:assert/strict";
import test from "node:test";
import { crc32, createZipStore } from "../dist/lib.mjs";

test("ZIP Store preserves UTF-8 filenames, CRC, bytes and central-directory offsets", () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  assert.equal(crc32(encoder.encode("123456789")), 0xcbf43926);

  const entries = [
    { name: "01-hook.png", data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) },
    { name: "02-итоги.txt", data: encoder.encode("Привет, VibeRecap!") },
    { name: "03-empty.txt", data: new Uint8Array() },
  ];
  const zip = createZipStore(entries);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const word = (offset) => view.getUint16(offset, true);
  const long = (offset) => view.getUint32(offset, true);
  const archiveEnd = zip.length - 22;
  assert.equal(long(archiveEnd), 0x06054b50);
  assert.equal(word(archiveEnd + 8), entries.length);
  assert.equal(word(archiveEnd + 10), entries.length);
  const centralStart = long(archiveEnd + 16);
  assert.equal(centralStart + long(archiveEnd + 12), archiveEnd);

  let central = centralStart;
  let localEnd = 0;
  for (const { name, data } of entries) {
    assert.equal(long(central), 0x02014b50);
    assert.equal(word(central + 8), 0x0800);
    assert.equal(word(central + 10), 0);
    assert.equal(long(central + 16), crc32(data));
    assert.equal(long(central + 20), data.length);
    assert.equal(long(central + 24), data.length);
    const centralNameLen = word(central + 28);
    assert.equal(decoder.decode(zip.subarray(central + 46, central + 46 + centralNameLen)), name);
    const local = long(central + 42);
    assert.equal(local, localEnd);
    assert.equal(long(local), 0x04034b50);
    assert.equal(word(local + 6), 0x0800);
    assert.equal(word(local + 8), 0);
    assert.equal(long(local + 14), crc32(data));
    const localNameLen = word(local + 26);
    assert.equal(localNameLen, centralNameLen);
    assert.equal(decoder.decode(zip.subarray(local + 30, local + 30 + localNameLen)), name);
    const dataStart = local + 30 + localNameLen + word(local + 28);
    localEnd = dataStart + data.length;
    assert.deepEqual(zip.subarray(dataStart, localEnd), data);
    central += 46 + centralNameLen + word(central + 30) + word(central + 32);
  }
  assert.equal(localEnd, centralStart);
  assert.equal(central, archiveEnd);
});
