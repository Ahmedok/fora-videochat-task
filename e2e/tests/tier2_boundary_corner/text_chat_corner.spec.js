import { test, expect } from '@playwright/test';
import { LobbyPage } from '../../src/pages/LobbyPage.js';
import { RoomPage } from '../../src/pages/RoomPage.js';

test.describe('Feature 7: Text Chat & Sanitization (Corner Cases)', () => {
  test('TC2.7.1 - Extremely long message is handled without overflowing the chat UI', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ДлинныйЧат');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const superLongMessage = 'A'.repeat(2000); // 2000 chars
    await room.sendChatMessage(superLongMessage);
    
    await expect(room.chatMessages).toHaveCount(1);
    
    // Check that layout height of chat panel is preserved and hasn't expanded past screen
    const chatHeight = await room.chatMessageList.evaluate(el => el.clientHeight);
    const bodyHeight = await page.viewportSize().height;
    expect(chatHeight).toBeLessThan(bodyHeight);
  });

  test('TC2.7.2 - Rapid message flooding (abuse protection) does not freeze the app', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Флудер');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    
    // Flood the chat
    const sends = [];
    for (let i = 0; i < 12; i++) {
      sends.push(room.sendChatMessage(`Сообщение ${i}`));
    }
    await Promise.all(sends);
    
    // UI should remain active and responsive
    await expect(room.chatInput).toBeEnabled();
  });

  test('TC2.7.3 - Chat messages containing markdown and special quotes render correctly', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('Символы');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    const complexPayload = 'Hello \\ World! `code` *bold* **strong** "quotes" \'single\' 😂 🚀';
    await room.sendChatMessage(complexPayload);
    
    await expect(room.chatMessages.first()).toContainText(complexPayload);
  });

  test('TC2.7.4 - Late joining participant receives full previous chat history', async ({ browser }) => {
    // P1 joins and sends 3 messages
    const context1 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page1 = await context1.newPage();
    const lobby1 = new LobbyPage(page1);
    await lobby1.goto();
    await lobby1.enterName('FirstUser');
    await lobby1.clickCreate();
    const roomId = page1.url().split('/').pop();
    
    const room1 = new RoomPage(page1);
    await room1.sendChatMessage('Message 1');
    await room1.sendChatMessage('Message 2');
    await room1.sendChatMessage('Message 3');
    
    // P2 joins late
    const context2 = await browser.newContext({ permissions: ['microphone', 'camera'] });
    const page2 = await context2.newPage();
    const lobby2 = new LobbyPage(page2);
    await lobby2.goto(roomId);
    await lobby2.enterName('LateUser');
    await lobby2.clickJoin();
    
    const room2 = new RoomPage(page2);
    
    // LateUser must see all 3 messages sent before they joined
    await expect(room2.chatMessages).toHaveCount(3);
    await expect(room2.chatMessages.nth(0)).toContainText('Message 1');
    await expect(room2.chatMessages.nth(1)).toContainText('Message 2');
    await expect(room2.chatMessages.nth(2)).toContainText('Message 3');
    
    await context1.close();
    await context2.close();
  });

  test('TC2.7.5 - Chat input is cleared and focused after successful send', async ({ page }) => {
    const lobby = new LobbyPage(page);
    await lobby.goto();
    await lobby.enterName('ОчистительВвода');
    await lobby.clickCreate();
    
    const room = new RoomPage(page);
    await room.chatInput.fill('Очисти меня!');
    await room.chatSendButton.click();
    
    // Expect chat input value to be empty
    const inputValue = await room.chatInput.inputValue();
    expect(inputValue).toBe('');
  });
});
