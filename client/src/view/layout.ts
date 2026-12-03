import type { AppState } from '../model/app-model';
import { esc } from './format';

/** Каркас страницы: шапка, уведомление и содержимое текущего экрана. */
export function layout(state: AppState, content: string): string {
  const { user, route } = state;
  const link = (href: string, label: string, active: boolean) =>
    `<a href="${href}" class="nav-link${active ? ' is-active' : ''}">${label}</a>`;

  const nav = [
    link('#/catalog', 'Каталог', route.name === 'catalog' || route.name === 'publication'),
    user ? link('#/subscriptions', 'Мои подписки', route.name === 'subscriptions') : '',
    user?.role === 'ADMIN' ? link('#/admin', 'Управление', route.name === 'admin') : '',
  ].join('');

  const account = user
    ? `<span class="account-name">${esc(user.name)}</span>
       <button class="btn btn-ghost" data-action="logout">Выйти</button>`
    : `<a class="btn btn-ghost" href="#/login">Войти</a>
       <a class="btn btn-primary" href="#/register">Регистрация</a>`;

  const notice = state.notice
    ? `<div class="notice notice-${state.notice.kind}" role="status">
         <span>${esc(state.notice.text)}</span>
         <button class="notice-close" data-action="dismiss" aria-label="Закрыть">&times;</button>
       </div>`
    : '';

  return `
    <header class="topbar">
      <div class="topbar-inner">
        <a href="#/catalog" class="brand">Newzello</a>
        <nav class="nav">${nav}</nav>
        <div class="account">${account}</div>
      </div>
    </header>
    <main class="page${state.loading ? ' is-loading' : ''}">
      ${notice}
      ${content}
    </main>`;
}
