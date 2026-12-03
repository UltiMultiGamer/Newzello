import { badInput, notFound, type Repository } from '@newzello/shared';
import { SEED_PUBLICATIONS } from './seed.js';

export type PublicationType = 'MAGAZINE' | 'NEWSPAPER';
export type Periodicity = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY';

export interface Publication {
  id: string;
  title: string;
  type: PublicationType;
  issn: string | null;
  publisher: string;
  category: string;
  periodicity: Periodicity;
  pricePerMonth: number;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface PublicationInput {
  title: string;
  type: PublicationType;
  issn?: string | null;
  publisher: string;
  category: string;
  periodicity: Periodicity;
  pricePerMonth: number;
  description?: string | null;
}

export interface PublicationFilter {
  type?: PublicationType;
  category?: string;
  search?: string;
  includeInactive?: boolean;
}

/** Среднее число выпусков в месяц для каждой периодичности. */
export const ISSUES_PER_MONTH: Record<Periodicity, number> = {
  DAILY: 26,
  WEEKLY: 4.33,
  BIWEEKLY: 2.17,
  MONTHLY: 1,
  QUARTERLY: 0.33,
};

const ISSN_RE = /^\d{4}-\d{3}[\dX]$/;

export function validateInput(input: PublicationInput): void {
  if (input.title.trim().length < 2) throw badInput('Название слишком короткое');
  if (input.publisher.trim().length < 2) throw badInput('Укажите издателя');
  if (!(input.pricePerMonth > 0) || input.pricePerMonth > 100000) {
    throw badInput('Цена за месяц должна быть в диапазоне от 1 до 100000 рублей');
  }
  if (input.issn && !ISSN_RE.test(input.issn)) throw badInput('ISSN имеет формат 1234-567X');
  if (input.type === 'NEWSPAPER' && input.periodicity === 'QUARTERLY') {
    throw badInput('Газета не может выходить раз в квартал');
  }
}

/** Модель каталога периодических изданий. */
export class PublicationModel {
  constructor(private readonly repo: Repository<Publication>) {}

  async list(filter: PublicationFilter = {}): Promise<Publication[]> {
    const items = await this.repo.findMany({
      type: filter.type,
      category: filter.category,
      active: filter.includeInactive ? undefined : true,
    });
    const search = filter.search?.trim().toLowerCase();
    const found = search
      ? items.filter((p) => `${p.title} ${p.publisher} ${p.description}`.toLowerCase().includes(search))
      : items;
    return found.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }

  async get(id: string): Promise<Publication | null> {
    return this.repo.findById(id);
  }

  async categories(): Promise<string[]> {
    const items = await this.repo.findMany({ active: true });
    return [...new Set(items.map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'ru'));
  }

  async create(input: PublicationInput): Promise<Publication> {
    validateInput(input);
    return this.repo.insert({
      title: input.title.trim(),
      type: input.type,
      issn: input.issn ?? null,
      publisher: input.publisher.trim(),
      category: input.category.trim(),
      periodicity: input.periodicity,
      pricePerMonth: input.pricePerMonth,
      description: input.description?.trim() ?? '',
      active: true,
      createdAt: new Date().toISOString(),
    });
  }

  async update(id: string, input: PublicationInput): Promise<Publication> {
    validateInput(input);
    const updated = await this.repo.update(id, { ...input, issn: input.issn ?? null, description: input.description ?? '' });
    if (!updated) throw notFound('Издание не найдено');
    return updated;
  }

  async setActive(id: string, active: boolean): Promise<Publication> {
    const updated = await this.repo.update(id, { active });
    if (!updated) throw notFound('Издание не найдено');
    return updated;
  }

  async seed(): Promise<void> {
    if ((await this.repo.count()) > 0) return;
    for (const item of SEED_PUBLICATIONS) await this.create(item);
  }
}
