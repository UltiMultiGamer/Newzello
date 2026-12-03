import type { AppModel, AppState } from '../model/app-model';
import type { DeliveryType, Periodicity, PublicationType, Route } from '../model/types';
import { adminView } from '../view/admin-view';
import { loginView, registerView } from '../view/auth-view';
import { catalogView } from '../view/catalog-view';
import { layout } from '../view/layout';
import { publicationView } from '../view/publication-view';
import { subscriptionsView } from '../view/subscriptions-view';

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/');
  switch (parts[0]) {
    case 'publication':
      return parts[1] ? { name: 'publication', id: decodeURIComponent(parts[1]) } : { name: 'catalog' };
    case 'subscriptions':
      return { name: 'subscriptions' };
    case 'login':
      return { name: 'login' };
    case 'register':
      return { name: 'register' };
    case 'admin':
      return { name: 'admin' };
    default:
      return { name: 'catalog' };
  }
}

type FieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Контроллер (C в MVC): разбирает адрес, обрабатывает действия пользователя,
 * вызывает методы модели и перерисовывает представление при изменении модели.
 */
export class AppController {
  constructor(
    private readonly root: HTMLElement,
    private readonly model: AppModel,
  ) {}

  async start(): Promise<void> {
    this.model.subscribe((state) => this.render(state));
    this.root.addEventListener('submit', (e) => void this.onSubmit(e));
    this.root.addEventListener('click', (e) => void this.onClick(e));
    this.root.addEventListener('change', (e) => this.onChange(e));
    window.addEventListener('hashchange', () => void this.navigate());
    await this.model.restoreSession();
    await this.navigate();
  }

  private async navigate(): Promise<void> {
    const route = parseRoute(location.hash);
    const user = this.model.state.user;
    if ((route.name === 'subscriptions' || route.name === 'admin') && !user) {
      location.hash = '#/login';
      return;
    }
    if (route.name === 'admin' && user?.role !== 'ADMIN') {
      location.hash = '#/catalog';
      return;
    }
    this.model.setRoute(route);
    window.scrollTo(0, 0);
    if (route.name === 'catalog') await this.model.loadCatalog();
    if (route.name === 'publication') {
      await this.model.loadPublication(route.id);
      this.refreshQuote();
    }
    if (route.name === 'subscriptions') await this.model.loadMySubscriptions();
    if (route.name === 'admin') await this.model.loadAdmin();
  }

  private screen(state: AppState): string {
    switch (state.route.name) {
      case 'publication':
        return publicationView(state);
      case 'subscriptions':
        return subscriptionsView(state);
      case 'login':
        return loginView();
      case 'register':
        return registerView();
      case 'admin':
        return adminView(state);
      default:
        return catalogView(state);
    }
  }

  /** Перерисовка с сохранением введенных в формы значений. */
  private render(state: AppState): void {
    const saved = new Map<string, string | boolean>();
    this.root.querySelectorAll<FieldElement>('form[data-form] [name]').forEach((el) => {
      const key = `${el.form?.dataset.form}:${el.form?.dataset.id ?? ''}:${el.name}:${el.type === 'radio' ? el.value : ''}`;
      saved.set(key, el.type === 'radio' || el.type === 'checkbox' ? (el as HTMLInputElement).checked : el.value);
    });

    this.root.innerHTML = layout(state, this.screen(state));

    this.root.querySelectorAll<FieldElement>('form[data-form] [name]').forEach((el) => {
      const key = `${el.form?.dataset.form}:${el.form?.dataset.id ?? ''}:${el.name}:${el.type === 'radio' ? el.value : ''}`;
      if (!saved.has(key)) return;
      const value = saved.get(key)!;
      if (typeof value === 'boolean') (el as HTMLInputElement).checked = value;
      else el.value = value;
    });
    this.syncAddressField();
  }

  private syncAddressField(): void {
    const form = this.root.querySelector<HTMLFormElement>('form[data-form="subscribe"]');
    if (!form) return;
    const digital = (new FormData(form).get('deliveryType') as string) === 'DIGITAL';
    form.querySelector<HTMLElement>('[data-address]')!.hidden = digital;
  }

  private refreshQuote(): void {
    const form = this.root.querySelector<HTMLFormElement>('form[data-form="subscribe"]');
    if (!form) return;
    const data = new FormData(form);
    void this.model.requestQuote(form.dataset.id!, Number(data.get('months')), data.get('deliveryType') as DeliveryType);
  }

  private onChange(event: Event): void {
    const form = (event.target as HTMLElement).closest<HTMLFormElement>('form[data-form="subscribe"]');
    if (!form) return;
    this.syncAddressField();
    this.refreshQuote();
  }

  private async onClick(event: Event): Promise<void> {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'logout') {
      this.model.logout();
      location.hash = '#/catalog';
    } else if (action === 'dismiss') {
      this.model.notify(null);
    } else if (action === 'cancel' && id) {
      if (confirmCancel()) await this.model.cancel(id);
    } else if (action === 'toggle-active' && id) {
      await this.model.setPublicationActive(id, target.dataset.active !== 'true');
    }
  }

  private async onSubmit(event: Event): Promise<void> {
    const form = event.target as HTMLFormElement;
    if (!form.dataset.form) return;
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;

    switch (form.dataset.form) {
      case 'filter':
        await this.model.loadCatalog({
          search: data.search,
          type: (data.type || undefined) as PublicationType | undefined,
          category: data.category || undefined,
        });
        break;
      case 'login':
        if (await this.model.login(data.email, data.password)) location.hash = '#/catalog';
        break;
      case 'register':
        if (await this.model.register(data.name, data.email, data.password)) location.hash = '#/catalog';
        break;
      case 'subscribe': {
        const ok = await this.model.createSubscription({
          publicationId: form.dataset.id!,
          months: Number(data.months),
          startDate: data.startDate,
          deliveryType: data.deliveryType as DeliveryType,
          deliveryAddress: data.deliveryAddress ?? '',
        });
        if (ok) {
          this.model.flash({ kind: 'success', text: 'Подписка оформлена. Осталось оплатить ее картой.' });
          location.hash = '#/subscriptions';
        }
        break;
      }
      case 'pay':
        await this.model.pay(form.dataset.id!, data.cardNumber);
        break;
      case 'publication': {
        const created = await this.model.createPublication({
          title: data.title,
          type: data.type as PublicationType,
          issn: data.issn?.trim() || null,
          publisher: data.publisher,
          category: data.category,
          periodicity: data.periodicity as Periodicity,
          pricePerMonth: Number(data.pricePerMonth),
          description: data.description ?? '',
        });
        if (created) form.reset();
        break;
      }
    }
  }
}

function confirmCancel(): boolean {
  return window.confirm('Отменить подписку? Неоплаченный заказ будет закрыт.');
}
