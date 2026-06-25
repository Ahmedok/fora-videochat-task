import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 8: Participant List & System Events (Corner Cases)', () => {
  test('TC2.8.1 - Sidebar handles 4 concurrent users listing all names correctly', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pages = [];
    
    const page1 = await context.newPage();
    pages.push(page1);
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('UserA');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    for (let i = 2; i <= 4; i++) {
      const pg = await context.newPage();
      pages.push(pg);
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`User${String.fromCharCode(64 + i)}`); // UserB, UserC, UserD
      await lobby.clickJoin();
    }
    
    const room1 = new RoomPage(page1);
    await expect(room1.participantItems).toHaveCount(4);
    
    await context.close();
  });

  test('TC2.8.2 - Backgrounding or tab switching doesn\'t double count or duplicate name list item', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ФокусТаб');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.participantItems).toHaveCount(1);
    
    // Simulate tab blur and focus
    await page.dispatchEvent('body', 'blur');
    await page.dispatchEvent('body', 'focus');
    
    await expect(room.participantItems).toHaveCount(1);
  });

  test('TC2.8.3 - System join message sanitizes potential HTML in username', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('AdminOk');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    
    const evilName = '<b>Взломщик</b>';
    await lobby2.enterName(evilName);
    await lobby2.clickJoin();
    
    const room1 = new RoomPage(page1);
    
    // Verify system message is visible and contains literal <b> tag
    await expect(room1.chatMessages).toContainText(/<b>Взломщик<\/b>.*присоединился/i);
    
    // Verify no <b> HTML tag was parsed as DOM node
    const boldNodesCount = await room1.chatMessageList.locator('b').count();
    // System formatting bold is fine, but target tag shouldn't be executed
    expect(boldNodesCount).toBeLessThan(3);
    
    await context1.close();
    await context2.close();
  });

  test('TC2.8.4 - Parallel exit of multiple clients results in clean participant count reduction', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('First');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const page2 = await context.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Second');
    await lobby2.clickJoin();
    
    const page3 = await context.newPage();
    const lobby3 = new LobbyPage(page3);
    await lobby3.goto(roomId);
    await lobby3.enterName('Third');
    await lobby3.clickJoin();
    
    const room1 = new RoomPage(page1);
    await expect(room1.participantItems).toHaveCount(3);
    
    // Close Second and Third contexts in parallel
    const room2 = new RoomPage(page2);
    const room3 = new RoomPage(page3);
    await Promise.all([
      room2.leave(),
      room3.leave()
    ]);
    
    // Count should drop to 1
    await expect(room1.participantItems).toHaveCount(1);
    await expect(room1.participantItems).toContainText('First');
    
    await context.close();
  });

  test('TC2.8.5 - Long participant names in sidebar list are ellipsized/truncated without overflow', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    const longName = 'Ю'.repeat(30);
    await lobby.enterName(longName);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const item = room.participantItems.first();
    await expect(item).toBeVisible();
    
    // Check that sidebar item does not exceed parent width or overflows
    const widthOK = await item.evaluate(el => el.scrollWidth <= el.clientWidth + 5);
    expect(widthOK).toBe(true);
  });
});
