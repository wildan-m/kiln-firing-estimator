import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLLECTION_KEYS, type CollectionKey } from '../src/collections/schema.ts';
import { readTable, writeTable, type Row } from './csv.ts';

export type Content = Record<CollectionKey, Row[]>;

/** The collections: the committed CSV files, or a working copy once something was saved in the editor. */
export class ContentStore {
  private readonly committed: string;
  private readonly working: string;

  constructor(committed: string, working: string) {
    this.committed = committed;
    this.working = working;
  }

  private table(folder: string, key: CollectionKey): { header: string[]; rows: Row[] } {
    return readTable(readFileSync(join(folder, `${key}.csv`), 'utf8'));
  }

  isEdited(key: CollectionKey): boolean {
    return existsSync(join(this.working, `${key}.csv`));
  }

  read(key: CollectionKey): { header: string[]; rows: Row[] } {
    return this.table(this.isEdited(key) ? this.working : this.committed, key);
  }

  all(): Content {
    return Object.fromEntries(COLLECTION_KEYS.map((key) => [key, this.read(key).rows])) as Content;
  }

  /** Saves the rows, or drops the working copy when they match the committed file again. */
  save(key: CollectionKey, rows: readonly Row[]): void {
    const { header, rows: original } = this.table(this.committed, key);
    const text = writeTable(header, rows);
    if (text === writeTable(header, original)) {
      rmSync(join(this.working, `${key}.csv`), { force: true });
    } else {
      mkdirSync(this.working, { recursive: true });
      writeFileSync(join(this.working, `${key}.csv`), text);
    }
  }

  reset(): void {
    for (const key of COLLECTION_KEYS) rmSync(join(this.working, `${key}.csv`), { force: true });
  }
}
