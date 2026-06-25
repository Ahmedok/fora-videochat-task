import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 8: Participant List & System Events', () => {
  test('TC8.1 - Creator name is listed in participant panel', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ПервыйУчастник');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.participantList).toBeVisible();
    await expect(room.participantItems).toContainText('ПервыйУчастник');
  });

  test('TC8.2 - Participant list dynamically expands when second user joins', async ({ browser }) => {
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
    const room2 = new RoomPage(page2);
    
    await expect(room1.participantItems).toHaveCount(2);
    await expect(room1.participantItems).toContainText('UserA');
    await expect(room1.participantItems).toContainText('UserB');
    
    await expect(room2.participantItems).toHaveCount(2);
    
    await context1.close();
    await context2.close();
  });

  test('TC8.3 - System message triggers when a remote participant joins', async ({ browser }) => {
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
    // There should be a system message containing "UserB" and joining text
    await expect(room1.chatMessages).toContainText(/UserB.*присоединился/i);
    
    await context1.close();
    await context2.close();
  });

  test('TC8.4 - Participant list shrinks when a user leaves', async ({ browser }) => {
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
    const room2 = new RoomPage(page2);
    
    await expect(room1.participantItems).toHaveCount(2);
    
    // UserB leaves
    await room2.leave();
    await context2.close();
    
    // Participant list on UserA page should shrink back to 1
    await expect(room1.participantItems).toHaveCount(1);
    await expect(room1.participantItems).toContainText('UserA');
    await expect(room1.participantItems).not.toContainText('UserB');
    
    await context1.close();
  });

  test('TC8.5 - System message triggers when a remote participant leaves', async ({ browser }) => {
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
    const room2 = new RoomPage(page2);
    
    // User B leaves
    await room2.leave();
    await context2.close();
    
    // System message about exit
    await expect(room1.chatMessages).toContainText(/UserB.*покинул/i);
    
    await context1.close();
  });
});
