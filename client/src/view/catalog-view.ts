import type { AppState } from '../model/app-model';
import type { Publication } from '../model/types';
import { esc, PERIODICITY_LABEL, rub, TYPE_LABEL } from './format';

function card(p: Publication): string {
  return `
    <a class="pub-card" href="#/publication/${esc(p.id)}">
      <div class="pub-cover pub-cover-${p.type.toLowerCase()}">
        <h3 class="pub-cover-title">${esc(p.title)}</h3>
      </div>
      <div class="pub-body">
        <p class="pub-meta">${TYPE_LABEL[p.type]}, выходит ${PERIODICITY_LABEL[p.periodicity]}</p>
        <p class="pub-desc">${esc(p.description)}</p>
        <p class="pub-price">от ${rub(p.pricePerMonth * 0.8)} в месяц</p>
      </div>
    </a>`;
}

export function catalogView(state: AppState): string {
  const { filter, categories, publications } = state;
  const option = (value: string, label: string, current?: string) =>
    `<option value="${esc(value)}"${current === value ? ' selected' : ''}>${esc(label)}</option>`;

  const list = publications.length
    ? `<div class="pub-grid">${publications.map(card).join('')}</div>`
    : `<p class="empty">По вашему запросу изданий не нашлось. Измените условия поиска.</p>`;

  return `
    <section class="intro">
      <h1>Подписка на журналы и газеты</h1>
      <p class="lead">Выберите издание, срок и способ доставки. Стоимость пересчитывается сразу, оплатить можно картой.</p>
    </section>
    <form class="filters" data-form="filter">
      <label class="field field-grow">
        <span>Поиск</span>
        <input type="search" name="search" placeholder="Название, издатель или тема" value="${esc(filter.search ?? '')}" />
      </label>
      <label class="field">
        <span>Тип</span>
        <select name="type">
          ${option('', 'Все', filter.type ?? '')}
          ${option('MAGAZINE', 'Журналы', filter.type)}
          ${option('NEWSPAPER', 'Газеты', filter.type)}
        </select>
      </label>
      <label class="field">
        <span>Рубрика</span>
        <select name="category">
          ${option('', 'Все рубрики', filter.category ?? '')}
          ${categories.map((c) => option(c, c, filter.category)).join('')}
        </select>
      </label>
      <button class="btn btn-primary" type="submit">Найти</button>
    </form>
    <p class="result-count">Найдено изданий: ${publications.length}</p>
    ${list}`;
}
