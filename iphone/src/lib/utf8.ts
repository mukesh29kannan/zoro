// Pure-JS streaming UTF-8 decoder safe on Hermes (no TextDecoder stream/fatal dependency).

export function createUtf8StreamDecoder() {
  let pending: number[] = [];

  function decode(bytes?: Uint8Array, flush = false): string {
    const input = bytes && bytes.length ? bytes : new Uint8Array(0);
    let data: Uint8Array;
    if (pending.length) {
      data = new Uint8Array(pending.length + input.length);
      data.set(pending, 0);
      data.set(input, pending.length);
      pending = [];
    } else {
      data = input;
    }

    const parts: string[] = [];
    let chunk = '';
    let i = 0;

    const pushCodePoint = (cp: number) => {
      if (cp <= 0xffff) {
        chunk += String.fromCharCode(cp);
      } else {
        const offset = cp - 0x10000;
        chunk += String.fromCharCode(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff));
      }
      if (chunk.length >= 4096) {
        parts.push(chunk);
        chunk = '';
      }
    };

    while (i < data.length) {
      const b0 = data[i];
      if (b0 <= 0x7f) {
        pushCodePoint(b0);
        i += 1;
        continue;
      }

      let needed = 0;
      let cp = 0;
      let minCp = 0;
      if ((b0 & 0xe0) === 0xc0) {
        needed = 2;
        cp = b0 & 0x1f;
        minCp = 0x80;
      } else if ((b0 & 0xf0) === 0xe0) {
        needed = 3;
        cp = b0 & 0x0f;
        minCp = 0x800;
      } else if ((b0 & 0xf8) === 0xf0) {
        needed = 4;
        cp = b0 & 0x07;
        minCp = 0x10000;
      } else {
        throw new Error('Invalid UTF-8 byte sequence in file.');
      }

      if (i + needed > data.length) {
        if (flush) throw new Error('Incomplete UTF-8 byte sequence at end of file.');
        for (let k = i; k < data.length; k++) pending.push(data[k]);
        break;
      }

      for (let k = 1; k < needed; k++) {
        const bk = data[i + k];
        if ((bk & 0xc0) !== 0x80) throw new Error('Invalid UTF-8 continuation byte.');
        cp = (cp << 6) | (bk & 0x3f);
      }

      if (cp < minCp || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
        throw new Error('Invalid Unicode code point in UTF-8 stream.');
      }

      pushCodePoint(cp);
      i += needed;
    }

    if (flush && pending.length > 0) {
      pending = [];
      throw new Error('Incomplete UTF-8 byte sequence at end of file.');
    }

    if (chunk) parts.push(chunk);
    return parts.join('');
  }

  return {
    decodeChunk(bytes: Uint8Array): string {
      return decode(bytes, false);
    },
    finish(): string {
      return decode(undefined, true);
    },
  };
}
