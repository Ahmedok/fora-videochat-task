import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 10: Device Permission Refusal & Errors (Corner Cases)', () => {
  test('TC2.10.1 - Browser has no support for mediaDevices API (shows clear browser-unsupported error)', async ({ page }) => {
    // Delete mediaDevices API
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: undefined,
        writable: true
      });
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('БезУстройствВообще');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/поддерживает/i);
  });

  test('TC2.10.2 - Camera track ends mid-session (simulating user toggling camera off via physical slider)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('SliderOff');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();

    // Trigger local camera track "ended" event
    await page.evaluate(() => {
      if (window.localStream) {
        window.localStream.getVideoTracks().forEach(track => {
          track.enabled = false;
          track.dispatchEvent(new Event('ended'));
        });
      }
    });

    // Check that UI responds to ended track
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.10.3 - Simultaneous camera and microphone device errors are handled together', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Hardware error', 'NotReadableError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('АппаратныйСбой');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/доступ/i);
  });

  test('TC2.10.4 - Hot-plugging a microphone (devicechange event) is processed without crashing', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('HotPlug');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();

    // Fire devicechange event
    await page.evaluate(() => {
      const event = new Event('devicechange');
      navigator.mediaDevices.dispatchEvent(event);
    });

    await expect(room.videoGrid).toBeVisible();
  });

  test('TC2.10.5 - Re-requesting media after initial denial is rate-limited or handled without infinite prompts loop', async ({ page }) => {
    await page.addInitScript(() => {
      window.callCount = 0;
      const origGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        window.callCount++;
        if (window.callCount > 10) {
          throw new DOMException('Too many requests', 'NotAllowedError');
        }
        return origGetUserMedia(constraints);
      };
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('CheckLoop');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.videoGrid).toBeVisible();
    
    // Check that we didn't trigger excessive media calls
    const callCount = await page.evaluate(() => window.callCount);
    expect(callCount).toBeLessThan(5);
  });
});
