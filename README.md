# Fora Видеочат

Групповой видеозвонок до 4 участников с текстовым чатом. WebRTC mesh-топология с сигнализацией через Socket.io.

## Стек технологий

- **Клиент:** React 18, React Router 6, Socket.io-client, Vite
- **Сервер:** Node.js, Express, Socket.io, UUID
- **Тестирование:** Vitest (unit), Playwright (E2E)
- **Архитектура:** WebRTC mesh (P2P), in-memory хранение комнат

## Возможности

- Создание и присоединение к комнатам по ссылке
- Видео и аудио WebRTC-звонок (до 4 участников)
- Текстовый чат с историей сообщений
- Управление камерой (аппаратное выключение) и микрофоном
- Системные уведомления (вход/выход участников)
- Список участников с состоянием устройств
- Копирование ссылки-приглашения
- Тёмная тема, адаптивная сетка видео

## Установка

```bash
# Установка зависимостей (npm workspaces)
npm install
```

## Запуск (разработка)

```bash
# Запустить клиент и сервер одновременно
npm run dev

# Или по отдельности:
# Терминал 1 — Сервер (порт 3001)
cd server && npm run dev

# Терминал 2 — Клиент (порт 5173)
cd client && npm run dev
```

Откройте http://localhost:5173 в браузере.

## Тестирование в локальной сети (LAN)

WebRTC (`getUserMedia`) требует **HTTPS** на всех адресах, кроме `localhost`.
Команда `dev:lan` автоматически включает самоподписанный SSL-сертификат через Vite.

```bash
# Запустить клиент (HTTPS) и сервер, доступные по локальной сети
npm run dev:lan
```

Откройте `https://<IP-адрес-хоста>:5173` на любом устройстве в той же сети.

> **⚠️ Предупреждение браузера**: при первом подключении браузер покажет предупреждение
> о самоподписанном сертификате. Нажмите «Дополнительно» → «Перейти на сайт» (или аналог).
> Это нужно сделать один раз на каждом устройстве.

## Сборка для production

```bash
# Собрать клиент
npm run build -w client

# Запустить сервер (раздаёт собранный клиент)
npm start
```

Сервер автоматически раздаёт статику из `client/dist/` и обрабатывает SPA-маршруты.

## Тестирование

```bash
# Unit-тесты сервера (54 теста)
npm test
```

## Структура проекта

```
fora-videochat/
├── client/                  # React SPA
│   ├── src/
│   │   ├── components/      # LobbyPage, RoomPage, VideoGrid, SelfView, ControlBar, ChatPanel...
│   │   ├── hooks/           # useSocket, useMediaDevices, useWebRTC, useChat
│   │   ├── context/         # RoomContext (глобальное состояние)
│   │   └── utils/           # constants, validation
│   └── vite.config.js       # Proxy /socket.io → :3001
├── server/                  # Node.js + Socket.io
│   ├── src/
│   │   ├── index.js         # Express + Socket.io сервер
│   │   ├── RoomManager.js   # Управление комнатами (in-memory)
│   │   ├── socketHandlers.js # Обработчики Socket.io событий
│   │   └── validation.js    # Валидация, санитизация
│   └── __tests__/           # Vitest unit-тесты
├── docs/                    # Проектная документация (PRD, TDD, план)
└── package.json             # npm workspaces (root)
```

## Socket.io протокол

### Клиент → Сервер

| Событие                | Данные                          | Описание                      |
| ---------------------- | ------------------------------- | ----------------------------- |
| `room:join`            | `{ roomId, name }` + callback   | Присоединение к комнате       |
| `room:leave`           | —                               | Выход из комнаты              |
| `room:media-state`     | `{ audio, video }`              | Изменение состояния устройств |
| `chat:message`         | `{ text }`                      | Отправка сообщения            |
| `signal:offer`         | `{ targetSocketId, offer }`     | WebRTC offer                  |
| `signal:answer`        | `{ targetSocketId, answer }`    | WebRTC answer                 |
| `signal:ice-candidate` | `{ targetSocketId, candidate }` | ICE candidate                 |

### Сервер → Клиент

| Событие                             | Данные                                        | Описание            |
| ----------------------------------- | --------------------------------------------- | ------------------- |
| `room:joined`                       | `{ socketId, name, audio, video }`            | Новый участник      |
| `room:user-left`                    | `{ socketId, name }`                          | Участник вышел      |
| `room:media-state`                  | `{ socketId, audio, video }`                  | Смена устройств     |
| `chat:history`                      | `[{ id, sender, text, timestamp, isSystem }]` | История чата        |
| `chat:message`                      | `{ id, sender, text, timestamp, isSystem }`   | Новое сообщение     |
| `signal:offer/answer/ice-candidate` | SDP/ICE данные                                | WebRTC сигнализация |

## Известные ограничения

- **Mesh-топология**: максимум 4 участника (каждый подключён к каждому)
- **Нет TURN-сервера**: может не работать за строгими NAT/фаерволами
- **Только десктоп**: минимальная ширина 1024px, нет мобильной адаптации
- **In-memory хранение**: данные теряются при перезапуске сервера
- **Нет аутентификации**: любой может присоединиться по ссылке

## Автор

**Асылжан Саринов (Ahmedok)** — ForaSoft тестовое задание
