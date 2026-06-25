import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 2: Room Navigation & Joining', () => {
  test('TC2.1 - Navigating directly to room URL shows name prompt for joining', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto('room-abc-123');
    
    await expect(lobby.nameInput).toBeVisible();
    await expect(lobby.joinRoomButton).toBeVisible();
  });

  test('TC2.2 - Successful joining by name shows room screen', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto('room-abc-123');
    
    await lobby.enterName('Присоединившийся');
    await lobby.clickJoin();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.3 - Joining non-existent room URL creates it automatically', async ({ page }) => {
    const randomRoomId = `room-${Math.random().toString(36).substring(7)}`;
    const lobby = new LobbyPage(page);
    await lobby.goto(randomRoomId);
    
    await lobby.enterName('Первый в Новой');
    await lobby.clickJoin();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await expect(room.videoTileByName('Первый в Новой')).toBeVisible();
    expect(page.url()).toContain(randomRoomId);
  });

  test('TC2.4 - Second participant joining shows both participant tiles in the grid', async ({ browser }) => {
    // Participant 1 creates a room
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Алиса');
    await lobby1.clickCreate();
    
    const room1 = new RoomPage(page1);
    await expect(room1.videoTileByName('Алиса')).toBeVisible();
    
    const roomUrl = page1.url();
    const roomId = roomUrl.split('/').pop();
    
    // Participant 2 joins
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Боб');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    
    // Both should see each other
    await expect(room2.videoTileByName('Боб')).toBeVisible();
    await expect(room2.videoTileByName('Алиса')).toBeVisible();
    
    await expect(room1.videoTileByName('Боб')).toBeVisible();
    
    await context1.close();
    await context2.close();
  });

  test('TC2.5 - Duplicate names are allowed and handled concurrently', async ({ browser }) => {
    // Participant 1 creates room
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Алекс');
    await lobby1.clickCreate();
    
    const roomUrl = page1.url();
    const roomId = roomUrl.split('/').pop();
    
    // Participant 2 joins with identical name "Алекс"
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Алекс');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    
    // The grid should have 2 video tiles with the name "Алекс"
    await expect(room2.videoTiles).toHaveCount(2);
    
    await context1.close();
    await context2.close();
  });
});
