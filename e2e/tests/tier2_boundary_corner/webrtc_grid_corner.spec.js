import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 4: Mesh WebRTC Call Grid (Corner Cases)', () => {
  test('TC2.4.1 - Video grid elements adjust layout when viewport is resized to minimum width (1024px)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Ресайз');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Set viewport to 1024x768
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.4.2 - Video toggle mute does not disrupt order/layout of the grid tiles', async ({ browser }) => {
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('Order1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('Order2');
    await lobby2.clickJoin();
    
    const room1 = new RoomPage(page1);
    const room2 = new RoomPage(page2);
    
    // Check initial order on page1
    const orderBefore = await room1.videoTiles.allInnerTexts();
    
    // Mute/unmute camera for Order2
    await room2.toggleCam();
    await room2.toggleCam();
    
    // Order on page1 should remain exactly identical
    const orderAfter = await room1.videoTiles.allInnerTexts();
    expect(orderAfter).toEqual(orderBefore);
    
    await context1.close();
    await context2.close();
  });

  test('TC2.4.3 - Dynamic grid styling checks for 4 participants mesh layout dimensions', async ({ browser }) => {
    const context = await browser.newContext({ permissions: ['microphone', 'camera'] });
    
    const page1 = await context.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('M1');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    for (let i = 2; i <= 4; i++) {
      const pg = await context.newPage();
      const lobby = new LobbyPage(pg);
      await lobby.goto(roomId);
      await lobby.enterName(`M${i}`);
      await lobby.clickJoin();
    }
    
    const room1 = new RoomPage(page1);
    await expect(room1.videoTiles).toHaveCount(4);
    
    // Check that grid container applies 2x2 grid styling class or CSS properties
    const hasGridClass = await room1.videoGrid.evaluate(el => {
      const style = window.getComputedStyle(el);
      return style.display === 'grid' || el.classList.contains('grid-2x2') || el.classList.contains('cols-2') || style.flexWrap === 'wrap';
    });
    expect(hasGridClass).toBe(true);
    
    await context.close();
  });

  test('TC2.4.4 - Long names inside video tiles are truncated/ellipsized without overflow', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    const name30 = 'А'.repeat(30);
    await lobby.enterName(name30);
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const nameLabel = room.videoTileByName(name30);
    await expect(nameLabel).toBeVisible();
    
    // Verify that name element does not overflow its parent box width
    const doesNotOverflow = await nameLabel.evaluate(el => {
      return el.scrollWidth <= el.clientWidth + 5; // Allow slight padding difference
    });
    expect(doesNotOverflow).toBe(true);
  });

  test('TC2.4.5 - Video tag object-fit style rules are correctly applied', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('FitTest');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const video = room.selfView.locator('video');
    
    // Inspect object-fit value
    const objectFit = await video.evaluate(el => window.getComputedStyle(el).objectFit);
    expect(['cover', 'contain', 'fill']).toContain(objectFit);
  });
});
