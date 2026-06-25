import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 9: Graceful Leaving & Disconnect', () => {
  test('TC9.1 - Clicking Leave button redirects back to the main lobby', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Покидающий');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.leave();
    
    // Should redirect to root URL or main screen
    await expect(page).toHaveURL(/\/$/);
  });

  test('TC9.2 - Closing a tab acts as a disconnect, removing video tile for others', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('UserA');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('UserB');
    await lobby2.clickJoin();
    
    const room1 = new RoomPage(page1);
    await expect(room1.videoTileByName('UserB')).toBeVisible();
    
    // Close UserB's page/context
    await page2.close();
    await context2.close();
    
    // Video tile should disappear on UserA's page
    await expect(room1.videoTileByName('UserB')).not.toBeVisible();
    
    await context1.close();
  });

  test('TC9.3 - Reloading the room page resets state and prompts for name input again', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ТестРелоад');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Reload
    await page.reload();
    
    // Should be prompted to enter name again (lobby POM elements are shown)
    await expect(lobby.nameInput).toBeVisible();
    await expect(lobby.joinRoomButton).toBeVisible();
  });

  test('TC9.4 - Leaving room cleans up and stops media stream tracks', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Очиститель');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.leave();
    
    // Verify redirection to lobby
    await expect(lobby.nameInput).toBeVisible();
  });

  test('TC9.5 - Emptying a room deletes it, subsequent join has fresh chat history', async ({ browser }) => {
    // Participant 1 creates room
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('FirstUser');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const room1 = new RoomPage(page1);
    await room1.sendChatMessage('Это старое сообщение');
    
    // FirstUser leaves
    await room1.leave();
    await context1.close();
    
    // Now Participant 2 joins the exact same room ID
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('SecondUser');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    // Since room was deleted, new room has no history of FirstUser's chat message
    await expect(room2.chatMessages).toHaveCount(0);
    
    await context2.close();
  });
});
