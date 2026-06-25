import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 1: Lobby & Room Creation (Corner Cases)', () => {
  test('TC2.1.1 - Creating a room with leading/trailing spaces in name trims the name', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('  Ник с Пробелами  ');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await expect(room.videoTileByName('Ник с Пробелами')).toBeVisible();
  });

  test('TC2.1.2 - Double clicking create button creates exactly one room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Быстрый клик');
    
    // Double click
    await lobby.createRoomButton.dblclick();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // URL shouldn't be nested or broken, should contain one roomId
    const url = page.url();
    const matches = url.match(/\//g) || [];
    expect(matches.length).toBeLessThan(4); // e.g. http://localhost:5173/roomid has 3 slashes
  });

  test('TC2.1.3 - Offline server shows connection error display', async ({ page, context }) => {
    // Route socket connection requests to block/fail to simulate server offline
    await context.route('**/socket.io/**', route => route.abort());

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Юзер Оффлайн');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    // Should show error screen due to server unavailability
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/сервер/i);
  });

  test('TC2.1.4 - Query string parameters in lobby URL are preserved or ignored gracefully', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await page.goto('/?ref=test&utm_source=mock');
    
    await lobby.enterName('Параметры');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.1.5 - Pasted multi-line text into name input is single-lined and sanitized', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    // Paste text with newlines
    await lobby.nameInput.focus();
    await page.keyboard.insertText("Имя\nВтораяСтрока");
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Check that newline was stripped/replaced
    const tileText = await room.videoTiles.first().textContent();
    expect(tileText).not.toContain('\n');
  });
});
