import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 11: Name Validation & Sanitization (Corner Cases)', () => {
  test('TC2.11.1 - Name containing control characters is blocked', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    // Inject control characters (0x07, 0x1B, etc.)
    await lobby.enterName('\x07\x1B\x00');
    await lobby.clickCreate();
    
    await expect(page).toHaveURL(/\/$/);
    await expect(lobby.errorMessage).toBeVisible();
  });

  test('TC2.11.2 - Mixed alphabet name (Russian + English + digits + space) is accepted', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const mixedName = 'Иван Ivan 123';
    await lobby.enterName(mixedName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await expect(room.videoTileByName(mixedName)).toBeVisible();
  });

  test('TC2.11.3 - SQL Injection payload in username is sanitized and handled safely', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const sqlPayload = "Admin'; DROP TABLE Rooms;--";
    await lobby.enterName(sqlPayload);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    const tileText = await room.videoTiles.first().textContent();
    expect(tileText).not.toBeNull();
  });

  test('TC2.11.4 - Inputs restrict maximum character length to 30 characters natively', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    // Check if input element has maxLength attribute set to 30
    const maxLength = await lobby.nameInput.getAttribute('maxlength');
    if (maxLength) {
      expect(parseInt(maxLength)).toBeLessThanOrEqual(30);
    } else {
      // If no attribute, verify character truncation occurs upon fill
      const tooLong = 'A'.repeat(50);
      await lobby.enterName(tooLong);
      const val = await lobby.nameInput.inputValue();
      expect(val.length).toBeLessThanOrEqual(30);
    }
  });

  test('TC2.11.5 - Emojis inside name are processed without causing React or Server errors', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const emojiName = 'Алекс 🚀🔥';
    await lobby.enterName(emojiName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
  });
});
