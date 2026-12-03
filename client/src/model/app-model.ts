import { ApiError, GraphQLClient } from '../api';
import { Q } from './queries';
import type {
  CatalogFilter,
  DeliveryType,
  Notice,
  Payment,
  PriceQuote,
  Publication,
  PublicationType,
  Periodicity,
  Route,
  Subscription,
  User,
} from './types';

export interface AppState {
  route: Route;
  user: User | null;
  loading: boolean;
  notice: Notice | null;
  filter: CatalogFilter;
  publications: Publication[];
  categories: string[];
  publication: Publication | null;
  quote: PriceQuote | null;
  subscriptions: Subscription[];
  adminPublications: Publication[];
  adminSubscriptions: Subscription[];
}

type Listener = (state: AppState) => void;

const TOKEN_KEY = 'newzello.token';

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* хранилище недоступно: сессия живет до перезагрузки */
  }
}

/**
 * Модель (M в MVC): состояние приложения и операции над ним.
 * О DOM модель ничего не знает и сообщает об изменениях подписчикам.
 */
export class AppModel {
  private token: string | null = readToken();
  private readonly listeners = new Set<Listener>();
  private readonly api = new GraphQLClient('/graphql', () => this.token);

  state: AppState = {
    route: { name: 'catalog' },
    user: null,
    loading: false,
    notice: null,
    filter: {},
    publications: [],
    categories: [],
    publication: null,
    quote: null,
    subscriptions: [],
    adminPublications: [],
    adminSubscriptions: [],
  };

  subscribe(listener: Listener): void {
    this.listeners.add(listener);
  }

  private set(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  private flashNotice: Notice | null = null;

  /** Уведомление, которое покажется после следующего перехода. */
  flash(notice: Notice): void {
    this.flashNotice = notice;
  }

  setRoute(route: Route): void {
    const notice = this.flashNotice;
    this.flashNotice = null;
    this.set({ route, notice, quote: null });
  }

  notify(notice: Notice | null): void {
    this.set({ notice });
  }

  /** Обертка над запросом: индикатор загрузки и перевод ошибок в уведомление. */
  private async run<T>(action: () => Promise<T>): Promise<T | undefined> {
    this.set({ loading: true });
    try {
      const result = await action();
      this.set({ loading: false });
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') this.logout();
      this.set({ loading: false, notice: { kind: 'error', text: (error as Error).message } });
      return undefined;
    }
  }

  async restoreSession(): Promise<void> {
    if (!this.token) return;
    const data = await this.api.request<{ me: User | null }>(Q.me).catch(() => ({ me: null }));
    if (!data.me) {
      this.logout();
      return;
    }
    this.set({ user: data.me });
  }

  private applyAuth(payload: { token: string; user: User }): void {
    this.token = payload.token;
    writeToken(payload.token);
    this.set({ user: payload.user });
  }

  async login(email: string, password: string): Promise<boolean> {
    const data = await this.run(() => this.api.request<{ login: { token: string; user: User } }>(Q.login, { email, password }));
    if (data) this.applyAuth(data.login);
    return Boolean(data);
  }

  async register(name: string, email: string, password: string): Promise<boolean> {
    const data = await this.run(() =>
      this.api.request<{ register: { token: string; user: User } }>(Q.register, { name, email, password }),
    );
    if (data) this.applyAuth(data.register);
    return Boolean(data);
  }

  logout(): void {
    this.token = null;
    writeToken(null);
    this.set({ user: null, subscriptions: [], adminPublications: [], adminSubscriptions: [] });
  }

  async loadCatalog(filter: CatalogFilter = this.state.filter): Promise<void> {
    this.set({ filter });
    const data = await this.run(() =>
      this.api.request<{ publications: Publication[]; categories: string[] }>(Q.catalog, {
        filter: { type: filter.type || undefined, category: filter.category || undefined, search: filter.search || undefined },
      }),
    );
    if (data) this.set({ publications: data.publications, categories: data.categories });
  }

  async loadPublication(id: string): Promise<void> {
    this.set({ publication: null });
    const data = await this.run(() => this.api.request<{ publication: Publication | null }>(Q.publication, { id }));
    if (data) this.set({ publication: data.publication });
  }

  async requestQuote(publicationId: string, months: number, deliveryType: DeliveryType): Promise<void> {
    const data = await this.api
      .request<{ quote: PriceQuote }>(Q.quote, { publicationId, months, deliveryType })
      .catch(() => null);
    this.set({ quote: data?.quote ?? null });
  }

  async createSubscription(input: {
    publicationId: string;
    months: number;
    startDate: string;
    deliveryType: DeliveryType;
    deliveryAddress: string;
  }): Promise<boolean> {
    const data = await this.run(() => this.api.request(Q.createSubscription, { input }));
    return Boolean(data);
  }

  async loadMySubscriptions(): Promise<void> {
    const data = await this.run(() => this.api.request<{ mySubscriptions: Subscription[] }>(Q.mySubscriptions));
    if (data) this.set({ subscriptions: data.mySubscriptions });
  }

  async pay(subscriptionId: string, cardNumber: string): Promise<void> {
    const data = await this.run(() =>
      this.api.request<{ paySubscription: Payment }>(Q.pay, { subscriptionId, cardNumber }),
    );
    if (!data) return;
    const payment = data.paySubscription;
    await this.loadMySubscriptions();
    this.notify(
      payment.status === 'SUCCEEDED'
        ? { kind: 'success', text: 'Оплата прошла, подписка активна' }
        : { kind: 'error', text: payment.failureReason ?? 'Платеж не прошел' },
    );
  }

  async cancel(id: string): Promise<void> {
    const data = await this.run(() => this.api.request(Q.cancelSubscription, { id }));
    if (!data) return;
    await this.loadMySubscriptions();
    this.notify({ kind: 'success', text: 'Подписка отменена' });
  }

  async loadAdmin(): Promise<void> {
    const data = await this.run(() =>
      this.api.request<{ publications: Publication[]; allSubscriptions: Subscription[] }>(Q.admin),
    );
    if (data) this.set({ adminPublications: data.publications, adminSubscriptions: data.allSubscriptions });
  }

  async createPublication(input: {
    title: string;
    type: PublicationType;
    issn: string | null;
    publisher: string;
    category: string;
    periodicity: Periodicity;
    pricePerMonth: number;
    description: string;
  }): Promise<boolean> {
    const data = await this.run(() => this.api.request(Q.createPublication, { input }));
    if (!data) return false;
    await this.loadAdmin();
    this.notify({ kind: 'success', text: `Издание «${input.title}» добавлено в каталог` });
    return true;
  }

  async setPublicationActive(id: string, active: boolean): Promise<void> {
    const data = await this.run(() => this.api.request(Q.setActive, { id, active }));
    if (data) await this.loadAdmin();
  }
}
