import { randomUUID } from 'node:crypto';
import { MongoClient, type Db } from 'mongodb';

/** Любая сущность хранилища имеет строковый идентификатор. */
export interface Entity {
  id: string;
}

export type Filter<T> = Partial<T>;
export type NewEntity<T extends Entity> = Omit<T, 'id'> & { id?: string };

/**
 * Порт хранилища (паттерн Repository). Сервисы работают только с этим
 * интерфейсом и не знают, где лежат данные: в MongoDB или в памяти.
 */
export interface Repository<T extends Entity> {
  findById(id: string): Promise<T | null>;
  findOne(filter: Filter<T>): Promise<T | null>;
  findMany(filter?: Filter<T>): Promise<T[]>;
  insert(data: NewEntity<T>): Promise<T>;
  update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T | null>;
  count(): Promise<number>;
}

function matches<T>(item: T, filter: Filter<T>): boolean {
  return Object.entries(filter).every(
    ([key, value]) => value === undefined || (item as Record<string, unknown>)[key] === value,
  );
}

/** Реализация в памяти процесса: для тестов и локального запуска без MongoDB. */
export class MemoryRepository<T extends Entity> implements Repository<T> {
  private readonly items = new Map<string, T>();

  async findById(id: string): Promise<T | null> {
    const item = this.items.get(id);
    return item ? structuredClone(item) : null;
  }

  async findOne(filter: Filter<T>): Promise<T | null> {
    for (const item of this.items.values()) {
      if (matches(item, filter)) return structuredClone(item);
    }
    return null;
  }

  async findMany(filter: Filter<T> = {}): Promise<T[]> {
    return [...this.items.values()].filter((i) => matches(i, filter)).map((i) => structuredClone(i));
  }

  async insert(data: NewEntity<T>): Promise<T> {
    const entity = { ...data, id: data.id ?? randomUUID() } as T;
    this.items.set(entity.id, structuredClone(entity));
    return entity;
  }

  async update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T | null> {
    const current = this.items.get(id);
    if (!current) return null;
    const next = { ...current, ...patch, id } as T;
    this.items.set(id, structuredClone(next));
    return structuredClone(next);
  }

  async count(): Promise<number> {
    return this.items.size;
  }
}

type MongoDoc = Record<string, unknown> & { _id: string };

/** Реализация поверх официального драйвера MongoDB. Поле id хранится как _id. */
export class MongoRepository<T extends Entity> implements Repository<T> {
  constructor(
    private readonly db: Db,
    private readonly collectionName: string,
  ) {}

  private get collection() {
    return this.db.collection<MongoDoc>(this.collectionName);
  }

  private toEntity(doc: MongoDoc | null): T | null {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { ...rest, id: _id } as unknown as T;
  }

  private toQuery(filter: Filter<T>): Record<string, unknown> {
    const query: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(filter)) {
      if (value === undefined) continue;
      query[key === 'id' ? '_id' : key] = value;
    }
    return query;
  }

  async findById(id: string): Promise<T | null> {
    return this.toEntity(await this.collection.findOne({ _id: id }));
  }

  async findOne(filter: Filter<T>): Promise<T | null> {
    return this.toEntity(await this.collection.findOne(this.toQuery(filter)));
  }

  async findMany(filter: Filter<T> = {}): Promise<T[]> {
    const docs = await this.collection.find(this.toQuery(filter)).toArray();
    return docs.map((d) => this.toEntity(d) as T);
  }

  async insert(data: NewEntity<T>): Promise<T> {
    const { id, ...rest } = data as NewEntity<T> & Record<string, unknown>;
    const _id = id ?? randomUUID();
    await this.collection.insertOne({ ...rest, _id } as MongoDoc);
    return { ...rest, id: _id } as unknown as T;
  }

  async update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T | null> {
    const result = await this.collection.findOneAndUpdate(
      { _id: id },
      { $set: patch as Record<string, unknown> },
      { returnDocument: 'after' },
    );
    return this.toEntity(result);
  }

  async count(): Promise<number> {
    return this.collection.countDocuments();
  }

  async ensureIndex(fields: Record<string, 1 | -1>, unique = false): Promise<void> {
    await this.collection.createIndex(fields, { unique });
  }
}

export interface Storage {
  readonly kind: 'memory' | 'mongo';
  repository<T extends Entity>(name: string): Repository<T>;
  close(): Promise<void>;
}

/**
 * Фабрика хранилища. STORAGE=memory включает режим без базы,
 * иначе сервис подключается к MONGO_URL и использует базу MONGO_DB
 * (у каждого микросервиса своя база: шаблон Database per Service).
 */
export async function createStorage(defaultDb: string): Promise<Storage> {
  if (process.env.STORAGE === 'memory') {
    const repos = new Map<string, MemoryRepository<Entity>>();
    return {
      kind: 'memory',
      repository<T extends Entity>(name: string) {
        if (!repos.has(name)) repos.set(name, new MemoryRepository<Entity>());
        return repos.get(name) as unknown as Repository<T>;
      },
      async close() {},
    };
  }
  const url = process.env.MONGO_URL ?? 'mongodb://localhost:27017';
  const client = await MongoClient.connect(url);
  const db = client.db(process.env.MONGO_DB ?? defaultDb);
  return {
    kind: 'mongo',
    repository<T extends Entity>(name: string) {
      return new MongoRepository<T>(db, name);
    },
    async close() {
      await client.close();
    },
  };
}
