export function loginView(): string {
  return `
    <form class="panel auth-panel" data-form="login">
      <h1>Вход</h1>
      <label class="field"><span>Электронная почта</span><input type="email" name="email" required autocomplete="email" /></label>
      <label class="field"><span>Пароль</span><input type="password" name="password" required autocomplete="current-password" /></label>
      <button class="btn btn-primary btn-wide" type="submit">Войти</button>
      <p class="muted">Нет учетной записи? <a href="#/register">Зарегистрируйтесь</a></p>
    </form>`;
}

export function registerView(): string {
  return `
    <form class="panel auth-panel" data-form="register">
      <h1>Регистрация</h1>
      <label class="field"><span>Имя</span><input name="name" required minlength="2" autocomplete="name" /></label>
      <label class="field"><span>Электронная почта</span><input type="email" name="email" required autocomplete="email" /></label>
      <label class="field"><span>Пароль, не короче 6 символов</span><input type="password" name="password" required minlength="6" autocomplete="new-password" /></label>
      <button class="btn btn-primary btn-wide" type="submit">Создать учетную запись</button>
      <p class="muted">Уже зарегистрированы? <a href="#/login">Войдите</a></p>
    </form>`;
}
