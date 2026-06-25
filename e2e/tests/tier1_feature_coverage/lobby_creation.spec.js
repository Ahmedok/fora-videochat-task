import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 1: Lobby & Room Creation', () => {
  test('TC1.1 - Lobby page renders all required UI elements', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    // Verify visibility of key elements
    await expect(lobby.nameInput).toBeVisible();
    await expect(lobby.createRoomButton).toBeVisible();
  });

  test('TC1.2 - Successful room creation from lobby redirects to room URL', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    await lobby.enterName('Тестовый Пользователь');
    await lobby.clickCreate();
    
    // Expect URL to change from '/' to a specific roomId
    await expect(page).not.toHaveURL(/\/$/);
    const url = page.url();
    const roomId = url.split('/').pop();
    expect(roomId).toBeTruthy();
    expect(roomId.length).toBeGreaterThan(5);
  });

  test('TC1.3 - Form submission by pressing Enter creates a room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    await lobby.enterName('Ввод с Enter');
    await lobby.nameInput.press('Enter');
    
    await expect(page).not.toHaveURL(/\/$/);
  });

  test('TC1.4 - Room creator becomes first participant in the grid', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const name = 'Создатель Комнаты';
    await lobby.enterName(name);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await expect(room.videoTileByName(name)).toBeVisible();
  });

  test('TC1.5 - Room creator is marked as self-view in UI', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    await lobby.enterName('Я');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.selfView).toBeVisible();
  });
});
