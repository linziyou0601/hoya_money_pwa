declare module 'pako' {
  /**
   * Gzip-compress input data.
   * Accepts UTF-8 string or Uint8Array, returns Uint8Array.
   */
  export function gzip(data: Uint8Array | string): Uint8Array

  /**
   * Gzip-decompress input data.
   * Accepts Uint8Array, returns Uint8Array.
   */
  export function ungzip(data: Uint8Array): Uint8Array
}


