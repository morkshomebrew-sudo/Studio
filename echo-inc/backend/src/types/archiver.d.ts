declare module "archiver" {
  import type { Writable } from "node:stream";

  export interface ArchiverOptions {
    zlib?: { level?: number };
    [key: string]: unknown;
  }

  export class Archiver extends Writable {
    pipe<T extends NodeJS.WritableStream>(destination: T): T;
    append(source: string | Buffer | NodeJS.ReadableStream, options: { name: string }): this;
    directory(dirPath: string, destPath: string | false): this;
    file(filePath: string, options: { name: string }): this;
    finalize(): Promise<void>;
    pointer(): number;
    on(event: string, listener: (...args: unknown[]) => void): this;
  }

  export class ZipArchive extends Archiver {
    constructor(options?: ArchiverOptions);
  }

  export class TarArchive extends Archiver {
    constructor(options?: ArchiverOptions);
  }

  export class JsonArchive extends Archiver {
    constructor(options?: ArchiverOptions);
  }
}
