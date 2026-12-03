import { internalFetch } from '@newzello/shared';
import type { PublicationSnapshot } from './types.js';

export interface CatalogPort {
  getPublication(id: string): Promise<PublicationSnapshot | null>;
}

/** Адаптер внутреннего REST API каталога. */
export class HttpCatalogClient implements CatalogPort {
  constructor(private readonly baseUrl: string) {}

  async getPublication(id: string): Promise<PublicationSnapshot | null> {
    const { status, body } = await internalFetch<PublicationSnapshot>(
      `${this.baseUrl}/internal/publications/${encodeURIComponent(id)}`,
    );
    if (status === 404) return null;
    if (status !== 200 || !body) throw new Error(`catalog-service responded ${status}`);
    return body;
  }
}
