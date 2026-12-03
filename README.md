# Newzello

Прототип (MVP) системы управления подписками на журналы и газеты. Курсовая работа по дисциплине «Архитектура клиент-серверных приложений», РТУ МИРЭА.

Архитектура: микросервисы за API Gateway, единая GraphQL-схема (Apollo Federation 2), MongoDB с отдельной базой на каждый сервис, клиент на TypeScript по шаблону MVC.

## Состав

| Каталог | Назначение | Порт (локально) |
|---|---|---|
| `gateway` | API Gateway: проверка JWT, ограничение частоты, композиция схемы | 4000 |
| `services/auth-service` | Регистрация, вход, выдача JWT | 4001 |
| `services/catalog-service` | Каталог журналов и газет | 4002 |
| `services/subscription-service` | Оформление подписок, расчет цены, график выпусков | 4003 |
| `services/billing-service` | Оплата подписок, сага с компенсацией | 4004 |
| `packages/shared` | Общий код: репозитории, авторизация, каркас подграфа | |
| `client` | Веб-клиент (Vite, TypeScript, MVC) | 5173 / 8080 |
| `deploy/docker` | Dockerfile сервисов и клиента, конфигурация nginx | |
| `deploy/k8s` | Манифесты Kubernetes (kustomize) | |
| `Jenkinsfile` | Конвейер CI/CD | |

## Быстрый запуск без Docker

Нужен Node.js 22. База данных не требуется: сервисы работают с хранилищем в памяти.

```bash
npm install
npm run build
npm test                         # модульные тесты
node scripts/start-local.mjs --with-client
# в другом терминале
npm run e2e                      # сквозной сценарий через шлюз
node scripts/loadtest.mjs catalog    # нагрузка на каталог (RATE, SECONDS)
node scripts/loadtest.mjs order      # оформление и оплата (CLIENTS, ROUNDS)
node scripts/loadtest.mjs ratelimit  # проверка ограничения частоты
```

Для нагрузочных сценариев catalog и order запускайте стек с RATE_CAPACITY=100000 RATE_REFILL=100000, иначе шлюз ограничит частоту запросов с одного адреса.

Клиент откроется на http://127.0.0.1:8080, GraphQL доступен на http://localhost:4000/graphql.

## Запуск в Docker

```bash
docker compose up --build
```

Клиент: http://localhost:8080. Данные хранятся в MongoDB (том `mongo-data`).

## Развертывание в Kubernetes

```bash
kubectl apply -k deploy/k8s
kubectl -n newzello get pods
```

Для minikube образы можно собрать прямо в его Docker: `eval $(minikube docker-env)`, затем `docker compose build` и заменить в манифестах `ghcr.io/ultimultigamer/newzello/<имя>:latest` на `newzello/<имя>:local`. Ingress ожидает хост `newzello.local`.

## Учетные записи и тестовые данные

* Администратор: `admin@newzello.local` / `admin123` (меняется переменными `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
* Карта для успешной оплаты: `4111 1111 1111 1111`.
* Карта, по которой банк откажет: `4000 0000 0000 0002`.

## Переменные окружения

| Переменная | Где | Значение по умолчанию |
|---|---|---|
| `STORAGE` | сервисы | `mongo`; `memory` включает хранилище в памяти |
| `MONGO_URL`, `MONGO_DB` | сервисы | `mongodb://localhost:27017`, своя база у каждого сервиса |
| `JWT_SECRET` | auth-service, gateway | `dev-secret-change-me` |
| `INTERNAL_TOKEN` | сервисы | `dev-internal-token` |
| `CATALOG_URL`, `SUBSCRIPTION_URL` | subscription-service, billing-service | адреса соседних сервисов |
| `RATE_CAPACITY`, `RATE_REFILL` | gateway | 60 запросов, 10 запросов в секунду |
