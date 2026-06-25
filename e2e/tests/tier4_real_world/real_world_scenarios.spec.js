import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Tier 4: Real-World Scenarios', () => {
  test('Scenario 1 - Standard 4-User Mesh Call & Chat', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pages = [];
    const rooms = [];

    // Host creates room
    const hostPage = await context.newPage();
    pages.push(hostPage);
    const lobbyHost = new LobbyPage(hostPage);
    await lobbyHost.goto();
    await lobbyHost.enterName('Организатор');
    await lobbyHost.clickCreate();
    
    const roomId = hostPage.url().split('/').pop();
    const hostRoom = new RoomPage(hostPage);
    rooms.push(hostRoom);

    // Guest 1, 2, 3 join
    for (let i = 1; i <= 3; i++) {
      const pg = await context.newPage();
      pages.push(pg);
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Гость ${i}`);
      await lobby.clickJoin();
      rooms.push(new RoomPage(pg));
    }

    // Verify 4 tiles on host
    await expect(hostRoom.videoTiles).toHaveCount(4);

    // Host sends message
    await hostRoom.sendChatMessage('Приветствуем всех в звонке!');
    
    // Guest 1 sends message
    await rooms[1].sendChatMessage('Привет! Рад присоединиться.');

    // Everyone mutes microphone
    for (const room of rooms) {
      await room.toggleMic();
    }

    // Guest 2 turns off camera
    await rooms[2].toggleCam();

    // Guest 3 sends final chat message
    await rooms[3].sendChatMessage('Все готовы?');

    // Verify everyone sees 3 messages in the chat log
    for (const room of rooms) {
      await expect(room.chatMessages).toHaveCount(3);
    }

    // Verify Guest 2's muted indicators are visible to Host
    await expect(hostRoom.camMutedIcon('Гость 2')).toBeVisible();

    await context.close();
  });

  test('Scenario 2 - Rolling Session with Disconnects', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    // Host joins
    const pageHost = await context.newPage();
    const lobbyHost = new LobbyPage(pageHost);
    await lobbyHost.goto();
    await lobbyHost.enterName('HostUser');
    await lobbyHost.clickCreate();
    const roomId = pageHost.url().split('/').pop();
    const roomHost = new RoomPage(pageHost);

    // Guest 1 joins
    const pageG1 = await context.newPage();
    const lobbyG1 = new LobbyPage(pageG1);
    await lobbyG1.goto(roomId);
    await lobbyG1.enterName('Guest1');
    await lobbyG1.clickJoin();
    const roomG1 = new RoomPage(pageG1);

    // Guest 2 joins
    const pageG2 = await context.newPage();
    const lobbyG2 = new LobbyPage(pageG2);
    await lobbyG2.goto(roomId);
    await lobbyG2.enterName('Guest2');
    await lobbyG2.clickJoin();

    // Guest 1 disconnects (closes tab/page)
    await pageG1.close();

    // Guest 3 joins
    const pageG3 = await context.newPage();
    const lobbyG3 = new LobbyPage(pageG3);
    await lobbyG3.goto(roomId);
    await lobbyG3.enterName('Guest3');
    await lobbyG3.clickJoin();
    const roomG3 = new RoomPage(pageG3);

    // Host leaves gracefully
    await roomHost.leave();
    await pageHost.close();

    // Guest 4 joins
    const pageG4 = await context.newPage();
    const lobbyG4 = new LobbyPage(pageG4);
    await lobbyG4.goto(roomId);
    await lobbyG4.enterName('Guest4');
    await lobbyG4.clickJoin();
    const roomG4 = new RoomPage(pageG4);

    // Verify final state: Guest 2, Guest 3, Guest 4 are inside the room
    await expect(roomG4.videoTiles).toHaveCount(3);
    await expect(roomG4.videoTileByName('Guest2')).toBeVisible();
    await expect(roomG4.videoTileByName('Guest3')).toBeVisible();
    await expect(roomG4.videoTileByName('Guest4')).toBeVisible();

    await context.close();
  });

  test('Scenario 3 - Late Joiner Chat History catching up', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    // User A joins
    const pageA = await context.newPage();
    const lobbyA = new LobbyPage(pageA);
    await lobbyA.goto();
    await lobbyA.enterName('UserA');
    await lobbyA.clickCreate();
    const roomId = pageA.url().split('/').pop();
    const roomA = new RoomPage(pageA);

    await roomA.sendChatMessage('Первое сообщение');
    await roomA.sendChatMessage('Второе сообщение');

    // User B joins
    const pageB = await context.newPage();
    const lobbyB = new LobbyPage(pageB);
    await lobbyB.goto(roomId);
    await lobbyB.enterName('UserB');
    await lobbyB.clickJoin();
    const roomB = new RoomPage(pageB);

    // User B checks history and sends third message
    await expect(roomB.chatMessages).toHaveCount(2);
    await roomB.sendChatMessage('Третье сообщение');

    // User C joins late
    const pageC = await context.newPage();
    const lobbyC = new LobbyPage(pageC);
    await lobbyC.goto(roomId);
    await lobbyC.enterName('UserC');
    await lobbyC.clickJoin();
    const roomC = new RoomPage(pageC);

    // User C sees all 3 messages
    await expect(roomC.chatMessages).toHaveCount(3);
    await expect(roomC.chatMessages.nth(0)).toContainText('Первое сообщение');
    await expect(roomC.chatMessages.nth(1)).toContainText('Второе сообщение');
    await expect(roomC.chatMessages.nth(2)).toContainText('Третье сообщение');

    await context.close();
  });

  test('Scenario 4 - Dual-Tab User Isolation & Conflict', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    // Tab 1 joins
    const tab1 = await context.newPage();
    const lobby1 = new LobbyPage(tab1);
    await lobby1.goto();
    await lobby1.enterName('Алекс');
    await lobby1.clickCreate();
    const roomId = tab1.url().split('/').pop();
    const room1 = new RoomPage(tab1);

    // Tab 2 joins with identical name
    const tab2 = await context.newPage();
    const lobby2 = new LobbyPage(tab2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Алекс');
    await lobby2.clickJoin();
    const room2 = new RoomPage(tab2);

    // Tab 1 turns camera off, Tab 2 keeps it active
    await room1.toggleCam();
    await expect(room1.camToggle).toHaveClass(/muted|off|inactive/);
    await expect(room2.camToggle).not.toHaveClass(/muted|off|inactive/);

    // Tab 1 leaves, Tab 2 remains
    await room1.leave();
    await tab1.close();

    // Tab 2 grid should update and show only 1 participant tile (self-view)
    await expect(room2.videoTiles).toHaveCount(1);
    await expect(room2.videoTileByName('Алекс')).toBeVisible();

    await context.close();
  });

  test('Scenario 5 - Clean Room Cleanup & Re-creation', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    // User A joins
    const pageA = await context.newPage();
    const lobbyA = new LobbyPage(pageA);
    await lobbyA.goto();
    await lobbyA.enterName('UserA');
    await lobbyA.clickCreate();
    const roomId = pageA.url().split('/').pop();
    const roomA = new RoomPage(pageA);

    await roomA.sendChatMessage('Секретный чат комнаты');
    await roomA.leave();
    await pageA.close();

    // Now User B joins same RoomId. The room should be fresh/cleared.
    const pageB = await context.newPage();
    const lobbyB = new LobbyPage(pageB);
    await lobbyB.goto(roomId);
    await lobbyB.enterName('UserB');
    await lobbyB.clickJoin();
    const roomB = new RoomPage(pageB);

    // Expect no chat logs
    await expect(roomB.chatMessages).toHaveCount(0);

    // User B sends message, User C joins
    await roomB.sendChatMessage('Новое начало');
    
    const pageC = await context.newPage();
    const lobbyC = new LobbyPage(pageC);
    await lobbyC.goto(roomId);
    await lobbyC.enterName('UserC');
    await lobbyC.clickJoin();
    const roomC = new RoomPage(pageC);

    await expect(roomC.chatMessages).toHaveCount(1);
    await expect(roomC.chatMessages.first()).toContainText('Новое начало');

    // Both leave
    await roomB.leave();
    await roomC.leave();
    await pageB.close();
    await pageC.close();

    // User D joins. Fresh again.
    const pageD = await context.newPage();
    const lobbyD = new LobbyPage(pageD);
    await lobbyD.goto(roomId);
    await lobbyD.enterName('UserD');
    await lobbyD.clickJoin();
    const roomD = new RoomPage(pageD);

    await expect(roomD.chatMessages).toHaveCount(0);

    await context.close();
  });

  test('Scenario 6 - Intermittent Media Control Toggling', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    const page1 = await context.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('User1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    const room1 = new RoomPage(page1);

    const page2 = await context.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('User2');
    await lobby2.clickJoin();
    const room2 = new RoomPage(page2);

    const page3 = await context.newPage();
    const lobby3 = new LobbyPage(page3);
    await lobby3.goto(roomId);
    await lobby3.enterName('User3');
    await lobby3.clickJoin();
    const room3 = new RoomPage(page3);

    // User1 toggles mic, User2 toggles camera, User3 toggles both
    await room1.toggleMic();
    await room2.toggleCam();
    await room3.toggleMic();
    await room3.toggleCam();

    // Verify indicators from page 1's perspective
    await expect(room1.micMutedIcon('User1')).toBeVisible();
    await expect(room1.camMutedIcon('User2')).toBeVisible();
    await expect(room1.micMutedIcon('User3')).toBeVisible();
    await expect(room1.camMutedIcon('User3')).toBeVisible();

    // Restore all
    await room1.toggleMic();
    await room2.toggleCam();
    await room3.toggleMic();
    await room3.toggleCam();

    // Verify indicators are removed
    await expect(room1.micMutedIcon('User1')).not.toBeVisible();
    await expect(room1.camMutedIcon('User2')).not.toBeVisible();
    await expect(room1.micMutedIcon('User3')).not.toBeVisible();
    await expect(room1.camMutedIcon('User3')).not.toBeVisible();

    await context.close();
  });
});
