import type { AppState } from '../model/app-model';
import type { Subscription } from '../model/types';
import { date, DELIVERY_LABEL, esc, months, PAYMENT_LABEL, rub, STATUS_LABEL } from './format';

export function subscriptionCard(s: Subscription, admin = false): string {
  const nextIssues = s.issues.slice(0, 8);
  const payments = s.payments.length
    ? `<ul class="payments">${s.payments
        .map(
          (p) => `<li><span class="pill pill-${p.status.toLowerCase()}">${PAYMENT_LABEL[p.status]}</span>
                   ${rub(p.amount)}, карта *${esc(p.cardLast4)}, ${date(p.createdAt)}
                   ${p.failureReason ? `<span class="muted">(${esc(p.failureReason)})</span>` : ''}</li>`,
        )
        .join('')}</ul>`
    : '';

  const actions =
    !admin && s.status === 'PENDING_PAYMENT'
      ? `<form class="pay-form" data-form="pay" data-id="${esc(s.id)}">
           <label class="field field-grow">
             <span>Номер карты</span>
             <input name="cardNumber" inputmode="numeric" autocomplete="cc-number" placeholder="4111 1111 1111 1111" required />
           </label>
           <button class="btn btn-primary" type="submit">Оплатить ${rub(s.totalPrice)}</button>
           <button class="btn btn-ghost" type="button" data-action="cancel" data-id="${esc(s.id)}">Отменить</button>
         </form>`
      : '';

  return `
    <article class="sub-card">
      <header class="sub-head">
        <div>
          <h3><a href="#/publication/${esc(s.publication.id)}">${esc(s.publicationTitle)}</a></h3>
          <p class="muted">${date(s.startDate)} по ${date(s.endDate)}, ${months(s.months)}</p>
        </div>
        <span class="pill pill-${s.status.toLowerCase()}">${STATUS_LABEL[s.status]}</span>
      </header>
      <dl class="facts facts-compact">
        <div><dt>Доставка</dt><dd>${DELIVERY_LABEL[s.deliveryType]}</dd></div>
        <div><dt>Адрес</dt><dd>${esc(s.deliveryAddress ?? 'на почту и в личный кабинет')}</dd></div>
        <div><dt>Стоимость</dt><dd>${rub(s.totalPrice)}</dd></div>
        <div><dt>Номеров</dt><dd>${s.issues.length}</dd></div>
      </dl>
      <details class="schedule">
        <summary>График выхода номеров</summary>
        <ol>${nextIssues.map((i) => `<li>${date(i.date)}</li>`).join('')}</ol>
        ${s.issues.length > nextIssues.length ? `<p class="muted">и еще ${s.issues.length - nextIssues.length}</p>` : ''}
      </details>
      ${payments}
      ${actions}
    </article>`;
}

export function subscriptionsView(state: AppState): string {
  const items = state.subscriptions;
  const body = items.length
    ? items.map((s) => subscriptionCard(s)).join('')
    : `<p class="empty">Подписок пока нет. Выберите издание в <a href="#/catalog">каталоге</a>.</p>`;
  return `
    <section class="intro">
      <h1>Мои подписки</h1>
      <p class="lead">Для проверки отказа банка используйте карту 4000 0000 0000 0002.</p>
    </section>
    <div class="sub-list">${body}</div>`;
}
