import bcrypt from 'bcryptjs';
import { badInput, type Repository, type Role } from '@newzello/shared';

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  createdAt: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function toPublic(user: User): PublicUser {
  const { passwordHash: _hidden, ...rest } = user;
  return rest;
}

/** Модель предметной области «Пользователь»: регистрация и проверка пароля. */
export class UserModel {
  constructor(private readonly users: Repository<User>) {}

  async register(email: string, password: string, name: string, role: Role = 'READER'): Promise<PublicUser> {
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) throw badInput('Некорректный адрес электронной почты');
    if (password.length < 6) throw badInput('Пароль должен содержать не менее 6 символов');
    if (name.trim().length < 2) throw badInput('Укажите имя');
    if (await this.users.findOne({ email: normalized })) {
      throw badInput('Пользователь с такой почтой уже зарегистрирован');
    }
    const user = await this.users.insert({
      email: normalized,
      name: name.trim(),
      role,
      passwordHash: await bcrypt.hash(password, 10),
      createdAt: new Date().toISOString(),
    });
    return toPublic(user);
  }

  async authenticate(email: string, password: string): Promise<PublicUser> {
    const user = await this.users.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw badInput('Неверная почта или пароль');
    }
    return toPublic(user);
  }

  async findById(id: string): Promise<PublicUser | null> {
    const user = await this.users.findById(id);
    return user ? toPublic(user) : null;
  }

  /** Первичное наполнение: учетная запись администратора. */
  async seedAdmin(): Promise<void> {
    const email = process.env.ADMIN_EMAIL ?? 'admin@newzello.local';
    if (await this.users.findOne({ email })) return;
    await this.register(email, process.env.ADMIN_PASSWORD ?? 'admin123', 'Администратор', 'ADMIN');
  }
}
