import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 10: Device Permission Refusal & Errors', () => {
  test('TC10.1 - Joining room when media permission is denied still allows joining', async ({ page }) => {
    // Inject mock to reject device access
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('БезДевайсов');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    // User is successfully inside the room
    await expect(room.videoGrid).toBeVisible();
  });

  test('TC10.2 - User with denied permissions is shown an alert/message in the room', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('БезДевайсов');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/доступ/i); // Expect warning containing Russian word for access "доступ"
  });

  test('TC10.3 - User with denied permissions has camera and mic toggles initialized as off/muted', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('БезДевайсов');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.micToggle).toHaveClass(/muted|off|inactive/);
    await expect(room.camToggle).toHaveClass(/muted|off|inactive/);
  });

  test('TC10.4 - Remote participants see fallback avatar and mic-muted state for the denied user', async ({ browser }) => {
    // Participant 1 joins normally
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('UserOK');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();

    // Participant 2 joins with permission denied
    const context2 = await browser.newContext({ permissions: [] });
    const page2 = await context2.newPage();
    await page2.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('UserBlocked');
    await lobby2.clickJoin();

    const room1 = new RoomPage(page1);
    // UserOK should see UserBlocked's mute indicators
    await expect(room1.camMutedIcon('UserBlocked')).toBeVisible();
    await expect(room1.micMutedIcon('UserBlocked')).toBeVisible();

    await context1.close();
    await context2.close();
  });

  test('TC10.5 - Hardware error (NotFoundError) shows specific device-not-found advice', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Requested device not found', 'NotFoundError'));
    });

    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('NoHardware');
    await lobby.clickCreate();

    const room = new RoomPage(page);
    await expect(room.errorMessage).toBeVisible();
    await expect(room.errorMessage).toContainText(/устройств/i); // Expect error containing "устройств"
  });
});
