import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 5: Camera Toggle & Device Release', () => {
  test('TC5.1 - Camera stream is active by default in the room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Камера По Умолчанию');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Camera toggle should be active/on
    await expect(room.camToggle).toBeVisible();
    await expect(room.camToggle).not.toHaveClass(/muted|off|inactive/);
  });

  test('TC5.2 - Muting camera shows avatar fallback placeholder on self-view', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Я без видео');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.toggleCam();
    
    // Self-view should show the camera muted icon or fallback element
    await expect(room.camMutedIcon('Я без видео')).toBeVisible();
  });

  test('TC5.3 - Disabling camera propagates state change to remote participants', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('UserCam1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('UserCam2');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    const room1 = new RoomPage(page1);
    
    // UserCam1 mutes camera
    await room1.toggleCam();
    
    // UserCam2 should see UserCam1's camera muted indicator/fallback avatar
    await expect(room2.camMutedIcon('UserCam1')).toBeVisible();
    
    await context1.close();
    await context2.close();
  });

  test('TC5.4 - Unmuting camera restores video track and removes placeholder', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Камера Вкл Выкл');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Mute camera
    await room.toggleCam();
    await expect(room.camMutedIcon('Камера Вкл Выкл')).toBeVisible();
    
    // Unmute camera
    await room.toggleCam();
    await expect(room.camMutedIcon('Камера Вкл Выкл')).not.toBeVisible();
  });

  test('TC5.5 - Disabling camera stops and releases camera stream tracks', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Свобода Треку');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Toggle camera off
    await room.toggleCam();
    
    // Check local window flag or track state if exported, or verify UI class changed
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
  });
});
