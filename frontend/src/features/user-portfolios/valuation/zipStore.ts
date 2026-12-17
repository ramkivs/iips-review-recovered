/**
 * A minimal, dependency-free ZIP writer (store method — entries are not deflated).
 *
 * WHY HAND-ROLLED
 *
 *   The XLSX export must be a real `.xlsx` (an OPC package: a ZIP of OOXML parts). The
 *   alternative — adding a spreadsheet or archive dependency — was evaluated and
 *   rejected for this change: this writer keeps the dependency surface at zero, makes the
 *   output byte-deterministic for a given input (no library timestamps, no compression
 *   variability), and stores only what the format requires. Stored (uncompressed) entries
 *   are valid ZIP and accepted by Excel, LibreOffice and every ZIP reader; the files here
 *   are small text XML, so compression buys nothing that matters.
 *
 * SAFETY / CORRECTNESS
 *
 *   - CRC-32 is computed per entry and written in both the local header and the central
 *     directory, so a reader can verify integrity exactly as with a deflated archive.
 *   - Entry names are fixed by this module's callers (static OOXML part names); nothing
 *     user-derived ever becomes an entry name, so an archive can never contain a path.
 *   - Deterministic: entry order is caller order; DOS timestamps come from the caller's
 *     explicit modification time (the valuation evaluation instant), never the clock.
 */

/** One archive entry: a fixed part name and its UTF-8 bytes. */
export interface ZipEntry {
  readonly name: string;
  readonly data: Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/** Standard CRC-32 (ZIP polynomial). */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte === undefined) continue;
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** MS-DOS date/time pair for the given instant, expressed in UTC (deterministic). */
function dosDateTime(instant: Date): { readonly date: number; readonly time: number } {
  const year = Math.max(1980, instant.getUTCFullYear());
  const date = ((year - 1980) << 9) | ((instant.getUTCMonth() + 1) << 5) | instant.getUTCDate();
  const time = (instant.getUTCHours() << 11) | (instant.getUTCMinutes() << 5) | Math.floor(instant.getUTCSeconds() / 2);
  return { date, time };
}

const encoder = new TextEncoder();

/** UTF-8 bytes for a string (XML parts are written as UTF-8). */
export function utf8(text: string): Uint8Array {
  return encoder.encode(text);
}

function writeUint16(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

/**
 * Builds a complete ZIP archive from `entries`, in order.
 *
 * @param entries parts to write (caller-controlled names only)
 * @param modifiedAt timestamp written into every header (use the valuation evaluation
 *   instant so identical responses produce identical bytes)
 */
export function buildStoredZip(entries: readonly ZipEntry[], modifiedAt: Date): Uint8Array {
  const { date, time } = dosDateTime(modifiedAt);
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const local = new Uint8Array(30 + nameBytes.length);
    writeUint32(local, 0, 0x04034b50); // local file header signature
    writeUint16(local, 4, 20); // version needed to extract (2.0)
    writeUint16(local, 6, 0); // flags: no data descriptor, ASCII name
    writeUint16(local, 8, 0); // method: stored
    writeUint16(local, 10, time);
    writeUint16(local, 12, date);
    writeUint32(local, 14, crc);
    writeUint32(local, 18, size);
    writeUint32(local, 22, size);
    writeUint16(local, 26, nameBytes.length);
    writeUint16(local, 28, 0); // extra length
    local.set(nameBytes, 30);
    localParts.push(local, entry.data);

    const central = new Uint8Array(46 + nameBytes.length);
    writeUint32(central, 0, 0x02014b50); // central directory signature
    writeUint16(central, 4, 20); // version made by
    writeUint16(central, 6, 20); // version needed
    writeUint16(central, 8, 0); // flags
    writeUint16(central, 10, 0); // method: stored
    writeUint16(central, 12, time);
    writeUint16(central, 14, date);
    writeUint32(central, 16, crc);
    writeUint32(central, 20, size);
    writeUint32(central, 24, size);
    writeUint16(central, 28, nameBytes.length);
    // extra, comment, disk, internal attrs = 0; external attrs = 0
    writeUint32(central, 42, offset); // relative offset of local header
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + size;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  writeUint32(end, 0, 0x06054b50); // end of central directory
  writeUint16(end, 4, 0); // disk number
  writeUint16(end, 6, 0); // central directory start disk
  writeUint16(end, 8, entries.length);
  writeUint16(end, 10, entries.length);
  writeUint32(end, 12, centralSize);
  writeUint32(end, 16, offset); // central directory offset
  writeUint16(end, 20, 0); // comment length

  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, end]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}
