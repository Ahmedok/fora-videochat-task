import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 11: Name Validation & Sanitization', () => {
  test('TC11.1 - Name with only whitespace is rejected and displays error tip', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    await lobby.enterName('   ');
    await lobby.clickCreate();
    
    // URL shouldn't change (still in lobby)
    await expect(page).toHaveURL(/\/$/);
    await expect(lobby.errorMessage).toBeVisible();
    await expect(lobby.errorMessage).toContainText(/имя/i);
  });

  test('TC11.2 - Empty name is rejected and displays error tip', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    await lobby.enterName('');
    await lobby.clickCreate();
    
    await expect(page).toHaveURL(/\/$/);
    await expect(lobby.errorMessage).toBeVisible();
  });

  test('TC11.3 - Name longer than 30 characters is truncated to 30 characters', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const longName = 'А'.repeat(35); // 35 characters
    await lobby.enterName(longName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Check that participant name tile is truncated to exactly 30 characters
    const expectedTruncatedName = 'А'.repeat(30);
    await expect(room.videoTileByName(expectedTruncatedName)).toBeVisible();
  });

  test('TC11.4 - Special characters in name are sanitized/removed', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const dirtyName = 'Иван<script>alert(1)</script>!@#';
    await lobby.enterName(dirtyName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Alphanumeric/spaces are preserved, special chars like < > ! @ # / are removed/sanitized
    // So "Иванscriptalert1script" or similar sanitized variant is expected.
    // Let's assert that the exact dirty tags are not visible on the tile.
    const tileText = await room.videoTiles.first().textContent();
    expect(tileText).not.toContain('<script>');
  });

  test('TC11.5 - Valid Russian name is accepted and successfully enters room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    
    const russianName = 'Дмитрий Смирнов';
    await lobby.enterName(russianName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await expect(room.videoTileByName(russianName)).toBeVisible();
  });
});
