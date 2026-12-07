/** File extensions treated as video: in `text.yaml` and in imports (spec §8.3). */
export const VIDEO_FILE = /\.(?:mp4|webm)$/i;

/** A video longer than this gets a warning: short looping clips are recommended (spec §13). */
export const LONG_VIDEO_SECONDS = 30;
/** When the length cannot be read, a video heavier than this gets the warning instead. */
export const HEAVY_VIDEO_BYTES = 5 * 1024 * 1024;

export const videoMime = (file: string): string =>
  file.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";

/** The length of an MP4 from its `moov/mvhd` box, in seconds. */
function mp4Seconds(bytes: Buffer): number | undefined {
  const boxes = (
    start: number,
    end: number,
    visit: (type: string, from: number, to: number) => number | undefined,
  ) => {
    let offset = start;
    while (offset + 8 <= end) {
      let size = bytes.readUInt32BE(offset);
      const type = bytes.toString("latin1", offset + 4, offset + 8);
      let header = 8;
      if (size === 1) {
        if (offset + 16 > end) return undefined;
        size = Number(bytes.readBigUInt64BE(offset + 8));
        header = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < header) return undefined;
      const found = visit(type, offset + header, Math.min(offset + size, end));
      if (found !== undefined) return found;
      offset += size;
    }
    return undefined;
  };
  return boxes(0, bytes.length, (type, from, to) => {
    if (type !== "moov") return undefined;
    return boxes(from, to, (inner, start) => {
      if (inner !== "mvhd" || start + 32 > bytes.length) return undefined;
      const version = bytes.readUInt8(start);
      const timescale = bytes.readUInt32BE(start + (version === 1 ? 20 : 12));
      const duration =
        version === 1 ? Number(bytes.readBigUInt64BE(start + 24)) : bytes.readUInt32BE(start + 16);
      return timescale > 0 ? duration / timescale : undefined;
    });
  });
}

/** An EBML variable-length number: its value (marker kept for IDs) and its length in bytes. */
function vint(
  bytes: Buffer,
  offset: number,
  keepMarker: boolean,
): { value: number; length: number } | undefined {
  const first = bytes[offset];
  if (first === undefined || first === 0) return undefined;
  const length = Math.clz32(first) - 23;
  if (offset + length > bytes.length) return undefined;
  let value = keepMarker ? first : first & (0xff >> length);
  let unknown = value === 0xff >> length;
  for (let i = 1; i < length; i++) {
    const byte = bytes[offset + i] as number;
    value = value * 256 + byte;
    if (byte !== 0xff) unknown = false;
  }
  return { value: !keepMarker && unknown ? Number.POSITIVE_INFINITY : value, length };
}

const SEGMENT = 0x18538067;
const INFO = 0x1549a966;
const TIMECODE_SCALE = 0x2ad7b1;
const DURATION = 0x4489;

/** The length of a WebM from its `Segment/Info` (`Duration` × `TimecodeScale`), in seconds. */
function webmSeconds(bytes: Buffer): number | undefined {
  const children = (
    start: number,
    end: number,
    visit: (id: number, from: number, to: number) => number | undefined,
  ) => {
    let offset = start;
    while (offset < end) {
      const id = vint(bytes, offset, true);
      if (!id) return undefined;
      const size = vint(bytes, offset + id.length, false);
      if (!size) return undefined;
      const from = offset + id.length + size.length;
      const to = Math.min(end, from + size.value);
      const found = visit(id.value, from, to);
      if (found !== undefined) return found;
      if (!Number.isFinite(size.value)) return undefined;
      offset = to;
    }
    return undefined;
  };
  return children(0, bytes.length, (id, from, to) => {
    if (id !== SEGMENT) return undefined;
    return children(from, to, (inner, start, end) => {
      if (inner !== INFO) return undefined;
      let scale = 1_000_000;
      let duration: number | undefined;
      children(start, end, (field, at, until) => {
        if (field === TIMECODE_SCALE) scale = bytes.readUIntBE(at, Math.min(6, until - at));
        if (field === DURATION) {
          duration = until - at === 4 ? bytes.readFloatBE(at) : bytes.readDoubleBE(at);
        }
        return undefined;
      });
      return duration === undefined ? undefined : (duration * scale) / 1e9;
    });
  });
}

/** How long a video lasts, read from its header; undefined when it cannot be read. */
export function videoSeconds(bytes: Buffer): number | undefined {
  try {
    const magic = bytes.subarray(0, 4).toString("hex");
    const seconds = magic === "1a45dfa3" ? webmSeconds(bytes) : mp4Seconds(bytes);
    return seconds !== undefined && Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The warning for a video that goes whole into the final HTML and is long: more than 30 s, or, if
 * its length cannot be read, more than 5 MB (spec §13). Undefined for a short clip.
 *
 * @param file The project path, for the message.
 */
export function videoWarning(bytes: Buffer, file: string): string | undefined {
  const seconds = videoSeconds(bytes);
  const advice = "the whole video goes into the final HTML. Use a short looping clip (spec §13).";
  if (seconds !== undefined) {
    return seconds > LONG_VIDEO_SECONDS
      ? `${file} lasts ${Math.round(seconds)} s, more than ${LONG_VIDEO_SECONDS} s: ${advice}`
      : undefined;
  }
  return bytes.length > HEAVY_VIDEO_BYTES
    ? `${file} weighs ${(bytes.length / 1024 / 1024).toFixed(1)} MB and its length cannot be read: ${advice}`
    : undefined;
}
