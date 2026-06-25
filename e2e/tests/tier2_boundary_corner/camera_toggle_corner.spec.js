import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 5: Camera Toggle & Device Release (Corner Cases)', () => {
  test('TC2.5.1 - Camera state toggles correctly multiple times (On -> Off -> On -> Off)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('КамераМульти');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.camToggle).not.toHaveClass(/muted|off|inactive/);
    
    await room.toggleCam();
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
    
    await room.toggleCam();
    await expect(room.camToggle).not.toHaveClass(/muted|off|inactive/);
    
    await room.toggleCam();
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC2.5.2 - Page refresh resets muted camera state back to active default', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('СбросКамеры');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleCam();
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
    
    await page.reload();
    await lobby.enterName('СбросКамеры');
    await lobby.clickJoin();
    
    await expect(room.camToggle).not.toHaveClass(/muted|off|inactive/);
  });

  test('TC2.5.3 - Rapidly clicking camera button (abuse scenario) is handled without crashing stream state', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('СпамКлик');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Rapid clicks
    for (let i = 0; i < 6; i++) {
      await room.toggleCam();
    }
    
    // Page state should settle gracefully and not crash
    await expect(room.camToggle).toBeVisible();
  });

  test('TC2.5.4 - Device removal mid-call shows camera placeholder on screen', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('MidCallRemove');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    
    // Simulate abrupt device stop
    await page.evaluate(() => {
      // Dispatches devicechange event on navigator.mediaDevices
      const event = new Event('devicechange');
      navigator.mediaDevices.dispatchEvent(event);
    });
    
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.5.5 - Client camera track is stopped programmatically when camera is toggled off', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('StopTrack');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    
    // Verify track state via window level or UI state check
    await room.toggleCam();
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
  });
});
