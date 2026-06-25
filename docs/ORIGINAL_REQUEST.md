# Original User Request

## Initial Request — 2026-06-25T08:02:49+05:00

Build a real-time video chat room web application for up to 4 participants with text chat, using WebRTC mesh topology, Socket.io signaling, React UI, and Node.js backend. No authentication, no database — all state in-memory. Russian-language UI.

Working directory: c:\MuhCoding\fora-videochat
Integrity mode: demo
Preferred model for individual coding agents: Gemini Flash 3.5 (High)

## Reference Documentation

The following files in the working directory contain detailed specifications that agents MUST consult:

- `prd-video-chat-room.md` — Full Product Requirements Document with 40 functional requirements, 13 user stories with Gherkin acceptance criteria
- `prds/video-chat-room/design-video-chat-room.md` — Technical Design Document with architecture, component interfaces, data model, Socket.io event protocol, sequence diagrams, error handling matrix
- `prds/video-chat-room/impl-video-chat-room.md` — Implementation plan with 18 atomic tasks, dependency graph, and time estimates

Agents should read these files before starting implementation and follow the architecture, interfaces, and event protocol defined in the TDD.

## Requirements

### R1. Monorepo with working server and client

A monorepo with `client/` (Vite + React, JavaScript ES6+) and `server/` (Node.js + Express + Socket.io). In dev mode, Vite runs on port 5173 with a proxy to the Express server on port 3001. In production mode, Express serves the Vite build output and Socket.io from a single port. Both `npm run dev` commands must start without errors.

### R2. Complete server-side logic with Socket.io signaling

The server must implement: room management (create, join with name, leave, disconnect cleanup, 4-participant atomic limit enforcement), WebRTC signaling relay (offer/answer/ICE candidate forwarding between specific sockets), text chat (message validation, XSS sanitization, broadcast, chat history delivery to late joiners), and media state broadcasting. Room and chat data lives only in-memory and is destroyed when the last participant leaves. The Socket.io event protocol must match the contract defined in TDD §6.

### R3. React client with WebRTC mesh video calling

The client must implement: a lobby page (name input with validation, room creation with UUID v4, join-via-invite-link flow), and a room page with live video grid (CSS Grid, adaptive 1–4 tiles + floating self-view PiP), mic/camera toggle controls (camera toggle must stop/re-acquire the hardware track so the camera indicator light turns off), a leave button, and a copy-invite-link button. WebRTC peer connections use mesh topology — the new joiner creates offers to all existing peers. State management via React Context + useReducer + custom hooks (useSocket, useWebRTC, useMediaDevices, useChat).

### R4. Text chat panel with real-time messaging

A right-side chat panel (~300px) always visible on the room page, containing: a participant list, chat messages (user messages with sender name + HH:MM timestamp, system messages for join/leave events styled differently), auto-scroll to newest message, and an input field. Late joiners must see messages sent before they entered. Messages must be XSS-safe.

### R5. Error handling and edge cases

The app must gracefully handle: room full (5th participant gets a "Комната заполнена" message with retry button), getUserMedia denial or missing devices (user stays in room with devices disabled), server unavailable (clear error message), browser without WebRTC support (clear error message), tab close/disconnect (participant removed, others notified via system message). Socket.io auto-reconnect must be disabled (`reconnection: false`).

## Verification

### Server unit tests
Install Vitest in `server/`. Write unit tests for:
- `RoomManager`: room creation, add 1–4 participants, reject 5th, remove participant, auto-delete empty room, chat history storage, media state updates, findRoomBySocket
- `validation`: valid names, empty/long/special-char names rejected, XSS strings sanitized
- `socketHandlers`: join with valid/invalid name, join full room, leave, disconnect cleanup, signal forwarding, chat message validation and broadcast

Run with: `cd server && npx vitest run`
Target: all tests pass, ≥80% coverage on server/src/

### Build verification
- `cd client && npm run build` must succeed with zero errors
- `cd server && node src/index.js` must start without errors

### Manual integration checklist (agent should verify these by running the app)
- Open 2 browser tabs: create room in one, join via copied link in the other — both see each other's video
- Open 4 tabs in same room — 2×2 grid displays correctly
- Open 5th tab — gets "Комната заполнена" error with retry button
- Toggle mic off — muted icon appears on tile for other participants
- Toggle camera off — camera hardware light turns off, placeholder shown to others
- Send chat messages — appear for all participants with name and time
- Close a tab — system message "покинул комнату" appears for remaining participants
- New participant joining sees chat history from before they joined

## Acceptance Criteria

### Server
- [ ] `cd server && npm run dev` starts Express + Socket.io on port 3001 without errors
- [ ] `cd server && npx vitest run` passes all unit tests with ≥80% coverage
- [ ] Room participant limit of 4 is enforced atomically (5th connection rejected)
- [ ] Room is fully deleted from memory when last participant leaves

### Client
- [ ] `cd client && npm run dev` starts Vite dev server on port 5173 without errors
- [ ] `cd client && npm run build` produces a production build with zero errors
- [ ] Video grid renders 1–4 remote streams in adaptive CSS Grid layout
- [ ] Camera toggle stops the video track (hardware light off) and re-acquires on enable
- [ ] Chat panel shows real-time messages with sender name and HH:MM time
- [ ] Late joiner receives full chat history upon entering the room

### Integration
- [ ] Full flow works: create room → copy link → join from another tab → video + audio + chat functional
- [ ] Closing a tab triggers server-side cleanup and system message for remaining participants
