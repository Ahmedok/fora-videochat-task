import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Tier 3: Cross-Feature Combinations (Pairwise)', () => {
  test('TC3.1 - Chat during camera toggling (Chat + Camera)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('ChatterA');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('ChatterB');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);

    // ChatterA sends message, mutes camera, sends message
    await room1.sendChatMessage('Привет! Выключаю камеру.');
    await room1.toggleCam();
    await room1.sendChatMessage('Камера выключена.');

    // ChatterB verifies messages and avatar placeholder
    await expect(room2.chatMessages).toHaveCount(2);
    await expect(room2.camMutedIcon('ChatterA')).toBeVisible();

    await context1.close();
    await context2.close();
  });

  test('TC3.2 - Chat during microphone toggling (Chat + Mic)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('TalkerA');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('TalkerB');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);

    await room1.sendChatMessage('Выключаю микрофон');
    await room1.toggleMic();
    await room1.sendChatMessage('Я теперь молчу.');

    await expect(room2.chatMessages).toHaveCount(2);
    await expect(room2.micMutedIcon('TalkerA')).toBeVisible();

    await context1.close();
    await context2.close();
  });

  test('TC3.3 - Name validation with duplicate names joining and texting (Name + Chat)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Алекс');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Алекс');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);

    await room1.sendChatMessage('Привет от первого Алекса');
    await room2.sendChatMessage('Привет от второго Алекса');

    // Both messages are visible in chat log for both users
    await expect(room1.chatMessages).toHaveCount(2);
    await expect(room2.chatMessages).toHaveCount(2);

    await context1.close();
    await context2.close();
  });

  test('TC3.4 - Leaving room while text chat input has unsaved text (Leave + Chat)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Недописал');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await room.chatInput.fill('Я не успел отправить это...');
    await room.leave();

    await expect(page).toHaveURL(/\/$/);
  });

  test('TC3.5 - Device permission denied user participates in text chat (Device Denial + Chat)', async ({ page }) => {
    // Block devices
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('НемойЮзер');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await room.sendChatMessage('У меня нет камеры, но я могу писать!');
    
    await expect(room.chatMessages).toHaveCount(1);
    await expect(room.chatMessages.first()).toContainText('У меня нет камеры, но я могу писать!');
  });

  test('TC3.6 - Blocked 5th participant can still see the correct URL of the room (Capacity + Navigation)', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Admin');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    for (let i = 2; i <= 4; i++) {
      const pg = await context.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Guest${i}`);
      await lobby.clickJoin();
    }

    // 5th user tries to join
    const page5 = await context.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('Guest5');
    await lobby5.clickJoin();

    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    
    // Expect URL of page5 to still contain the room ID (navigation is correct, capacity error is overlays/inline)
    expect(page5.url()).toContain(roomId);

    await context.close();
  });

  test('TC3.7 - Rapid camera toggle and message sending concurrently (Camera + Chat + Concurrency)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('БыстрыйДевайс');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    
    // Trigger concurrently
    await Promise.all([
      room.toggleCam(),
      room.sendChatMessage('Быстрый клик с камерой!')
    ]);

    await expect(room.chatMessages).toHaveCount(1);
  });

  test('TC3.8 - Disconnect and reconnect retains local audio/video states (Mic/Cam + Socket)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ЮзерДисконнект');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    
    // Mute microphone
    await room.toggleMic();
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
    
    // Simulate socket disconnect
    await page.evaluate(() => {
      if (window.socket) {
        window.socket.disconnect();
      }
    });

    // Simulate socket reconnect
    await page.evaluate(() => {
      if (window.socket) {
        window.socket.connect();
      }
    });

    // Mic state should remain muted
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC3.9 - User A leaving while User B is typing does not throw errors (Participant List + Chat)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('UserA');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('UserB');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);

    // UserB starts typing
    await room2.chatInput.fill('Я печатаю...');
    
    // UserA leaves
    await room1.leave();
    await context1.close();

    // UserB can still finish sending message
    await room2.chatSendButton.click();
    await expect(room2.chatMessages).toHaveCount(1);

    await context2.close();
  });

  test('TC3.10 - Copying room invitation link while camera is muted (Copy Link + Cam)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Копир');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await room.toggleCam();
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);

    await room.copyLink();
    
    // Camera is still muted
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC3.11 - Receiving chat message while hot-plugging device (Chat + Devicechange)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('User1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('User2');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);

    // Trigger devicechange on page1
    await page1.evaluate(() => {
      const event = new Event('devicechange');
      navigator.mediaDevices.dispatchEvent(event);
    });

    // User2 sends message
    await room2.sendChatMessage('Привет во время горячей замены!');

    // User1 receives it without crash
    await expect(room1.chatMessages).toContainText('Привет во время горячей замены!');

    await context1.close();
    await context2.close();
  });
});
