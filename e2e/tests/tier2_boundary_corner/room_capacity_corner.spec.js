import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 3: Room Capacity Limit (Corner Cases)', () => {
  test('TC2.3.1 - Abrupt socket disconnect of a participant instantly recycles their slot for a 5th user', async ({ browser }) => {
    // 4 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('U1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const otherContexts = [];
    for (let i = 2; i <= 4; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      otherContexts.push(ctx);
      const pg = await ctx.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`U${i}`);
      await lobby.clickJoin();
    }
    
    // User 5 gets blocked
    const context5 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page5 = await context5.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('U5');
    await lobby5.clickJoin();
    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    
    // Abruptly close User 4 context (no graceful click)
    const abruptCtx = otherContexts.pop();
    await abruptCtx.close();
    
    // User 5 clicks retry and should get in immediately
    await room5.retryButton.click();
    await expect(room5.videoGrid).toBeVisible();
    await expect(room5.videoTileByName('U5')).toBeVisible();
    
    await context1.close();
    for (const ctx of otherContexts) {
      await ctx.close();
    }
    await context5.close();
  });

  test('TC2.3.2 - Cloned browser tabs from the same user occupy separate slots', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    // Tab 1 creates room
    const page1 = await context.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Self1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    // Tab 2 joins
    const page2 = await context.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Self2');
    await lobby2.clickJoin();
    
    // Tab 3 joins
    const page3 = await context.newPage();
    const lobby3 = new LobbyPage(page3);
    await lobby3.goto(roomId);
    await lobby3.enterName('Self3');
    await lobby3.clickJoin();
    
    // Tab 4 joins
    const page4 = await context.newPage();
    const lobby4 = new LobbyPage(page4);
    await lobby4.goto(roomId);
    await lobby4.enterName('Self4');
    await lobby4.clickJoin();
    
    // Tab 5 joins (Blocked)
    const page5 = await context.newPage();
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('Self5');
    await lobby5.clickJoin();
    
    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    await expect(room5.errorMessage).toContainText(/комната заполнена/i);
    
    await context.close();
  });

  test('TC2.3.3 - Capacity limit is isolated to specific rooms (Room A full does not affect Room B)', async ({ browser }) => {
    // Room A becomes full
    const contextA = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pageA1 = await contextA.newPage();
    const lobbyA1 = new LobbyPage(pageA1);
    await lobbyA1.goto();
    await lobbyA1.enterName('RA1');
    await lobbyA1.clickCreate();
    const roomAId = pageA1.url().split('/').pop();
    
    for (let i = 2; i <= 4; i++) {
      const pg = await contextA.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomAId);
      await lobby.enterName(`RA${i}`);
      await lobby.clickJoin();
    }
    
    // Room B is created and a user can join it
    const contextB = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const pageB1 = await contextB.newPage();
    const lobbyB1 = new LobbyPage(pageB1);
    await lobbyB1.goto();
    await lobbyB1.enterName('RB1');
    await lobbyB1.clickCreate();
    
    const roomB = new RoomPage(pageB1);
    await expect(roomB.videoGrid).toBeVisible();
    await expect(roomB.videoTileByName('RB1')).toBeVisible();
    
    await contextA.close();
    await contextB.close();
  });

  test('TC2.3.4 - The 5th participant is not sent signaling events', async ({ browser }) => {
    // 4 users join
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Host1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const otherContexts = [];
    for (let i = 2; i <= 4; i++) {
      const ctx = await browser.newContext({ permissions: ['microphone', 'camera'] });
      otherContexts.push(ctx);
      const pg = await ctx.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`Guest${i}`);
      await lobby.clickJoin();
    }
    
    // 5th user joins (and fails)
    const context5 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page5 = await context5.newPage();
    
    // Listen for peer connection events or signals on window
    await page5.addInitScript(() => {
      window.rtcInitialized = false;
      const OrigRTC = window.RTCPeerConnection;
      window.RTCPeerConnection = function(...args) {
        window.rtcInitialized = true;
        return new OrigRTC(...args);
      };
    });
    
    const lobby5 = new LobbyPage(page5);
    await lobby5.goto(roomId);
    await lobby5.enterName('Rejected5');
    await lobby5.clickJoin();
    
    const room5 = new RoomPage(page5);
    await expect(room5.errorMessage).toBeVisible();
    
    // Verify that RTCPeerConnection was never constructed for the 5th user
    const rtcInitialized = await page5.evaluate(() => window.rtcInitialized);
    expect(rtcInitialized).toBe(false);
    
    await context1.close();
    for (const ctx of otherContexts) {
      await ctx.close();
    }
    await context5.close();
  });

  test('TC2.3.5 - Direct API join request bypass is rejected by server socket rules', async () => {
    const socket = io('http://localhost:3001', {
      transports: ['websocket'],
      forceNew: true,
    });

    const joinResult = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.disconnect();
        reject(new Error('Socket callback timeout'));
      }, 5000);

      socket.on('connect', () => {
        // Attempt to join with invalid/bypassed rules (e.g. invalid name format)
        socket.emit('room:join', { roomId: '00000000-0000-4000-8000-000000000000', name: '' }, (response) => {
          clearTimeout(timer);
          socket.disconnect();
          resolve(response);
        });
      });

      socket.on('connect_error', (err) => {
        clearTimeout(timer);
        socket.disconnect();
        reject(err);
      });
    });

    expect(joinResult.success).toBe(false);
    expect(joinResult.error).toBeDefined();
  });
});
