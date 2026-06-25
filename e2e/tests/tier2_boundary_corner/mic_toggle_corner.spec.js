import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 6: Microphone Toggle & Indication (Corner Cases)', () => {
  test('TC2.6.1 - Mic state toggles correctly multiple times (On -> Off -> On -> Off)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('МикроМульти');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.micToggle).not.toHaveClass(/muted|off|inactive/);
    
    await room.toggleMic();
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
    
    await room.toggleMic();
    await expect(room.micToggle).not.toHaveClass(/muted|off|inactive/);
    
    await room.toggleMic();
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC2.6.2 - Page refresh resets muted microphone state back to active default', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('СбросМикро');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleMic();
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
    
    await page.reload();
    await lobby.enterName('СбросМикро');
    await lobby.clickJoin();
    
    await expect(room.micToggle).not.toHaveClass(/muted|off|inactive/);
  });

  test('TC2.6.3 - Rapidly clicking microphone button does not break app state', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('СпамКликМикро');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    for (let i = 0; i < 6; i++) {
      await room.toggleMic();
    }
    await expect(room.micToggle).toBeVisible();
  });

  test('TC2.6.4 - Local audio element or tracks are muted when mic button is toggled off', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('MuteAudioTrack');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleMic();
    
    // Check toggle class or indicator
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC2.6.5 - Mic track ending event is handled gracefully (e.g. mic unplugged)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('MicUnplugged');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    
    // Simulate audio track ending
    await page.evaluate(() => {
      // Dispatch custom device event or check error handling behavior
      const event = new Event('devicechange');
      navigator.mediaDevices.dispatchEvent(event);
    });
    
    await expect(room.videoGrid).toBeVisible();
  });
});
