# Implementation Plan — Video Chat Room

|                  |                                  |
| ---------------- | -------------------------------- |
| **PRD**          | `prd-video-chat-room.md` v1.0    |
| **TDD**          | `design-video-chat-room.md` v1.0 |
| **feature-name** | `video-chat-room`                |

---

## Области работы

| Область                  | Задачи                      |
| ------------------------ | --------------------------- |
| **DevOps / Scaffolding** | 1                           |
| **Backend**              | 2, 3, 4, 5, 6               |
| **Frontend**             | 7, 8, 9, 10, 11, 12, 13, 14 |
| **Тесты**                | 15, 16                      |
| **Документация**         | 17                          |

---

## Задачи

- [ ] 1. **Инициализация монорепо и скаффолдинг проекта**
  - Создать структуру `client/` (Vite + React) и `server/` (Node.js + Express)
  - 1.1. Инициализировать `server/`: `npm init`, установить `express`, `socket.io`, `uuid`; настроить `--watch` для dev-режима; создать `server/src/index.js` с минимальным Express + Socket.io сервером (слушает порт 3001)
  - 1.2. Инициализировать `client/`: `npx create-vite` с шаблоном `react`; установить `react-router-dom`, `socket.io-client`; настроить `vite.config.js` с proxy для `/socket.io` на `localhost:3001`
  - 1.3. Настроить Express для раздачи `client/dist/` в production (SPA catch-all на `*` → `index.html`)
  - 1.4. Проверить: оба сервера стартуют, Vite проксирует WebSocket, production build работает
  - _Requirements: —, Design: §2, §3, §12_

---

- [ ] 2. **Backend: модуль валидации (`server/src/validation.js`)**
  - Серверная валидация имён и сообщений чата, защита от XSS
  - 2.1. Реализовать `validateName(name)`: trim, проверка длины (1–30), regex (кириллица/латиница/цифры/пробелы/дефис/подчёркивание), возврат `{ valid, name?, error? }`
  - 2.2. Реализовать `sanitizeMessage(text)`: trim, проверка на пустоту, проверка длины (≤1000 символов), экранирование `<>&"'` для защиты от XSS
  - 2.3. Экспортировать константы `MAX_NAME_LENGTH = 30`, `MAX_MESSAGE_LENGTH = 1000`, `NAME_REGEX`
  - _Requirements: F-01, §38, §39, §40, Design: §4.1, §8_

---

- [ ] 3. **Backend: класс `RoomManager` (`server/src/RoomManager.js`)**
  - In-memory управление комнатами, участниками и историей чата
  - 3.1. Реализовать конструктор с `this.rooms = new Map()`
  - 3.2. `ensureRoom(roomId)` — создать запись комнаты, если не существует (participants: Map, chatHistory: [])
  - 3.3. `addParticipant(roomId, socketId, name)` — проверка лимита `MAX_PARTICIPANTS = 4`, добавление в Map с полями `{ name, audio: true, video: true }`, возврат `{ success, participants }`
  - 3.4. `removeParticipant(roomId, socketId)` — удалить из Map; если комната пуста → удалить комнату целиком (включая chatHistory); возврат `{ removed, roomDeleted, name }`
  - 3.5. `getParticipants(roomId)`, `getRoomSize(roomId)` — геттеры
  - 3.6. `updateMediaState(roomId, socketId, { audio, video })` — обновление медиа-состояния участника
  - 3.7. `addChatMessage(roomId, message)` — добавить объект `{ id, sender, text, timestamp, isSystem }` в chatHistory
  - 3.8. `getChatHistory(roomId)` — получить массив сообщений
  - 3.9. `findRoomBySocket(socketId)` — поиск roomId по socketId (итерация по всем комнатам)
  - _Requirements: F-02, F-05, §5, §9, Design: §4.1, §5_

---

- [ ] 4. **Backend: обработчики Socket.io — комнаты и участники (`socketHandlers.js`, часть 1)**
  - Подключение, вход, выход, disconnect, медиа-состояние
  - _Зависимости: после задач 2, 3_
  - 4.1. Обработчик `room:join`: валидация имени → `ensureRoom` → `addParticipant` → `socket.join(roomId)` → добавить системное сообщение «... присоединился» → callback с `{ success, participants }` или `{ error: "room-full" | "invalid-name" }` → broadcast `room:user-joined` → emit `chat:history` новому участнику
  - 4.2. Обработчик `room:leave`: `findRoomBySocket` → `removeParticipant` → `socket.leave(roomId)` → добавить системное сообщение «... покинул комнату» → broadcast `room:user-left` и `chat:message` (системное)
  - 4.3. Обработчик `disconnect`: делегировать в ту же логику, что и `room:leave`
  - 4.4. Обработчик `room:media-state`: `updateMediaState` → broadcast `room:media-state` остальным в комнате
  - _Requirements: F-01–F-05, §5–§9, §26–§32, Design: §4.2, §7.1–§7.3_

---

- [ ] 5. **Backend: обработчики Socket.io — сигналинг WebRTC (`socketHandlers.js`, часть 2)**
  - Пересылка offer/answer/ICE между конкретными сокетами
  - _Зависимости: после задачи 4_
  - 5.1. Обработчик `signal:offer`: получить `{ targetSocketId, offer }` → переслать целевому сокету как `signal:offer` с полем `fromSocketId`
  - 5.2. Обработчик `signal:answer`: аналогично — переслать `{ targetSocketId, answer }` → целевому сокету с `fromSocketId`
  - 5.3. Обработчик `signal:ice-candidate`: переслать `{ targetSocketId, candidate }` → целевому сокету с `fromSocketId`
  - 5.4. Проверить, что целевой сокет существует (graceful handling если нет)
  - _Requirements: F-06, Design: §4.2, §6.1, §6.2_

---

- [ ] 6. **Backend: обработчики Socket.io — текстовый чат (`socketHandlers.js`, часть 3)**
  - Приём, валидация и рассылка чат-сообщений
  - _Зависимости: после задачи 4_
  - 6.1. Обработчик `chat:message`: получить `{ text }` → `sanitizeMessage` → `findRoomBySocket` → сформировать объект `{ id: uuid, sender: participantName, text, timestamp: Date.now(), isSystem: false }` → `addChatMessage` → broadcast `chat:message` всем в комнате (включая отправителя)
  - 6.2. Отклонять пустые / whitespace-only сообщения (не broadcast'ить)
  - _Requirements: F-12–F-15, §21–§25, Design: §4.2, §6, §7.4_

---

- [ ] 7. **Frontend: React Router, точка входа и `RoomContext`**
  - Настройка маршрутизации и глобального state
  - 7.1. `App.jsx`: настроить React Router с двумя маршрутами: `/` → `<LobbyPage />`, `/room/:roomId` → `<RoomPage />`
  - 7.2. `context/RoomContext.jsx`: создать Context + `useReducer` с actions: `SET_PARTICIPANTS`, `ADD_PARTICIPANT`, `REMOVE_PARTICIPANT`, `SET_CONNECTED`, `SET_ERROR`, `UPDATE_MEDIA_STATE`; state: `{ participants, isConnected, error }`
  - 7.3. Обернуть `<App />` в `<RoomProvider>`
  - _Requirements: —, Design: §3, §4.3_

---

- [ ] 8. **Frontend: `LobbyPage` — стартовый экран**
  - Ввод имени, создание комнаты, вход по invite-ссылке
  - _Зависимости: после задачи 7_
  - 8.1. Поле ввода имени с клиентской валидацией (`utils/validation.js` — дублирующий regex с сервера)
  - 8.2. Кнопка «Создать комнату»: генерировать UUID v4 (`crypto.randomUUID()`), `navigate("/room/{uuid}", { state: { name } })`
  - 8.3. Чтение query-параметра `?join=<roomId>`: если присутствует — показать кнопку «Войти» вместо «Создать», при submit → `navigate("/room/{roomId}", { state: { name } })`
  - 8.4. Показать ошибку валидации под полем ввода
  - 8.5. Проверка поддержки WebRTC (`window.RTCPeerConnection`): если нет → показать `<ErrorScreen type="no-webrtc" />`
  - _Requirements: F-01, F-02, F-04, §1–§6, §36, Design: §4.3, §8_

---

- [ ] 9. **Frontend: хук `useSocket` — подключение к Socket.io**
  - Управление Socket.io connection lifecycle
  - 9.1. Создать `hooks/useSocket.js`: подключение при mount с `io({ reconnection: false })`, disconnect при unmount
  - 9.2. Отслеживать состояния `connect`, `connect_error`, `disconnect`
  - 9.3. Возвращать `{ socket, isConnected, error }`, обёртки `emit` и `on` (с авто-cleanup через `useEffect`)
  - 9.4. При `connect_error` → установить `error = 'server-unavailable'`
  - _Requirements: §35, Design: §4.4_

---

- [ ] 10. **Frontend: хук `useMediaDevices` — getUserMedia и toggle**
  - Запрос камеры/микрофона, toggle с освобождением hardware
  - 10.1. `initMedia()`: вызвать `navigator.mediaDevices.getUserMedia({ audio: true, video: true })`, обработать `NotAllowedError` (permission denied) и `NotFoundError` (нет устройств)
  - 10.2. `toggleAudio()`: `track.enabled = !track.enabled`; обновить state `audioEnabled`
  - 10.3. `toggleVideo()`: при выключении — `track.stop()` + `sender.replaceTrack(null)` на всех PC; при включении — re-acquire через `getUserMedia({ video: true })` + `sender.replaceTrack(newTrack)`; принимать `peerConnections` Map как аргумент или через ref
  - 10.4. Слушать `track.onended` для обработки потери устройства во время звонка
  - 10.5. Возвращать `{ localStream, audioEnabled, videoEnabled, toggleAudio, toggleVideo, error, initMedia }`
  - _Requirements: F-06, F-09, F-10, §13–§20, §33, Design: §4.4_

---

- [ ] 11. **Frontend: хук `useWebRTC` — управление PeerConnections**
  - Mesh-подключение: offer/answer/ICE для каждого участника
  - _Зависимости: после задач 9, 10_
  - 11.1. При получении `room:joined` (список участников): для каждого — создать `RTCPeerConnection(ICE_CONFIG)`, `addTrack`, `createOffer`, emit `signal:offer`
  - 11.2. При получении `signal:offer` (от нового участника): создать PC, `setRemoteDescription(offer)`, `addTrack`, `createAnswer`, emit `signal:answer`
  - 11.3. При получении `signal:answer`: `setRemoteDescription(answer)` на соответствующем PC
  - 11.4. При получении `signal:ice-candidate`: `addIceCandidate` на соответствующем PC
  - 11.5. `onicecandidate` → emit `signal:ice-candidate`
  - 11.6. `ontrack` → сохранить remote stream в Map по socketId
  - 11.7. При `room:user-left`: закрыть и удалить PC, удалить remote stream
  - 11.8. При `room:media-state`: обновить `peerStates` Map
  - 11.9. Cleanup при unmount: закрыть все PeerConnections
  - 11.10. Возвращать `{ remoteStreams, peerStates, peerConnections }`
  - _Requirements: F-06, F-07, §10, §14, §31, Design: §4.4, §7.2_

---

- [ ] 12. **Frontend: хук `useChat` — текстовый чат**
  - Приём истории, новых сообщений, отправка
  - _Зависимости: после задачи 9_
  - 12.1. Слушать `chat:history` → установить начальный массив сообщений
  - 12.2. Слушать `chat:message` → append в массив
  - 12.3. `sendMessage(text)`: клиентская валидация (trim, не пустое, ≤1000) → emit `chat:message({ text })`
  - 12.4. Возвращать `{ messages, sendMessage }`
  - _Requirements: F-12–F-14, §21–§24, Design: §4.4_

---

- [ ] 13. **Frontend: `RoomPage` — оркестратор экрана комнаты**
  - Координация хуков, layout, lifecycle
  - _Зависимости: после задач 9, 10, 11, 12_
  - 13.1. Получить `roomId` из `useParams()`, `name` из `useLocation().state`; если `name` отсутствует → `navigate("/?join=" + roomId)`
  - 13.2. Инициализировать `useSocket()`, по подключении → emit `room:join({ roomId, name })` с callback
  - 13.3. Обработка callback: если `success` → `initMedia()` → инициализировать `useWebRTC`; если `error: "room-full"` → показать `<ErrorScreen type="room-full" />`
  - 13.4. Инициализировать `useChat(socket)`
  - 13.5. Собрать layout: `<VideoGrid>` + `<SelfView>` + `<ControlBar>` + `<ChatPanel>`
  - 13.6. Кнопка «Выйти»: emit `room:leave`, закрыть PeerConnections, остановить треки, `navigate("/")`
  - 13.7. `beforeunload` event → cleanup (emit `room:leave` не гарантирован — полагаемся на серверный `disconnect`)
  - 13.8. Кнопка «Копировать ссылку»: `navigator.clipboard.writeText(window.location.href)`, показать toast-подтверждение
  - 13.9. При emit `room:media-state` после каждого toggle mic/camera
  - _Requirements: F-02–F-05, F-17, §2–§9, §27–§28, Design: §4.3, §7_

---

- [ ] 14. **Frontend: компоненты отображения (VideoGrid, VideoTile, SelfView, ChatPanel, ControlBar, ErrorScreen)**
  - UI-компоненты и стили
  - _Зависимости: после задачи 13 (можно параллельно)_
  - 14.1. `VideoGrid.jsx`: CSS Grid контейнер; принимать `remoteStreams` Map; динамический класс `grid-1` / `grid-2` / `grid-3` / `grid-4` по количеству потоков; рендерить `<VideoTile>` для каждого
  - 14.2. `VideoTile.jsx`: `<video>` элемент с `autoPlay`, `playsInline`; при `videoEnabled=false` → заглушка (SVG силуэт + имя); при `audioEnabled=false` → иконка перечёркнутого микрофона; оверлей с именем
  - 14.3. `SelfView.jsx`: плавающий PiP (position absolute, правый нижний угол); `<video muted>` с `localStream`; мини-индикаторы mic/camera состояния
  - 14.4. `ControlBar.jsx`: три кнопки (mic toggle, camera toggle, выход) + кнопка копирования ссылки; визуальное состояние active/muted (цвет, иконка); горизонтальная полоса по центру внизу
  - 14.5. `ChatPanel.jsx`: правая панель ~300px; вверху — `<ParticipantList>` (имена онлайн-участников); по центру — скролл-область с `<ChatMessage>` (пользовательские и системные, с именем + HH:MM); внизу — поле ввода + кнопка отправки; автопрокрутка через `useRef` + `scrollIntoView`
  - 14.6. `ChatMessage.jsx`: обычное сообщение (имя, текст, время) и системное (другой стиль, курсив, без имени)
  - 14.7. `ParticipantList.jsx`: список имён текущих участников с индикаторами mic/camera
  - 14.8. `ErrorScreen.jsx`: компонент для трёх состояний ошибки — `room-full` (с кнопкой «Повторить»), `server-unavailable`, `no-webrtc`
  - _Requirements: F-07–F-10, F-12–F-16, §11–§12, §15–§18, §22–§26, Design: §4.3, §8_

---

- [ ] 15. **Frontend: стилизация (CSS)**
  - Глобальные стили, layout, видеосетка, чат-панель
  - _Зависимости: параллельно с задачей 14_
  - 15.1. `index.css`: CSS-переменные (цвета, отступы), reset, тёмная тема (видеочат-стандарт), шрифт
  - 15.2. Стили LobbyPage: центрированная форма, поле ввода, кнопки
  - 15.3. Стили RoomPage layout: CSS Grid — видеосетка занимает основное пространство, ChatPanel справа (~300px), ControlBar снизу
  - 15.4. Стили VideoGrid: `grid-1` (1fr), `grid-2` (1fr 1fr), `grid-3` / `grid-4` (2×2); `object-fit: cover` для видео; aspect-ratio
  - 15.5. Стили VideoTile: позиционирование оверлея (имя, иконки); заглушка при выключенной камере
  - 15.6. Стили SelfView: PiP позиционирование, border-radius, тень
  - 15.7. Стили ControlBar: полупрозрачный фон, круглые кнопки, hover-эффекты, состояния active/muted
  - 15.8. Стили ChatPanel: скролл, сообщения (пользовательские / системные), поле ввода
  - 15.9. Стили ErrorScreen: центрированное сообщение, иконка, кнопка
  - 15.10. Минимальная ширина 1024px (desktop-only по PRD)
  - _Requirements: §7 (Design Considerations), Design: §4.3_

---

- [ ] 16. **Тесты: unit-тесты серверной логики**
  - Vitest, покрытие ≥80% для server/src/
  - _Зависимости: после задач 2, 3, 4, 5, 6_
  - 16.1. Установить Vitest в `server/`; настроить `vitest.config.js`
  - 16.2. `RoomManager.test.js`: создание комнаты, добавление 1–4 участников, отказ 5-му, удаление участника, автоудаление пустой комнаты, добавление/получение сообщений чата, `findRoomBySocket`, `updateMediaState`
  - 16.3. `validation.test.js`: валидное имя, пустое имя, длинное имя (>30), имя со спецсимволами, имя с HTML-тегами; sanitize сообщений (пустое, whitespace, XSS-строка, длинное >1000)
  - 16.4. `socketHandlers.test.js` (с mock Socket.io): `room:join` с валидным/невалидным именем, вход в полную комнату, `room:leave`, `disconnect` удаляет участника, сигнальные события пересылаются корректно, `chat:message` валидируется и broadcast'ится
  - _Requirements: —, Design: §11_

---

- [ ] 17. **Тесты: ручное тестирование и интеграция**
  - Проверка полного flow в браузере
  - _Зависимости: после всех предыдущих задач_
  - 17.1. Открыть 2 вкладки: создать комнату в одной, войти по ссылке во второй — проверить видео/аудио/чат
  - 17.2. Открыть 4 вкладки — проверить 2×2 сетку
  - 17.3. Открыть 5-ю вкладку — убедиться в «Комната заполнена»
  - 17.4. Toggle mic/camera — проверить индикаторы у удалённых участников, проверить что лампочка камеры гаснет
  - 17.5. Отправить сообщения в чат, затем открыть новую вкладку — убедиться в видимости истории
  - 17.6. Закрыть вкладку — убедиться в системном сообщении о выходе и исчезновении плитки
  - 17.7. DevTools → Network → Offline — проверить обработку обрыва
  - 17.8. Заблокировать камеру/микрофон через настройки браузера — проверить graceful degradation
  - 17.9. Исправить обнаруженные баги
  - _Requirements: все, Design: §11_

---

- [ ] 18. **Документация: README.md**
  - Обновить README с инструкциями по запуску
  - 18.1. Описание проекта (что делает приложение)
  - 18.2. Используемый стек (JS, React, Socket.io, WebRTC)
  - 18.3. Инструкции по установке и запуску (`npm install` + `npm run dev` для обоих)
  - 18.4. Инструкции по production build
  - 18.5. Известные ограничения (mesh ≤4, нет TURN, desktop-only)
  - _Requirements: —, Design: §12_

---

## Граф зависимостей

```mermaid
graph LR
    T1["1. Scaffolding"]

    T2["2. Validation"]
    T3["3. RoomManager"]

    T4["4. Socket: rooms"]
    T5["5. Socket: signaling"]
    T6["6. Socket: chat"]

    T7["7. Router + Context"]
    T8["8. LobbyPage"]
    T9["9. useSocket"]
    T10["10. useMediaDevices"]
    T11["11. useWebRTC"]
    T12["12. useChat"]
    T13["13. RoomPage"]
    T14["14. UI Components"]
    T15["15. CSS"]
    T16["16. Unit Tests"]
    T17["17. Manual Testing"]
    T18["18. README"]

    T1 --> T2
    T1 --> T3
    T1 --> T7

    T2 --> T4
    T3 --> T4
    T4 --> T5
    T4 --> T6

    T7 --> T8
    T7 --> T9

    T9 --> T11
    T10 --> T11
    T9 --> T12

    T11 --> T13
    T12 --> T13
    T8 --> T13

    T13 --> T14
    T14 --> T15

    T4 --> T16
    T5 --> T16
    T6 --> T16

    T14 --> T17
    T15 --> T17
    T16 --> T17

    T17 --> T18

    style T1 fill:#3498DB,color:#fff
    style T4 fill:#E67E22,color:#fff
    style T5 fill:#E67E22,color:#fff
    style T6 fill:#E67E22,color:#fff
    style T13 fill:#8E44AD,color:#fff
    style T17 fill:#27AE60,color:#fff
```

---

## Оценка трудозатрат

| Задача                      | Оценка      | Область      |
| --------------------------- | ----------- | ------------ |
| 1. Scaffolding              | 0.5 дня     | DevOps       |
| 2. Validation               | 0.25 дня    | Backend      |
| 3. RoomManager              | 0.5 дня     | Backend      |
| 4. Socket: rooms            | 0.75 дня    | Backend      |
| 5. Socket: signaling        | 0.25 дня    | Backend      |
| 6. Socket: chat             | 0.25 дня    | Backend      |
| 7. Router + Context         | 0.25 дня    | Frontend     |
| 8. LobbyPage                | 0.5 дня     | Frontend     |
| 9. useSocket                | 0.25 дня    | Frontend     |
| 10. useMediaDevices         | 0.75 дня    | Frontend     |
| 11. useWebRTC               | 1 день      | Frontend     |
| 12. useChat                 | 0.25 дня    | Frontend     |
| 13. RoomPage                | 0.75 дня    | Frontend     |
| 14. UI Components           | 1 день      | Frontend     |
| 15. CSS                     | 0.75 дня    | Frontend     |
| 16. Unit Tests              | 0.75 дня    | Тесты        |
| 17. Manual Testing + bugfix | 1 день      | Тесты        |
| 18. README                  | 0.25 дня    | Документация |
| **Итого**                   | **~9 дней** |              |
