# Technical Design Document — Video Chat Room

|                  |                                 |
| ---------------- | ------------------------------- |
| **Документ**     | Technical Design Document (TDD) |
| **Версия**       | 1.0                             |
| **PRD**          | `prd-video-chat-room.md` v1.0   |
| **feature-name** | `video-chat-room`               |

> Документ описывает **как** реализовать видеочат-комнату. Архитектурные решения зафиксированы по итогам дизайн-интервью.

---

## 1. Overview / Контекст

### Цель

Реализовать веб-приложение для группового видеозвонка (до 4 участников) со встроенным текстовым чатом. Пользователь вводит имя, создаёт комнату или присоединяется по ссылке-приглашению. Без регистрации, без авторизации, без серверного хранения между сессиями.

### Ограничения

- **Стек зафиксирован**: JavaScript (ES6+), Node.js, React, Socket.io, WebRTC
- **Топология**: WebRTC mesh (P2P), без SFU/TURN
- **Максимум участников**: 4 (6 P2P-соединений)
- **Хранение**: только в памяти сервера, без БД
- **Браузеры**: Chrome 100+, Firefox 100+, Edge 100+ (десктоп, ≥1024px)
- **Язык интерфейса**: русский (без i18n)

### Ссылки

- PRD: `prd-video-chat-room.md`
- Референс UX: `https://chat.forasoft.com`

---

## 2. Current Architecture & Codebase Summary

### Текущее состояние

Проект является **greenfield** — существующей кодовой базы нет. Репозиторий содержит только документацию:

| Файл                     | Назначение                            |
| ------------------------ | ------------------------------------- |
| `prd-video-chat-room.md` | Product Requirements Document         |
| `prd-design.mdc`         | Правило генерации TDD                 |
| `prd-tasks.mdc`          | Правило генерации Implementation Plan |
| `README.md`              | Заготовка README                      |

### Принятые технологические решения

| Решение               | Выбор                                                                          |
| --------------------- | ------------------------------------------------------------------------------ |
| Структура проекта     | Монорепо: `client/` (Vite + React) + `server/` (Node.js + Express + Socket.io) |
| Язык                  | JavaScript (ES6+) — без TypeScript                                             |
| Клиентский роутинг    | React Router: `/` (лобби), `/room/:roomId` (комната)                           |
| Управление состоянием | React Context + `useReducer` + custom hooks                                    |
| ID комнат             | UUID v4 (генерируется на клиенте, сервер валидирует формат)                    |
| Сервер                | Express + Socket.io на одном HTTP-сервере                                      |
| Dev-режим             | Vite dev server (:5173) + Express (:3001), Vite проксирует Socket.io           |
| Production            | Express раздаёт `client/dist/` + Socket.io с одного порта                      |

---

## 3. Proposed Architecture / High-Level Design

### Диаграмма компонентов

```mermaid
graph TB
    subgraph "Browser (Client)"
        UI["React App<br/>(Vite + React Router)"]
        WH["useWebRTC Hook"]
        SH["useSocket Hook"]
        CH["useChat Hook"]
        MH["useMediaDevices Hook"]
        RC["RoomContext<br/>(useReducer)"]

        UI --> RC
        UI --> WH
        UI --> SH
        UI --> CH
        UI --> MH
        WH --> RC
        SH --> RC
        CH --> RC
        MH --> RC
    end

    subgraph "Server (Node.js)"
        EX["Express<br/>(Static files + SPA fallback)"]
        SIO["Socket.io Server"]
        RM["RoomManager<br/>(In-memory Map)"]

        EX --> SIO
        SIO --> RM
    end

    SH <-->|"Socket.io<br/>(WebSocket)"| SIO
    WH <-->|"WebRTC<br/>(P2P media streams)"| WH2["Other Browser's useWebRTC"]

    style UI fill:#4A90D9,color:#fff
    style SIO fill:#E67E22,color:#fff
    style RM fill:#27AE60,color:#fff
    style WH fill:#8E44AD,color:#fff
```

### Структура файлов

```
fora-videochat/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── LobbyPage.jsx          # Стартовый экран (ввод имени, создание комнаты)
│   │   │   ├── RoomPage.jsx            # Экран комнаты (оркестратор)
│   │   │   ├── VideoGrid.jsx           # Сетка видеоплиток (1–4 удалённых)
│   │   │   ├── VideoTile.jsx           # Одна плитка (видео + имя + индикаторы)
│   │   │   ├── SelfView.jsx            # PiP собственного видео
│   │   │   ├── ControlBar.jsx          # Панель управления (мик, камера, выход, копировать ссылку)
│   │   │   ├── ChatPanel.jsx           # Правая панель: чат + список участников
│   │   │   ├── ChatMessage.jsx         # Одно сообщение (пользовательское / системное)
│   │   │   ├── ParticipantList.jsx     # Список участников
│   │   │   └── ErrorScreen.jsx         # Экраны ошибок (комната полна, нет WebRTC, сервер недоступен)
│   │   ├── hooks/
│   │   │   ├── useSocket.js            # Подключение и события Socket.io
│   │   │   ├── useWebRTC.js            # Управление PeerConnection'ами и медиа
│   │   │   ├── useChat.js              # Сообщения чата
│   │   │   └── useMediaDevices.js      # getUserMedia, toggle mic/camera
│   │   ├── context/
│   │   │   └── RoomContext.jsx         # React Context + useReducer
│   │   ├── utils/
│   │   │   ├── validation.js           # Валидация имени, сообщений
│   │   │   └── constants.js            # Константы (MAX_PARTICIPANTS, STUN config, etc.)
│   │   ├── App.jsx                     # React Router setup
│   │   ├── main.jsx                    # Entry point
│   │   └── index.css                   # Глобальные стили
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── server/
│   ├── src/
│   │   ├── index.js                    # Entry point: Express + Socket.io setup
│   │   ├── socketHandlers.js           # Обработчики Socket.io событий
│   │   ├── RoomManager.js             # Класс управления комнатами (Map)
│   │   └── validation.js              # Серверная валидация имён и сообщений
│   ├── __tests__/
│   │   ├── RoomManager.test.js
│   │   ├── validation.test.js
│   │   └── socketHandlers.test.js
│   └── package.json
├── prds/
│   └── video-chat-room/
│       └── design-video-chat-room.md   # Этот документ
├── prd-video-chat-room.md
├── prd-design.mdc
├── prd-tasks.mdc
└── README.md
```

---

## 4. Components & Interfaces

### 4.1. Server: `RoomManager`

**Ответственность**: Управление жизненным циклом комнат, участников и истории чата в памяти.

```javascript
/**
 * Внутренняя структура данных:
 *
 * rooms: Map<roomId, {
 *   participants: Map<socketId, { name: string, audio: boolean, video: boolean }>,
 *   chatHistory: Array<{
 *     id: string,
 *     sender: string | null,
 *     text: string,
 *     timestamp: number,
 *     isSystem: boolean
 *   }>
 * }>
 */

class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  // Создать комнату, если не существует
  ensureRoom(roomId)  // → void

  // Добавить участника. Возвращает false, если комната полна
  addParticipant(roomId, socketId, name)
  // → { success: boolean, participants: Map | null }

  // Удалить участника. Если комната пуста — удалить её
  removeParticipant(roomId, socketId)
  // → { removed: boolean, roomDeleted: boolean, name: string }

  // Получить список участников
  getParticipants(roomId)  // → Map<socketId, ParticipantInfo> | null

  // Получить размер комнаты
  getRoomSize(roomId)  // → number

  // Обновить медиа-состояние участника
  updateMediaState(roomId, socketId, { audio, video })  // → void

  // Добавить сообщение в историю чата
  addChatMessage(roomId, message)  // → void

  // Получить историю чата
  getChatHistory(roomId)  // → Array<ChatMessage>

  // Найти комнату по socketId
  findRoomBySocket(socketId)  // → roomId | null
}
```

**Константы**:

```javascript
const MAX_PARTICIPANTS = 4;
const MAX_NAME_LENGTH = 30;
const MAX_MESSAGE_LENGTH = 1000; // разумный лимит
```

---

### 4.2. Server: `socketHandlers`

**Ответственность**: Обработка входящих Socket.io событий, делегирование в RoomManager.

| Событие (входящее)     | Обработка                                                               | Ответные события                                                                          |
| ---------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `room:join`            | Валидация имени → `ensureRoom` → `addParticipant` → join Socket.io room | `room:joined` (отправителю), `room:user-joined` (остальным), `chat:history` (отправителю) |
| `room:leave`           | `removeParticipant` → leave Socket.io room                              | `room:user-left` (остальным)                                                              |
| `disconnect`           | То же, что `room:leave`                                                 | `room:user-left` (остальным)                                                              |
| `signal:offer`         | Переслать конкретному сокету                                            | `signal:offer` (целевому)                                                                 |
| `signal:answer`        | Переслать конкретному сокету                                            | `signal:answer` (целевому)                                                                |
| `signal:ice-candidate` | Переслать конкретному сокету                                            | `signal:ice-candidate` (целевому)                                                         |
| `chat:message`         | Валидация → `addChatMessage` → broadcast                                | `chat:message` (всем в комнате)                                                           |
| `room:media-state`     | `updateMediaState` → broadcast                                          | `room:media-state` (остальным)                                                            |

---

### 4.3. Client: React Components

#### `<App />` — Корневой компонент

```
Routes:
  "/" → <LobbyPage />
  "/room/:roomId" → <RoomPage />
```

#### `<LobbyPage />`

- **Props/State**: `roomId` (из query param `?join=<id>`, если переход по invite-ссылке)
- **Поведение**:
  - Поле ввода имени (валидация: 1–30 символов, без спецсимволов)
  - Кнопка «Создать комнату» (если нет `?join=`): генерирует UUID → навигация на `/room/:newUUID`
  - Кнопка «Войти» (если есть `?join=<id>`): навигация на `/room/:roomId`
  - Имя передаётся через React Router state

#### `<RoomPage />`

- **Состояние**: подключение к Socket.io, вход в комнату, инициализация WebRTC
- **Рендер**: `<VideoGrid>` + `<SelfView>` + `<ControlBar>` + `<ChatPanel>`
- **Жизненный цикл**:
  1. Получить `roomId` из URL params, имя из router state
  2. Если имя отсутствует → редирект на `/?join=<roomId>`
  3. Подключить Socket.io → emit `room:join`
  4. По `room:joined` → запустить `getUserMedia` → инициировать PeerConnections к существующим участникам
  5. Cleanup: `room:leave` при unmount, `beforeunload`

#### `<VideoGrid />`

- **Props**: `remoteStreams: Map<socketId, { stream, name, audio, video }>`
- CSS Grid с классами `grid-1`, `grid-2`, `grid-3`, `grid-4`

#### `<VideoTile />`

- **Props**: `stream`, `name`, `audioEnabled`, `videoEnabled`
- При `videoEnabled=false` → заглушка (силуэт + имя)
- При `audioEnabled=false` → иконка перечёркнутого микрофона

#### `<SelfView />`

- **Props**: `localStream`, `audioEnabled`, `videoEnabled`
- Плавающий PiP в правом нижнем углу видеосетки

#### `<ControlBar />`

- **Props**: callbacks `onToggleMic`, `onToggleCamera`, `onLeave`, `onCopyLink`
- Три кнопки + кнопка копирования ссылки
- Визуальное состояние кнопок отражает текущий статус (active/muted)

#### `<ChatPanel />`

- **Включает**: `<ParticipantList />` + список `<ChatMessage />` + поле ввода
- Автопрокрутка к последнему сообщению

---

### 4.4. Client: Custom Hooks

#### `useSocket()`

```javascript
function useSocket() {
  // Возвращает:
  return {
    socket, // Socket.io instance (или null)
    isConnected, // boolean
    error, // string | null ('server-unavailable')
    emit, // обёртка над socket.emit
    on, // обёртка над socket.on (с авто-cleanup)
  };
}
```

- Подключается к серверу при монтировании `<RoomPage />`
- При ошибке подключения → устанавливает `error = 'server-unavailable'`
- **Auto-reconnect отключён**: `io({ reconnection: false })`

#### `useWebRTC(socket, roomId, localStream)`

```javascript
function useWebRTC(socket, roomId, localStream) {
  // Возвращает:
  return {
    remoteStreams, // Map<socketId, MediaStream>
    peerStates, // Map<socketId, { name, audio, video }>
  };
}
```

- **При `room:joined`** (список существующих участников):
  1. Для каждого существующего участника: создать `RTCPeerConnection`
  2. Добавить локальные треки (`addTrack`)
  3. Создать offer → emit `signal:offer`
  4. Слушать `signal:answer`, `signal:ice-candidate`
- **При `room:user-joined`** (новый участник пришёл):
  1. Создать `RTCPeerConnection` для нового участника
  2. Ждать входящий offer через `signal:offer`
  3. Создать answer → emit `signal:answer`
- **При `room:user-left`**: закрыть и удалить `RTCPeerConnection`
- **ICE конфигурация**:

```javascript
const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};
```

#### `useMediaDevices()`

```javascript
function useMediaDevices() {
  return {
    localStream, // MediaStream | null
    audioEnabled, // boolean
    videoEnabled, // boolean
    toggleAudio, // () => void — track.enabled toggle
    toggleVideo, // () => void — track.stop() / getUserMedia re-acquire
    error, // 'permission-denied' | 'no-devices' | null
    initMedia, // () => Promise<void> — запрос getUserMedia
  };
}
```

**Логика toggleVideo** (критичный аспект — PRD требует, чтобы лампочка камеры гасла):

```javascript
async function toggleVideo() {
  if (videoEnabled) {
    // Выключение: STOP track (освобождает камеру, гаснет лампочка)
    const videoTrack = localStream.getVideoTracks()[0];
    videoTrack.stop();
    localStream.removeTrack(videoTrack);

    // Заменить трек на null у всех peer connections
    for (const pc of peerConnections.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(null);
    }
    setVideoEnabled(false);
  } else {
    // Включение: re-acquire камеру
    const newStream = await navigator.mediaDevices.getUserMedia({
      video: true,
    });
    const newTrack = newStream.getVideoTracks()[0];
    localStream.addTrack(newTrack);

    // Заменить null-трек на новый у всех peer connections
    for (const pc of peerConnections.values()) {
      const sender = pc
        .getSenders()
        .find((s) => s.track === null || s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newTrack);
    }
    setVideoEnabled(true);
  }
}
```

**Логика toggleAudio** (проще — не нужно освобождать устройство):

```javascript
function toggleAudio() {
  const audioTrack = localStream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.enabled = !audioTrack.enabled;
    setAudioEnabled(audioTrack.enabled);
  }
}
```

#### `useChat(socket)`

```javascript
function useChat(socket) {
  return {
    messages, // Array<{ id, sender, text, timestamp, isSystem }>
    sendMessage, // (text: string) => void
  };
}
```

- Слушает `chat:history` (при входе) и `chat:message` (новые)
- `sendMessage` валидирует на клиенте → emit `chat:message`

---

## 5. Data Model & DB Changes

### Серверное хранение (в памяти)

БД не используется. Все данные хранятся в `Map` внутри `RoomManager`:

```javascript
// Структура rooms Map
rooms = new Map([
  [
    "550e8400-e29b-41d4-a716-446655440000",
    {
      participants: new Map([
        ["socket_abc123", { name: "Алекс", audio: true, video: true }],
        ["socket_def456", { name: "Мария", audio: true, video: false }],
      ]),
      chatHistory: [
        {
          id: "msg_1",
          sender: "Алекс",
          text: "Привет всем!",
          timestamp: 1719280000000,
          isSystem: false,
        },
        {
          id: "msg_sys_1",
          sender: null,
          text: "Мария присоединилась к комнате",
          timestamp: 1719280005000,
          isSystem: true,
        },
      ],
    },
  ],
]);
```

### Клиентское хранение

Клиент **ничего не сохраняет** между перезагрузками (без localStorage, sessionStorage, cookies). Состояние хранится только в React state/context на время жизни вкладки.

### Миграции

Не применимо — нет БД.

---

## 6. API / Contracts

### 6.1. Socket.io Events — Client → Server

#### `room:join`

```javascript
// Client emit:
socket.emit(
  "room:join",
  {
    roomId: "550e8400-...", // string, UUID v4
    name: "Алекс", // string, 1–30 символов
  },
  callback,
);

// Server acknowledgement callback:

// Успех:
callback({
  success: true,
  participants: [
    { socketId: "socket_abc123", name: "Мария", audio: true, video: true },
  ],
});

// Ошибка (комната полна):
callback({
  success: false,
  error: "room-full",
});

// Ошибка (невалидное имя):
callback({
  success: false,
  error: "invalid-name",
});
```

#### `room:leave`

```javascript
socket.emit("room:leave");
// Нет payload — сервер определяет комнату по socketId
```

#### `signal:offer`

```javascript
socket.emit("signal:offer", {
  targetSocketId: "socket_def456",
  offer: {
    /* RTCSessionDescription */
  },
});
```

#### `signal:answer`

```javascript
socket.emit("signal:answer", {
  targetSocketId: "socket_abc123",
  answer: {
    /* RTCSessionDescription */
  },
});
```

#### `signal:ice-candidate`

```javascript
socket.emit("signal:ice-candidate", {
  targetSocketId: "socket_def456",
  candidate: {
    /* RTCIceCandidate */
  },
});
```

#### `chat:message`

```javascript
socket.emit("chat:message", {
  text: "Привет!", // string, 1–1000 символов, not empty/whitespace
});
// Имя и timestamp добавляются на сервере
```

#### `room:media-state`

```javascript
socket.emit("room:media-state", {
  audio: true, // boolean
  video: false, // boolean
});
```

---

### 6.2. Socket.io Events — Server → Client

#### `room:user-joined`

```javascript
// Broadcast to room (кроме присоединившегося):
{
  socketId: "socket_ghi789",
  name: "Игорь",
  audio: true,
  video: true
}
```

#### `room:user-left`

```javascript
// Broadcast to room:
{
  socketId: "socket_ghi789",
  name: "Игорь"
}
```

#### `signal:offer` / `signal:answer` / `signal:ice-candidate`

```javascript
// Forwarded to target socket:
{
  fromSocketId: "socket_abc123",
  offer: { /* RTCSessionDescription */ }   // или answer / candidate
}
```

#### `chat:message`

```javascript
// Broadcast to room:
{
  id: "msg_5",
  sender: "Алекс",          // string | null (null для системных)
  text: "Привет!",
  timestamp: 1719280010000,  // Unix ms (серверное время)
  isSystem: false
}
```

#### `chat:history`

```javascript
// Sent to joining client:
[
  {
    id: "msg_1",
    sender: "Алекс",
    text: "Привет!",
    timestamp: 1719280000000,
    isSystem: false,
  },
  {
    id: "msg_sys_1",
    sender: null,
    text: "Мария присоединилась к комнате",
    timestamp: 1719280005000,
    isSystem: true,
  },
];
```

#### `room:media-state`

```javascript
// Broadcast to room (кроме отправителя):
{
  socketId: "socket_abc123",
  audio: true,
  video: false
}
```

---

### 6.3. HTTP Endpoints (Express)

| Метод               | Путь                                | Назначение      |
| ------------------- | ----------------------------------- | --------------- |
| `GET /`             | Отдаёт `index.html` (SPA)           | Лобби           |
| `GET /room/:roomId` | Отдаёт `index.html` (SPA catch-all) | Комната         |
| `GET /assets/*`     | Отдаёт статику из Vite build        | CSS, JS, шрифты |

> REST API не используется — вся логика через Socket.io.

---

## 7. Data & Control Flows

### 7.1. Создание комнаты и первый участник

```mermaid
sequenceDiagram
    actor User as Пользователь
    participant Client as React Client
    participant Server as Socket.io Server
    participant RM as RoomManager

    User->>Client: Вводит имя, нажимает "Создать комнату"
    Client->>Client: Валидация имени (1–30 символов)
    Client->>Client: Генерирует UUID v4 (roomId)
    Client->>Client: navigate to /room/{roomId} with state {name}
    Client->>Server: connect()
    Server-->>Client: connected
    Client->>Server: room:join({ roomId, name })
    Server->>RM: ensureRoom(roomId)
    RM-->>Server: room created
    Server->>RM: addParticipant(roomId, socketId, name)
    RM-->>Server: { success: true, participants: [] }
    Server->>Server: socket.join(roomId)
    Server-->>Client: callback({ success: true, participants: [] })
    Client->>Client: getUserMedia({ audio: true, video: true })
    Client->>Client: Показать self-view, пустую сетку
```

### 7.2. Вход по ссылке-приглашению

```mermaid
sequenceDiagram
    actor User as Приглашённый
    participant Client as React Client
    participant Server as Socket.io Server
    participant RM as RoomManager
    participant Peers as Existing Peers

    User->>Client: Открывает /room/{roomId}
    Client->>Client: Нет имени в state → redirect /?join={roomId}
    User->>Client: Вводит имя, нажимает "Войти"
    Client->>Client: navigate to /room/{roomId} with state {name}
    Client->>Server: connect()
    Client->>Server: room:join({ roomId, name })
    Server->>RM: getRoomSize(roomId)
    RM-->>Server: size = 2 (< 4, OK)
    Server->>RM: addParticipant(roomId, socketId, name)
    Server->>Server: socket.join(roomId)
    Server->>RM: addChatMessage(roomId, systemMsg)
    Server-->>Client: callback({ success, participants: [A, B] })
    Server->>Peers: room:user-joined({ socketId, name })
    Server-->>Client: chat:history([...messages])
    Client->>Client: getUserMedia()

    Note over Client,Peers: WebRTC — новый участник инициирует offers

    loop Для каждого существующего участника
        Client->>Client: new RTCPeerConnection(ICE_CONFIG)
        Client->>Client: addTrack(localStream)
        Client->>Client: createOffer()
        Client->>Server: signal:offer({ targetSocketId, offer })
        Server->>Peers: signal:offer({ fromSocketId, offer })
        Peers->>Peers: setRemoteDescription(offer)
        Peers->>Peers: createAnswer()
        Peers->>Server: signal:answer({ targetSocketId, answer })
        Server->>Client: signal:answer({ fromSocketId, answer })
        Client->>Client: setRemoteDescription(answer)
        Note over Client,Peers: ICE candidate exchange (bidirectional)
    end

    Client->>Client: ontrack → добавить remoteStream в сетку
```

### 7.3. Выход / Обрыв соединения

```mermaid
sequenceDiagram
    actor User as Уходящий
    participant Client as React Client
    participant Server as Socket.io Server
    participant RM as RoomManager
    participant Peers as Оставшиеся

    alt Осознанный выход
        User->>Client: Нажимает "Выйти"
        Client->>Client: Закрыть все PeerConnections
        Client->>Client: Остановить localStream tracks
        Client->>Server: room:leave
    else Закрытие вкладки / обрыв
        Client->>Server: disconnect (Socket.io detects)
    end

    Server->>RM: removeParticipant(roomId, socketId)
    RM-->>Server: { removed: true, roomDeleted: false, name }
    Server->>RM: addChatMessage(systemMsg)
    Server->>Peers: room:user-left({ socketId, name })
    Server->>Peers: chat:message(systemMsg)

    Peers->>Peers: Закрыть PeerConnection для ушедшего
    Peers->>Peers: Удалить его поток из сетки

    alt Последний участник ушёл
        RM-->>Server: { removed: true, roomDeleted: true }
        Server->>Server: Комната и история чата удалены из памяти
    end
```

### 7.4. Отправка сообщения в чат

```mermaid
sequenceDiagram
    actor User as Отправитель
    participant Client as React Client
    participant Server as Socket.io Server
    participant RM as RoomManager
    participant Peers as Все в комнате

    User->>Client: Вводит текст, нажимает Enter
    Client->>Client: Клиентская валидация (не пустое, trim)
    Client->>Server: chat:message({ text })
    Server->>Server: Серверная валидация (sanitize, длина)
    Server->>RM: addChatMessage(roomId, { sender, text, timestamp })
    Server->>Peers: chat:message({ id, sender, text, timestamp, isSystem: false })
    Peers->>Peers: Добавить сообщение в state, автопрокрутка
```

---

## 8. Error Handling & Edge Cases

### Таблица ошибок

| Ситуация                         | Обнаружение                                   | Поведение                                | UI                                                |
| -------------------------------- | --------------------------------------------- | ---------------------------------------- | ------------------------------------------------- |
| **Комната полна (5-й участник)** | `room:join` callback: `error: "room-full"`    | Не подключать к комнате                  | Сообщение «Комната заполнена», кнопка «Повторить» |
| **Невалидное имя**               | Клиент: regex; Сервер: повторная валидация    | Блокировать вход                         | Подсказка под полем ввода                         |
| **Отказ getUserMedia**           | `catch` → `NotAllowedError` / `NotFoundError` | Войти без аудио/видео                    | Сообщение «Нет доступа к камере/микрофону»        |
| **Нет медиаустройств**           | `getUserMedia` → `NotFoundError`              | Войти без устройств                      | Заглушка вместо видео                             |
| **Потеря устройства в звонке**   | `track.onended` event                         | Прекратить поток, обновить UI            | Заглушка на плитке                                |
| **Сервер недоступен**            | Socket.io `connect_error`                     | Не входить в комнату                     | Сообщение «Сервер недоступен»                     |
| **Обрыв соединения**             | Socket.io `disconnect` (сервер)               | Удалить участника, уведомить остальных   | Плитка исчезает, системное сообщение              |
| **Браузер без WebRTC**           | Проверка `window.RTCPeerConnection`           | Блокировать вход                         | Сообщение «Браузер не поддерживает WebRTC»        |
| **ICE failure**                  | `iceConnectionState === 'failed'`             | Пара не видит/слышит друг друга          | TBD: индикатор на плитке                          |
| **Autoplay blocked**             | `video.play()` → `NotAllowedError`            | Жест входа = user gesture                | Fallback: кнопка «Включить звук»                  |
| **Пустое сообщение**             | `text.trim().length === 0`                    | Блокировать отправку                     | Кнопка Send неактивна                             |
| **XSS**                          | Сервер: sanitize; React: JSX escaping         | Экранировать, не исполнять               | Текст отображается как есть                       |
| **Гонка за последний слот**      | Node.js single-threaded event loop            | Атомарная проверка в `room:join` handler | Один входит, второй — «Комната заполнена»         |

### Валидация имени

```javascript
// Допустимые символы: буквы (кириллица/латиница), цифры, пробелы, дефис, подчёркивание
const NAME_REGEX = /^[a-zA-Zа-яА-ЯёЁ0-9\s\-_]{1,30}$/;

function validateName(name) {
  const trimmed = name.trim();
  if (!trimmed) return { valid: false, error: "Введите имя" };
  if (trimmed.length > 30)
    return { valid: false, error: "Имя слишком длинное (макс. 30)" };
  if (!NAME_REGEX.test(trimmed))
    return { valid: false, error: "Имя содержит недопустимые символы" };
  return { valid: true, name: trimmed };
}
```

---

## 9. Performance & Scalability

### Целевые метрики

| Метрика                     | Цель                     | Обоснование                |
| --------------------------- | ------------------------ | -------------------------- |
| Задержка аудио/видео (LAN)  | ≤ 500 мс                 | PRD требование             |
| Время подключения к комнате | ≤ 3 с                    | UX: пользователь не ждёт   |
| Доставка чат-сообщений      | ≤ 200 мс                 | Ощущение реального времени |
| Потребление памяти сервера  | ≤ 50 МБ при 100 комнатах | In-memory хранение         |

### WebRTC Mesh — ограничения

- **4 участника → 6 P2P-соединений** (N\*(N-1)/2)
- Каждый клиент отправляет **3 исходящих потока** (видео + аудио × 3 peer'ам)
- Это жёсткий лимит mesh-топологии; масштабирование сверх 4 потребует SFU (out of scope)

### Оптимизации

1. **`replaceTrack()` вместо renegotiation** при toggle камеры — избегаем пересогласования SDP
2. **Серверный broadcast через Socket.io rooms** — встроенная оптимизация Socket.io
3. **Ленивое создание PeerConnections** — только при наличии участников, не заранее
4. **Автопрокрутка чата** через `scrollIntoView({ behavior: 'smooth' })` с `requestAnimationFrame`

### Кеширование

Не применимо — нет персистентного хранения и нет HTTP API для кеширования.

---

## 10. Security & Compliance

### AuthN / AuthZ

- **Нет аутентификации**: пользователь указывает только отображаемое имя
- **Нет авторизации**: доступ к комнате по ID намеренно не ограничен (PRD)
- Все участники равноправны (нет ролей создателя/модератора)

### Защита от XSS

| Уровень            | Механизм                                                                          |
| ------------------ | --------------------------------------------------------------------------------- |
| **Сервер (ввод)**  | Валидация имени (regex, ≤30 символов). Sanitize текста сообщений (escape `<>&"'`) |
| **Клиент (вывод)** | React JSX escaping по умолчанию. Не использовать `dangerouslySetInnerHTML`        |

### Шифрование

- **Медиа**: DTLS-SRTP (WebRTC по умолчанию) — шифрование P2P-потоков
- **Сигналинг**: WSS (WebSocket Secure) в production (HTTPS обязателен для `getUserMedia`)
- **E2E шифрование**: out of scope (PRD)

### HTTPS

- **Обязателен** для production: `getUserMedia` и WebRTC работают только в secure context
- В dev-режиме: `localhost` является secure context — HTTPS не нужен

### Приватность / GDPR

- Персональные данные не собираются и не хранятся
- Имена и сообщения живут только в оперативной памяти на время жизни комнаты
- При удалении комнаты все данные уничтожаются

### Защита от флуда

- Ограничение длины сообщения: 1000 символов
- Rate limiting на Socket.io events: TBD (рекомендуется простой in-memory throttle — N msg/sec per user)

---

## 11. Testing Strategy

### Unit Tests (серверная логика)

**Фреймворк**: Vitest

| Модуль           | Покрытие                                                               | Примеры тестов                                                                                      |
| ---------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `RoomManager`    | Создание/удаление комнат, add/remove участников, лимит 4, история чата | «addParticipant возвращает false при 5-м участнике», «removeParticipant удаляет комнату если пуста» |
| `validation.js`  | Валидация имени, sanitize сообщений                                    | «Имя с HTML-тегами отклоняется», «XSS-строка экранируется»                                          |
| `socketHandlers` | Логика обработки событий (с mock Socket.io)                            | «room:join с невалидным именем возвращает ошибку», «disconnect удаляет участника»                   |

**Цель покрытия**: ≥ 80% для серверного кода.

### Integration Tests

- Тестирование Socket.io событий с реальным Socket.io сервером (in-process)
- Сценарии: join → chat → leave; join → room full; concurrent join race

### Manual Testing

| Сценарий                          | Как проверить                                  |
| --------------------------------- | ---------------------------------------------- |
| Видео/аудио между 2–4 участниками | Открыть 2–4 вкладки на localhost               |
| Камера toggle (лампочка гаснет)   | Наблюдать физический индикатор камеры          |
| 5-й участник                      | Открыть 5-ю вкладку                            |
| Обрыв соединения                  | DevTools → Network → Offline                   |
| Отказ getUserMedia                | DevTools → Sensors → Block camera/mic          |
| Chat history для нового участника | Написать сообщения, открыть новую вкладку      |
| Закрытие вкладки = выход          | Закрыть вкладку, проверить системное сообщение |

### E2E / Load Tests

Не планируются в текущей версии (mesh-топология с 4 участниками не требует нагрузочного тестирования).

---

## 12. Deployment & Migration Plan

### Development

```bash
# Терминал 1: сервер
cd server && npm install && npm run dev    # native Node --watch, port 3001

# Терминал 2: клиент
cd client && npm install && npm run dev    # Vite, port 5173
```

**Vite proxy** (`vite.config.js`):

```javascript
export default defineConfig({
  server: {
    proxy: {
      "/socket.io": {
        target: "http://localhost:3001",
        ws: true,
      },
    },
  },
  plugins: [react()],
});
```

### Production Build

```bash
cd client && npm run build                 # → client/dist/
cd server && npm start                     # Express serves dist/ + Socket.io
```

### Express SPA Catch-All

```javascript
// server/src/index.js

// Статика из Vite build
app.use(express.static(path.join(__dirname, "../../client/dist")));

// SPA catch-all: все GET-запросы → index.html
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../../client/dist/index.html"));
});
```

### Feature Flags

Не требуются — проект greenfield, без инкрементального rollout.

### Rollback

Не применимо — нет production-среды и БД. Git revert достаточен.

---

## 13. Risks & Mitigations

| Риск                                             | Вероятность | Влияние                                              | Митигация                                                        |
| ------------------------------------------------ | ----------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| **ICE failure через строгий NAT**                | Средняя     | Пара участников не видит друг друга                  | Документировать ограничение. TURN out of scope (PRD)             |
| **Потеря camera track при replaceTrack**         | Низкая      | Камера не включается обратно                         | Обрабатывать ошибку getUserMedia, показывать сообщение           |
| **Browser autoplay policy блокирует аудио**      | Низкая      | Участник не слышит других                            | Вход в комнату — user gesture; fallback кнопка «Включить звук»   |
| **Утечка PeerConnection при быстром leave/join** | Средняя     | Memory leak на клиенте                               | Явный cleanup в `useEffect` return; закрывать все PC при unmount |
| **Socket.io reconnect (нежелательный)**          | Средняя     | Участник «возвращается» автоматически (нарушает PRD) | `io({ reconnection: false })`                                    |
| **Серверная память при длинных сессиях**         | Низкая      | OOM при тысячах сообщений                            | Ограничить историю чата (200 сообщений)                          |
| **Одновременные вкладки потребляют слоты**       | Ожидаемо    | Пользователь «занимает» 2+ слота                     | Штатное поведение по PRD                                         |

---

## 14. Open Questions / TBD

| #   | Вопрос                                                         | Влияние                 | Статус                                                                                       |
| --- | -------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------- |
| 1   | Нужен ли rate limiting на чат-сообщения?                       | Защита от спама/флуда   | **TBD** — рекомендуется 5 msg/sec per user                                                   |
| 2   | Поведение при ICE failure — показывать ли индикатор на плитке? | UX при NAT-проблемах    | **TBD** — можно показать «нет связи» на плитке                                               |
| 3   | Максимальная длина чат-сообщения — 1000 символов достаточно?   | UX vs защита            | **TBD** — предварительно 1000                                                                |
| 4   | Ограничивать ли историю чата (e.g. 200 сообщений)?             | Серверная память        | **TBD** — рекомендуется ограничить                                                           |
| 5   | Генерация UUID: `crypto.randomUUID()` на клиенте               | Совместимость браузеров | **Решено** — поддерживается в Chrome 92+, Firefox 95+, Edge 92+ (укладывается в 100+ target) |
