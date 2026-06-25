export class RoomPage {
  constructor(page) {
    this.page = page;
    this.videoGrid = page.locator('.video-grid');
    this.videoTiles = page.locator('.video-tile'); // represents participants
    this.selfView = page.locator('.self-view, .video-tile.self-view');
    this.micToggle = page.locator('button.mic-toggle');
    this.camToggle = page.locator('button.cam-toggle');
    this.leaveButton = page.locator('button.leave-room, button.leave-btn, button:has-text("Выйти")');
    this.copyLinkButton = page.locator('button.copy-link, button.copy-link-btn, button:has-text("Копировать"), button:has-text("Ссылка")');
    this.chatInput = page.locator('.chat-input, textarea.chat-input, input.chat-input');
    this.chatSendButton = page.locator('.chat-send, button.chat-send, button:has-text("Отправить")');
    this.chatMessages = page.locator('.chat-message, .message-item');
    this.chatMessageList = page.locator('.chat-messages, .messages-list');
    this.participantList = page.locator('.participant-list, .participants-list');
    this.participantItems = page.locator('.participant-item, .participant-list-item');
    this.errorMessage = page.locator('.error-message, [role="alert"], .error-screen');
    this.retryButton = page.locator('button:has-text("Повторить"), button.retry-btn');
  }

  videoTileByName(name) {
    return this.page.locator(`.video-tile:has-text("${name}")`);
  }

  micMutedIcon(name) {
    return this.page.locator(`.video-tile:has-text("${name}") .mic-muted-icon, .video-tile:has-text("${name}") svg.mic-off`);
  }

  camMutedIcon(name) {
    return this.page.locator(`.video-tile:has-text("${name}") .cam-muted-icon, .video-tile:has-text("${name}") svg.cam-off, .video-tile:has-text("${name}") .avatar-fallback`);
  }

  async toggleMic() {
    await this.micToggle.click();
  }

  async toggleCam() {
    await this.camToggle.click();
  }

  async leave() {
    await this.leaveButton.click();
  }

  async copyLink() {
    await this.copyLinkButton.click();
  }

  async sendChatMessage(text) {
    await this.chatInput.fill(text);
    await this.chatSendButton.click();
  }
}
