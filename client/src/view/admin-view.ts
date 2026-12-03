import type { AppState } from '../model/app-model';
import { date, esc, PERIODICITY_LABEL, rub, STATUS_LABEL, TYPE_LABEL } from './format';

export function adminView(state: AppState): string {
  const pubs = state.adminPublications;
  const subs = state.adminSubscriptions;
  const revenue = subs.filter((s) => s.status === 'ACTIVE' || s.status === 'EXPIRED').reduce((sum, s) => sum + s.totalPrice, 0);

  const pubRows = pubs
    .map(
      (p) => `<tr class="${p.active ? '' : 'is-muted'}">
        <td>${esc(p.title)}</td>
        <td>${TYPE_LABEL[p.type]}</td>
        <td>${PERIODICITY_LABEL[p.periodicity]}</td>
        <td class="num">${rub(p.pricePerMonth)}</td>
        <td><button class="btn btn-small btn-ghost" data-action="toggle-active" data-id="${esc(p.id)}" data-active="${p.active}">
          ${p.active ? 'Снять с подписки' : 'Вернуть в каталог'}</button></td>
      </tr>`,
    )
    .join('');

  const subRows = subs
    .map(
      (s) => `<tr>
        <td>${esc(s.publicationTitle)}</td>
        <td>${date(s.startDate)}</td>
        <td>${s.months}</td>
        <td class="num">${rub(s.totalPrice)}</td>
        <td><span class="pill pill-${s.status.toLowerCase()}">${STATUS_LABEL[s.status]}</span></td>
      </tr>`,
    )
    .join('');

  return `
    <section class="intro">
      <h1>Управление каталогом</h1>
    </section>
    <div class="stats">
      <div class="stat"><span class="stat-value">${pubs.filter((p) => p.active).length}</span><span class="stat-label">изданий в каталоге</span></div>
      <div class="stat"><span class="stat-value">${subs.filter((s) => s.status === 'ACTIVE').length}</span><span class="stat-label">активных подписок</span></div>
      <div class="stat"><span class="stat-value">${subs.filter((s) => s.status === 'PENDING_PAYMENT').length}</span><span class="stat-label">ждут оплаты</span></div>
      <div class="stat"><span class="stat-value">${rub(revenue)}</span><span class="stat-label">оплачено всего</span></div>
    </div>
    <div class="admin-grid">
      <form class="panel" data-form="publication">
        <h2>Новое издание</h2>
        <label class="field"><span>Название</span><input name="title" required /></label>
        <div class="field-row">
          <label class="field"><span>Тип</span>
            <select name="type"><option value="MAGAZINE">Журнал</option><option value="NEWSPAPER">Газета</option></select></label>
          <label class="field"><span>Периодичность</span>
            <select name="periodicity">
              ${Object.entries(PERIODICITY_LABEL).map(([k, v]) => `<option value="${k}"${k === 'MONTHLY' ? ' selected' : ''}>${v}</option>`).join('')}
            </select></label>
        </div>
        <label class="field"><span>Издатель</span><input name="publisher" required /></label>
        <div class="field-row">
          <label class="field"><span>Рубрика</span><input name="category" required /></label>
          <label class="field"><span>ISSN</span><input name="issn" placeholder="1234-5678" /></label>
        </div>
        <label class="field"><span>Цена за месяц, руб.</span><input name="pricePerMonth" type="number" min="1" step="1" required /></label>
        <label class="field"><span>Описание</span><textarea name="description" rows="3"></textarea></label>
        <button class="btn btn-primary btn-wide" type="submit">Добавить в каталог</button>
      </form>
      <div class="panel panel-table">
        <h2>Издания</h2>
        <table class="table">
          <thead><tr><th>Название</th><th>Тип</th><th>Выход</th><th class="num">Цена</th><th></th></tr></thead>
          <tbody>${pubRows}</tbody>
        </table>
      </div>
    </div>
    <div class="panel panel-table">
      <h2>Все подписки</h2>
      ${subs.length
        ? `<table class="table">
             <thead><tr><th>Издание</th><th>Начало</th><th>Мес.</th><th class="num">Сумма</th><th>Статус</th></tr></thead>
             <tbody>${subRows}</tbody>
           </table>`
        : '<p class="empty">Подписок пока нет.</p>'}
    </div>`;
}
