import { readTable as readSnapshotTable, writeTable as writeSnapshotTable } from '@/lib/snapshotStore';

export interface LocalQueryError {
  message: string;
}

export interface LocalQueryResult {
  data: any;
  error: LocalQueryError | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

interface OrderSpec {
  column: string;
  ascending: boolean;
}

function readTable(table: string): Row[] {
  try {
    return readSnapshotTable<Row>(table);
  } catch {
    return [];
  }
}

function writeTable(table: string, rows: Row[]): void {
  try {
    writeSnapshotTable(table, rows);
  } catch {
    // Storage unavailable or full — keep the UI running with in-memory state.
  }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function matches(row: Row, filters: { col: string; val: unknown }[]): boolean {
  return filters.every((f) => row[f.col] === f.val);
}

function sortRows(rows: Row[], orders: OrderSpec[]): void {
  rows.sort((a, b) => {
    for (const { column, ascending } of orders) {
      const av = a[column];
      const bv = b[column];
      let cmp: number;
      if (typeof av === 'number' && typeof bv === 'number') cmp = av - bv;
      else cmp = String(av ?? '').localeCompare(String(bv ?? ''));
      if (cmp !== 0) return ascending ? cmp : -cmp;
    }
    return 0;
  });
}

export class LocalQueryBuilder {
  private table: string;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private opLocked = false;
  private payload: Row | Row[] | null = null;
  private filters: { col: string; val: unknown }[] = [];
  private orders: OrderSpec[] = [];
  private resultMode: 'all' | 'single' | 'maybeSingle' = 'all';
  private conflictCols: string[] | null = null;

  constructor(table: string) {
    this.table = table;
  }

  private lock(op: 'select' | 'insert' | 'update' | 'upsert' | 'delete', payload: Row | Row[] | null = null) {
    if (!this.opLocked) {
      this.op = op;
      this.opLocked = true;
      this.payload = payload;
    }
    return this;
  }

  select(_columns?: string) {
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending ?? true });
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ col: column, val: value });
    return this;
  }

  insert(payload: Row | Row[]) {
    return this.lock('insert', payload);
  }

  update(payload: Row) {
    return this.lock('update', payload);
  }

  upsert(payload: Row | Row[], options?: { onConflict?: string }) {
    if (!this.opLocked) {
      this.lock('upsert', payload);
      if (options?.onConflict) {
        this.conflictCols = options.onConflict
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);
      }
    }
    return this;
  }

  delete() {
    return this.lock('delete');
  }

  single() {
    this.resultMode = 'single';
    return this;
  }

  maybeSingle() {
    this.resultMode = 'maybeSingle';
    return this;
  }

  private execute(): LocalQueryResult {
    const rows = readTable(this.table);
    const now = new Date().toISOString();
    let data: any = null;

    switch (this.op) {
      case 'select': {
        const out = rows.filter((r) => matches(r, this.filters));
        sortRows(out, this.orders);
        data = out;
        break;
      }
      case 'insert': {
        const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload]).filter(
          Boolean
        ) as Row[];
        const created = incoming.map((r) => ({ id: newId(), created_at: now, ...r }));
        writeTable(this.table, [...rows, ...created]);
        data = created;
        break;
      }
      case 'update': {
        const next = rows.map((r) =>
          matches(r, this.filters) ? { ...r, ...this.payload, updated_at: now } : r
        );
        writeTable(this.table, next);
        data = next.filter((r) => matches(r, this.filters));
        break;
      }
      case 'upsert': {
        const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload]).filter(
          Boolean
        ) as Row[];
        const first = incoming[0] ?? {};
        const conflict =
          this.conflictCols ??
          (first.id !== undefined
            ? ['id']
            : first.creator_id !== undefined
              ? ['creator_id']
              : null);
        const next = [...rows];
        const resultRows: Row[] = [];
        for (const row of incoming) {
          const idx = conflict
            ? next.findIndex((r) => conflict.every((c) => r[c] === row[c]))
            : -1;
          if (idx >= 0) {
            next[idx] = { ...next[idx], ...row, updated_at: now };
            resultRows.push(next[idx]);
          } else {
            const full = { id: newId(), created_at: now, ...row };
            next.push(full);
            resultRows.push(full);
          }
        }
        writeTable(this.table, next);
        data = resultRows;
        break;
      }
      case 'delete': {
        const removed = rows.filter((r) => matches(r, this.filters));
        writeTable(
          this.table,
          rows.filter((r) => !matches(r, this.filters))
        );
        data = removed;
        break;
      }
    }

    if (this.resultMode !== 'all') {
      const arr = Array.isArray(data) ? data : data === null ? [] : [data];
      if (this.resultMode === 'single' && arr.length === 0) {
        return { data: null, error: { message: 'No matching row found' } };
      }
      data = arr[0] ?? null;
    }
    return { data, error: null };
  }

  then<R1 = LocalQueryResult, R2 = never>(
    onFulfilled?: (value: LocalQueryResult) => R1 | PromiseLike<R1>,
    onRejected?: (reason: unknown) => R2 | PromiseLike<R2>
  ): Promise<R1 | R2> {
    return Promise.resolve(this.execute()).then(onFulfilled, onRejected);
  }
}

export class LocalSupabaseClient {
  from(table: string): LocalQueryBuilder {
    return new LocalQueryBuilder(table);
  }
}
