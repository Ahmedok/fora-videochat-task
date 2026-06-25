import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 7: Text Chat & Sanitization', () => {
  test('TC7.1 - Chat input and send button are visible inside the room', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ЮзерЧата');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await expect(room.chatInput).toBeVisible();
    await expect(room.chatSendButton).toBeVisible();
  });

  test('TC7.2 - Sending valid chat message shows message with username', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Спикер');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const messageText = 'Всем привет в этом чате!';
    await room.sendChatMessage(messageText);
    
    await expect(room.chatMessages).toHaveCount(1);
    await expect(room.chatMessages.first()).toContainText('Спикер');
    await expect(room.chatMessages.first()).toContainText(messageText);
  });

  test('TC7.3 - Submitting empty message does not add a message to the chat list', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Молчаливый Боб');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    // Send space and empty
    await room.sendChatMessage('   ');
    await room.sendChatMessage('');
    
    await expect(room.chatMessages).toHaveCount(0);
  });

  test('TC7.4 - New messages trigger autoscroll to bottom', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Спамер');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    
    // Send multiple messages to trigger scroll container overflow
    for (let i = 1; i <= 15; i++) {
      await room.sendChatMessage(`Сообщение номер ${i}`);
    }
    
    const list = room.chatMessageList;
    // Check scrollHeight and scrollTop
    const isScrolledToBottom = await list.evaluate((el) => {
      // Allow slight floating point tolerance
      return Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop) < 10;
    });
    expect(isScrolledToBottom).toBe(true);
  });

  test('TC7.5 - HTML/JS tags are sanitized/escaped (XSS defense)', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Атакер');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const xssPayload = '<script>window.xss=true;</script><b>Жирный</b>';
    await room.sendChatMessage(xssPayload);
    
    // Verify it is rendered as text and not evaluated as HTML
    const messageElement = room.chatMessages.first();
    await expect(messageElement).toContainText(xssPayload);
    
    // Double check that no window.xss variable got created
    const hasXssRun = await page.evaluate(() => typeof window.xss !== 'undefined');
    expect(hasXssRun).toBe(false);
  });
});
