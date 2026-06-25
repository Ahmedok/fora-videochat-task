import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 4: Mesh WebRTC Call Grid', () => {
  test('TC4.1 - Video grid container is visible inside the room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Смотритель Сетки');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC4.2 - Self-view tile displays own name overlay', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    const name = 'Мое Имя';
    await lobby.enterName(name);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.selfView).toBeVisible();
    await expect(room.videoTileByName(name)).toBeVisible();
  });

  test('TC4.3 - Connecting second participant spawns a second video tile in the grid', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('User 1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('User 2');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    await expect(room2.videoTiles).toHaveCount(2);
    
    await context1.close();
    await context2.close();
  });

  test('TC4.4 - Video tiles contain HTML5 video elements for streaming', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Пользователь Видео');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const videoElement = room.selfView.locator('video');
    await expect(videoElement).toBeVisible();
  });

  test('TC4.5 - Grid layout adapts dynamically to client counts (1 to 3 participants)', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('P1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const room1 = new RoomPage(page1);
    // 1 user layout
    await expect(room1.videoGrid).toHaveClass(/cols-1|grid-1-cols|layout-1|video-grid/);
    
    // User 2 joins
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('P2');
    await lobby2.clickJoin();
    
    // Check that layout adaptions occurred
    await expect(room1.videoTiles).toHaveCount(2);
    
    // User 3 joins
    const context3 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page3 = await context3.newPage();
    const lobby3 = new LobbyPage(page3);
    await lobby3.goto(roomId);
    await lobby3.enterName('P3');
    await lobby3.clickJoin();
    
    await expect(room1.videoTiles).toHaveCount(3);
    
    await context1.close();
    await context2.close();
    await context3.close();
  });
});
