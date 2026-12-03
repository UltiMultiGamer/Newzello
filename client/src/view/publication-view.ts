import type { AppState } from '../model/app-model';
import { DELIVERY_LABEL, esc, isoTomorrow, PERIODICITY_LABEL, rub, TYPE_LABEL } from './format';

export function publicationView(state: AppState): string {
  const p = state.publication;
  if (!p) return state.loading ? '<p class="empty">Загрузка...</p>' : '<p class="empty">Издание не найдено.</p>';

  const q = state.quote;
  const quoteBlock = q
    ? `<dl class="quote">
         <div><dt>Базовая стоимость</dt><dd>${rub(q.basePrice)}</dd></div>
         <div><dt>Коэффициент доставки</dt><dd>${q.deliveryFactor}</dd></div>
         <div><dt>Скидка за срок</dt><dd>${q.discountPercent}%</dd></div>
         <div class="quote-total"><dt>Итого</dt><dd>${rub(q.total)}</dd></div>
       </dl>`
    : '<p class="muted">Расчет стоимости...</p>';

  const form = state.user
    ? `<form class="panel subscribe-form" data-form="subscribe" data-id="${esc(p.id)}">
         <h2>Оформить подписку</h2>
         <label class="field">
           <span>Срок</span>
           <select name="months">
             <option value="1">1 месяц</option>
             <option value="3" selected>3 месяца</option>
             <option value="6">6 месяцев, скидка 5%</option>
             <option value="12">12 месяцев, скидка 10%</option>
           </select>
         </label>
         <fieldset class="field">
           <legend>Доставка</legend>
           ${(['DIGITAL', 'POST', 'COURIER'] as const)
             .map(
               (d) => `<label class="radio"><input type="radio" name="deliveryType" value="${d}"${d === 'POST' ? ' checked' : ''} /> ${DELIVERY_LABEL[d]}</label>`,
             )
             .join('')}
         </fieldset>
         <label class="field">
           <span>Начало подписки</span>
           <input type="date" name="startDate" value="${isoTomorrow()}" min="${isoTomorrow()}" required />
         </label>
         <label class="field" data-address>
           <span>Адрес доставки</span>
           <textarea name="deliveryAddress" rows="2" placeholder="Индекс, город, улица, дом, квартира"></textarea>
         </label>
         ${quoteBlock}
         <button class="btn btn-primary btn-wide" type="submit">Перейти к оплате</button>
       </form>`
    : `<div class="panel">
         <h2>Оформить подписку</h2>
         <p>Чтобы оформить подписку, <a href="#/login">войдите</a> или <a href="#/register">зарегистрируйтесь</a>.</p>
       </div>`;

  return `
    <a class="back" href="#/catalog">Назад к каталогу</a>
    <div class="detail">
      <article class="detail-main">
        <h1>${esc(p.title)}</h1>
        <p class="lead">${esc(p.description)}</p>
        <dl class="facts">
          <div><dt>Тип</dt><dd>${TYPE_LABEL[p.type]}</dd></div>
          <div><dt>Издатель</dt><dd>${esc(p.publisher)}</dd></div>
          <div><dt>Рубрика</dt><dd>${esc(p.category)}</dd></div>
          <div><dt>Периодичность</dt><dd>${PERIODICITY_LABEL[p.periodicity]}, около ${p.issuesPerMonth} вып. в месяц</dd></div>
          <div><dt>ISSN</dt><dd>${esc(p.issn ?? 'нет')}</dd></div>
          <div><dt>Цена за месяц</dt><dd>${rub(p.pricePerMonth)} при доставке почтой</dd></div>
        </dl>
      </article>
      <aside class="detail-side">${form}</aside>
    </div>`;
}
