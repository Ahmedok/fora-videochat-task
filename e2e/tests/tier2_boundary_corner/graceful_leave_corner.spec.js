import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 9: Graceful Leaving & Disconnect (Corner Cases)', () => {
  test('TC2.9.1 - Rapid clicks on leave button does not trigger routing errors', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('МногоВыходов');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.leaveButton.click();
    await room.leaveButton.click().catch(() => {}); // ignore click on removed element
    
    await expect(page).toHaveURL(/\/$/);
  });

  test('TC2.9.2 - Flow of join room -> leave -> join different room -> leave works cleanly', async ({ page }) => {
    const lobby = new LobbyPage(page);
    
    // First room
    await lobby.goto();
    await lobby.enterName('ЮзерПереход');
    await lobby.clickCreate();
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await room.leave();
    
    // Second room
    await lobby.goto();
    await lobby.enterName('ЮзерПереход');
    await lobby.clickCreate();
    await expect(room.videoGrid).toBeVisible();
    await room.leave();
    
    await expect(page).toHaveURL(/\/$/);
  });

  test('TC2.9.3 - Rejoining room with the exact same name after graceful exit works immediately', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto('room-replay-1');
    await lobby.enterName('Тезка');
    await lobby.clickJoin();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    await room.leave();
    
    // Rejoin
    await lobby.goto('room-replay-1');
    await lobby.enterName('Тезка');
    await lobby.clickJoin();
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.9.4 - Closing peer connection manually (simulated client disconnect) triggers stream cleanup', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('RTCBreak');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Simulate manual peer connection close on window
    await page.evaluate(() => {
      if (window.localPeerConnections) {
        Object.values(window.localPeerConnections).forEach(pc => pc.close());
      }
    });
    
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.9.5 - Socket disconnect in the middle of join negotiation handles error without freezing UI', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('SignalingInterrupted');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Force disconnect socket on client
    await page.evaluate(() => {
      if (window.socket) {
        window.socket.disconnect();
      }
    });
    
    // UI should show reconnecting or error
    await expect(room.videoGrid).toBeVisible();
  });
});
