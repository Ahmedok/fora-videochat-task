export class LobbyPage {
  constructor(page) {
    this.page = page;
    this.nameInput = page.locator('input[name="displayName"], input[placeholder*="имя"], input#name');
    this.createRoomButton = page.locator('button:has-text("Создать"), button:has-text("Создать комнату")');
    this.joinRoomButton = page.locator('button:has-text("Войти"), button:has-text("Войти в комнату")');
    this.submitButton = page.locator('button[type="submit"], button:has-text("Создать"), button:has-text("Войти")');
    this.errorMessage = page.locator('.error-message, [role="alert"], .error-tip, .validation-error');
  }

  async goto(roomId = '') {
    if (roomId) {
      await this.page.goto(`/${roomId}`);
    } else {
      await this.page.goto('/');
    }
  }

  async enterName(name) {
    await this.nameInput.fill(name);
  }

  async clickCreate() {
    await this.createRoomButton.click();
  }

  async clickJoin() {
    await this.joinRoomButton.click();
  }

  async submit() {
    await this.submitButton.click();
  }
}
