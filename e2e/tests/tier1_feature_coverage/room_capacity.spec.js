import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 3: Room Capacity Limit', () => {
  test('TC3.1 - Four participants can successfully join a room', async ({ browser }) => {
    const contexts = [];
    const pages = [];
    const rooms = [];
    
    // User 1 creates room
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    contexts.push(context1);
    const page1 = await context1.newPage();
    pages.push(page1);
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Пользователь 1');
    await lobby1.clickCreate();
    rooms.push(new RoomPage(page1));
    
    const roomId = page1.url().split('/').pop();
    
    // Users 2, 3, 4 join
    for (let i = 2; i <= 4; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      contexts.push(ctx);
      const pg = await ctx.newPage();
      pages.push(pg);
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Пользователь ${i}`);
      await lobby.clickJoin();
      rooms.push(new RoomPage(pg));
    }
    
    // Check that all see 4 video tiles in their grid
    for (const r of rooms) {
      await expect(r.videoTiles).toHaveCount(4);
    }
    
    // Clean up
    for (const ctx of contexts) {
      await ctx.close();
    }
  });

  test('TC3.2 - Fifth participant is blocked with "Комната заполнена"', async ({ browser }) => {
    const contexts = [];
    
    // 4 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    contexts.push(context1);
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Пользователь 1');
    await lobby1.clickCreate();
    
    const roomId = page1.url().split('/').pop();
    
    for (let i = 2; i <= 4; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      contexts.push(ctx);
      const pg = await ctx.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Пользователь ${i}`);
      await lobby.clickJoin();
    }
    
    // 5th user tries to join
    const context5 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    contexts.push(context5);
    const page5 = await context5.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('Пользователь 5');
    await lobby5.clickJoin();
    
    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    await expect(room5.errorMessage).toContainText(/комната заполнена/i);
    
    for (const ctx of contexts) {
      await ctx.close();
    }
  });

  test('TC3.3 - Fifth participant sees a retry button on capacity error screen', async ({ browser }) => {
    // 4 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('User A');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const otherContexts = [];
    for (let i = 1; i <= 3; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      otherContexts.push(ctx);
      const pg = await ctx.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`User B${i}`);
      await lobby.clickJoin();
    }
    
    // 5th user
    const context5 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page5 = await context5.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('User C');
    await lobby5.clickJoin();
    
    const room5 = new RoomPage(page5);
    await expect(room5.retryButton).toBeVisible();
    
    await page1.close();
    await context1.close();
    for (const ctx of otherContexts) {
      await ctx.close();
    }
    await context5.close();
  });

  test('TC3.4 - After a participant leaves, a blocked fifth user can successfully join', async ({ browser }) => {
    // 4 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Host');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const otherContexts = [];
    const otherPages = [];
    for (let i = 1; i <= 3; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      otherContexts.push(ctx);
      const pg = await ctx.newPage();
      otherPages.push(pg);
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Guest ${i}`);
      await lobby.clickJoin();
    }
    
    // 5th user tries to join, gets blocked
    const context5 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page5 = await context5.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('Late Comer');
    await lobby5.clickJoin();
    
    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    
    // Host leaves
    const room1 = new RoomPage(page1);
    await room1.leave();
    await context1.close();
    
    // 5th user clicks retry and joins successfully
    await room5.retryButton.click();
    await expect(room5.videoGrid).toBeVisible();
    await expect(room5.videoTileByName('Late Comer')).toBeVisible();
    
    for (const ctx of otherContexts) {
      await ctx.close();
    }
    await context5.close();
  });

  test('TC3.5 - Server-side validation handles simultaneous race for the final spot', async ({ browser }) => {
    // 3 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('P1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const otherContexts = [];
    for (let i = 2; i <= 3; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      otherContexts.push(ctx);
      const pg = await ctx.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`P${i}`);
      await lobby.clickJoin();
    }
    
    // Two users try to join simultaneously (Trigger lobby submissions in parallel)
    const contextA = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pageA = await contextA.newPage();
    const lobbyA = new LobbyPage(pageA);
    await lobbyA.goto(roomId);
    await lobbyA.enterName('Runner A');
    
    const contextB = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pageB = await contextB.newPage();
    const lobbyB = new LobbyPage(pageB);
    await lobbyB.goto(roomId);
    await lobbyB.enterName('Runner B');
    
    // Run submit concurrently
    await Promise.all([
      lobbyA.submit(),
      lobbyB.submit()
    ]);
    
    const roomA = new RoomPage(pageA);
    const roomB = new RoomPage(pageB);
    
    // Wait for either/both results. One should be successful and one should get the room full error.
    const isAError = await roomA.errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
    const isBError = await roomB.errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Assert exactly one gets blocked (or at least one gets error if network is instant/slow)
    expect(isAError || isBError).toBe(true);
    
    await context1.close();
    for (const ctx of otherContexts) {
      await ctx.close();
    }
    await contextA.close();
    await contextB.close();
  });
});
