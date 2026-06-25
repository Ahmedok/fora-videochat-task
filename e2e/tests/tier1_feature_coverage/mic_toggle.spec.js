import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 6: Microphone Toggle & Indication', () => {
  test('TC6.1 - Microphone is active by default on join', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Микрофон Вкл');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.micToggle).toBeVisible();
    await expect(room.micToggle).not.toHaveClass(/muted|off|inactive/);
  });

  test('TC6.2 - Clicking microphone toggle updates the toggle state UI', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Тест Микро');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleMic();
    
    // Check if class styling reflects muted state
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC6.3 - Muting microphone shows a muted icon indicator on self-view', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    const name = 'Молчун';
    await lobby.enterName(name);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleMic();
    
    await expect(room.micMutedIcon(name)).toBeVisible();
  });

  test('TC6.4 - Muting microphone propagates muted indicator to remote users', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('MutedUser');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Listener');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    const room1 = new RoomPage(page1);
    
    // MutedUser toggles microphone off
    await room1.toggleMic();
    
    // Listener should see MutedUser's muted icon
    await expect(room2.micMutedIcon('MutedUser')).toBeVisible();
    
    await context1.close();
    await context2.close();
  });

  test('TC6.5 - Unmuting microphone removes the muted indicator from self-view', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    const name = 'Говорун';
    await lobby.enterName(name);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Mute
    await room.toggleMic();
    await expect(room.micMutedIcon(name)).toBeVisible();
    
    // Unmute
    await room.toggleMic();
    await expect(room.micMutedIcon(name)).not.toBeVisible();
  });
});
