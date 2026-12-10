# SmartTask AI — проект мастер-класса

Локальный органайзер на Next.js, TypeScript и PostgreSQL. Задачи можно вести вручную или извлекать из заметок через OpenAI. Квадранты Кови помогают разделять важность и срочность.

## Материалы участника

- [Презентация (PDF)](docs/SmartTask_AI_masterclass_v3.pdf), [практикум](docs/WORKSHOP.md), [техническое задание](TZ.md) и [план MVP](PLAN.md).
- [Критерии приёмки](ACCEPTANCE.md), [ревью и тестирование](docs/REVIEW.md) и [итоговая приёмка](docs/FINAL_REPORT.md).

## Локальная конфигурация

Для запуска создай в корне проекта локальный файл `.env`. Минимальные настройки:

```dotenv
POSTGRES_PASSWORD=YOUR_LOCAL_DB_PASSWORD
DATABASE_URL=postgresql://smarttask:YOUR_LOCAL_DB_PASSWORD@127.0.0.1:55433/smarttask
```

Замени `YOUR_LOCAL_DB_PASSWORD` в обоих значениях на свой локальный пароль. Если в пароле есть специальные символы, в `DATABASE_URL` используй URL-кодирование. Для Docker `DATABASE_URL` не требуется: контейнер формирует его сам. Ручные задачи работают без ключа OpenAI.

## Локальная разработка

Используй Node.js 24 LTS (точная версия в `.nvmrc`) и Docker Compose. Локальный `DATABASE_URL` должен использовать тот же порт и данные БД, что и dev Compose.

```bash
npm ci
docker compose -f compose.yaml -f compose.dev.yaml up -d --wait db
npm run db:generate
npm run db:migrate
npm run dev -- --hostname 127.0.0.1 --port 3011
```

Открой `http://127.0.0.1:3011`. Команды проверки: `npm run lint`, `npm run typecheck`, `npm run build`. Базовый `compose.yaml` не публикует порт БД, а `compose.dev.yaml` открывает `127.0.0.1:55433` для локальной разработки.

Для добавления трёх демонстрационных задач запусти `npm run db:seed` явно. Повторный запуск не дублирует существующие примеры. Проверка подключения приложения к PostgreSQL: `curl -fsS http://127.0.0.1:3011/api/health`.

Для ИИ заполни `AI_API_KEY` отдельным ключом приложения и укажи в `AI_MODEL` доступную этому проекту модель с поддержкой OpenAI Responses API и JSON mode (`json_object`). Перезапусти Next.js после изменения `.env`. `APP_TIMEZONE` определяет календарную дату для относительных сроков. Без настройки ИИ ручная работа с задачами доступна.

## Запуск в Docker

Из корня проекта, с заполненным `.env` и свободным `APP_PORT`:

```bash
docker compose config --quiet
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:3011/api/health
```

Приложение доступно только на `127.0.0.1` (порт `3011` по умолчанию). Авторизации нет: не публикуй его в интернете. PostgreSQL не публикует порт в базовой конфигурации. Контейнер приложения формирует URL БД с адресом `db:5432` и экранирует специальные символы учётных данных; хостовый `DATABASE_URL` нужен только для локальной разработки. Существующий volume `smarttask-live_postgres-data` используется повторно; изменение `POSTGRES_PASSWORD` в `.env` не меняет пароль уже инициализированной БД.

- Миграции применяются автоматически перед стартом Next.js. Для диагностики: `docker compose ps` и `docker compose logs --tail=50 app db`.
- Демонстрационные записи добавляются явно: `docker compose exec app sh -ec '. docker/database-env.sh; npm run db:seed'`.
- Остановка: `docker compose down`. При следующем `docker compose up -d --wait` данные останутся; не добавляй `-v`.
- Для возврата к dev-режиму сперва останови контейнерный запуск, затем используй явный `compose.dev.yaml` и запускай только сервис `db`.
