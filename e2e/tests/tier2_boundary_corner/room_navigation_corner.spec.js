import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 2: Room Navigation & Joining (Corner Cases)', () => {
  test('TC2.2.1 - Room ID is case-insensitive or normalized upon joining', async ({ page }) => {
    const lobby = new LobbyPage(page);
    // Go to mixed-case Room ID
    await lobby.goto('MyRoomNameID');
    await lobby.enterName('ЮзерРегистр');
    await lobby.clickJoin();

    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Check that URL is either preserved or normalized lower-case
    const url = page.url();
    expect(url.toLowerCase()).toContain('myroomnameid');
  });

  test('TC2.2.2 - Extremely long Room ID in path is handled gracefully', async ({ page }) => {
    const lobby = new LobbyPage(page);
    const superLongId = 'a'.repeat(200);
    await lobby.goto(superLongId);
    await lobby.enterName('ЮзерДлиннаяКомната');
    await lobby.clickJoin();

    const room = new RoomPage(page);
    // Should either enter or show a clear validation error
    const isGrid = await room.videoGrid.isVisible();
    const isError = await room.errorMessage.isVisible();
    expect(isGrid || isError).toBe(true);
  });

  test('TC2.2.3 - Accessing room path containing invalid special characters is sanitized', async ({ page }) => {
    const lobby = new LobbyPage(page);
    // Path containing spaces and special symbols
    await lobby.goto('room name!@#');
    await lobby.enterName('Санитайз');
    await lobby.clickJoin();

    const room = new RoomPage(page);
    // Should successfully render page or display warning
    const isGrid = await room.videoGrid.isVisible();
    const isError = await room.errorMessage.isVisible();
    expect(isGrid || isError).toBe(true);
  });

  test('TC2.2.4 - Simulating old browser without WebRTC support displays error screen', async ({ page }) => {
    // Delete WebRTC APIs
    await page.addInitScript(() => {
      delete window.RTCPeerConnection;
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('СтарыйБраузер');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/поддерж/i); // Expect Russian word for support "поддерживает" or "поддержка"
  });

  test('TC2.2.5 - Navigation to a sub-route under the room ID redirects gracefully', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await page.goto('/room123/extra-subpath');
    
    // Should fallback to room123 or show lobby
    await expect(lobby.nameInput).toBeVisible();
  });
});
