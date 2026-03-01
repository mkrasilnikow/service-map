# Service Map Editor

> [English version](./README.en.md)

Интерактивный редактор архитектурных карт микросервисов. Позволяет визуально проектировать, редактировать и экспортировать схемы сервисной архитектуры прямо в браузере.

## О проекте

Service Map Editor — это клиентское SPA-приложение на React + TypeScript для построения диаграмм микросервисной архитектуры. Основные возможности:

- **Визуальный редактор** — SVG-холст с drag & drop узлов и интерактивными связями
- **7 типов сервисов** — Spring Boot, Node.js, MongoDB, Kafka, Redis, PostgreSQL, External
- **7 типов интеграций** — REST, SOAP, gRPC, GraphQL, pub/sub, db, cache (отображаются как бейджи на стрелках)
- **Группировка по namespace** — сервисы с одинаковым namespace обводятся пунктирным прямоугольником
- **Импорт/Экспорт** — service-schema JSON, schema-export JSON, Mermaid (.md), PDF (A3 landscape)
- **Светлая/тёмная тема** — переключение через кнопку в тулбаре, сохранение в localStorage
- **Горячие клавиши** — Delete/Backspace для удаления, Escape для сброса режима
- **Авто-layout** — автоматическое распределение узлов при импорте service-schema

## Быстрый старт (локальный запуск)

```bash
# Клонировать репозиторий
git clone https://github.com/mkrasilnikow/service-map.git
cd service-map

# Установить зависимости
npm install

# Запустить dev-сервер
npm run dev
```

Приложение будет доступно по адресу `http://localhost:5173`.

### Команды

| Команда           | Описание                          |
| ----------------- | --------------------------------- |
| `npm run dev`     | Запуск dev-сервера с HMR          |
| `npm run build`   | Сборка для production             |
| `npm run preview` | Превью production-сборки          |
| `npm run lint`    | Проверка кода через ESLint        |

## Деплой на Vercel

Проект готов к деплою на Vercel без дополнительной настройки:

1. Импортируйте репозиторий в [Vercel Dashboard](https://vercel.com/new).
2. Vercel автоматически определит Vite-фреймворк и применит настройки из `vercel.json`.
3. Нажмите **Deploy**.

Или через CLI:

```bash
npx vercel --prod
```

## Как добавить новый тип сервиса

Добавление нового типа не требует правок в компонентах — достаточно двух шагов:

### Шаг 1 — Добавить ключ типа

В файле `src/types/index.ts` добавьте новый ключ в union `NodeTypeKey`:

```typescript
export type NodeTypeKey =
  | 'spring-boot'
  | 'nodejs'
  // ...
  | 'my-new-type';  // ← добавить здесь
```

### Шаг 2 — Добавить конфигурацию

В файле `src/constants/nodeTypes.ts` добавьте запись в объект `NODE_TYPES`:

```typescript
'my-new-type': {
  label: 'My Service',
  color: '#a78bfa',        // основной цвет (акцент)
  bgLight: '#ede9fe',      // фон карточки (светлая тема)
  bgDark: '#1e1044',       // фон карточки (тёмная тема)
  borderLight: '#8b5cf6',  // рамка (светлая тема)
  borderDark: '#8b5cf6',   // рамка (тёмная тема)
  icon: '🔮',             // иконка-эмодзи
  dashed: false,           // пунктирная рамка (опционально)
},
```

Всё — новый тип появится в модалке добавления, селекторе типов в sidebar и в легенде.

## Формат файла services

Для импорта архитектуры используется формат `services`:

```json
{
  "version": "1.0",
  "services": [
    {
      "id": "user-service",
      "name": "User Service",
      "type": "spring-boot",
      "namespace": "backend",
      "integrations": [
        {
          "target": "postgres-users",
          "type": "db",
          "label": "read/write"
        }
      ]
    },
    {
      "id": "postgres-users",
      "name": "Users DB",
      "type": "postgresql",
      "namespace": "databases"
    }
  ]
}
```

### Поля сервиса

| Поле           | Тип      | Обязательное | Описание                                               |
| -------------- | -------- | ------------ | ------------------------------------------------------ |
| `id`           | string   | да           | Уникальный идентификатор                                |
| `name`         | string   | да           | Отображаемое имя                                       |
| `type`         | string   | да           | Тип: `spring-boot`, `nodejs`, `mongodb`, `kafka`, `redis`, `postgresql`, `external` |
| `namespace`    | string   | нет          | Группировка (отображается как пунктирный прямоугольник) |
| `integrations` | array    | нет          | Список исходящих связей                                |

### Поля интеграции

| Поле     | Тип    | Обязательное | Описание                                                  |
| -------- | ------ | ------------ | --------------------------------------------------------- |
| `target` | string | да           | ID целевого сервиса                                       |
| `type`   | string | нет          | Тип: `REST`, `SOAP`, `gRPC`, `GraphQL`, `pub/sub`, `db`, `cache` |
| `label`  | string | нет          | Подпись на стрелке                                        |

Полный пример: [`examples/service-schema-example.json`](./examples/service-schema-example.json)

## Горячие клавиши

| Клавиша            | Действие                                    |
| ------------------ | ------------------------------------------- |
| `Delete` / `Backspace` | Удалить выделенный узел или связь       |
| `Escape`           | Сбросить режим, снять выделение             |

## Структура проекта

```
src/
  components/
    Canvas/           # SVG-холст с нодами, рёбрами и namespace-группами
    Toolbar/          # Панель инструментов (режимы, кнопки, тема)
    Sidebar/          # Панель свойств выделенного элемента
    NodeCard/         # Визуальный компонент одного узла
    EdgeLine/         # Визуальный компонент связи с бейджем типа
    modals/
      AddNodeModal/   # Модалка добавления узла
      ExportModal/    # Модалка экспорта (Mermaid, JSON, PDF)
      ImportModal/    # Модалка импорта (service-schema, schema-export)
  hooks/
    useGraph.ts       # Логика графа (узлы, рёбра, CRUD, selection)
    useDrag.ts        # Drag & drop узлов на SVG-холсте
    useKeyboard.ts    # Горячие клавиши
  types/
    index.ts          # TypeScript-типы и интерфейсы
  constants/
    nodeTypes.ts      # Конфигурация типов узлов (цвета, иконки)
    edgeTypes.ts      # Конфигурация типов интеграций
  utils/
    layout.ts         # Авто-layout алгоритм (LR)
    export.ts         # Экспорт в Mermaid, PDF, schema-export JSON
    import.ts         # Импорт service-schema и schema-export
    schema.ts         # JSON Schema валидация service-schema
  App.tsx             # Корневой компонент
  main.tsx            # Точка входа
  index.css           # Глобальные стили и CSS-переменные для тем
```
