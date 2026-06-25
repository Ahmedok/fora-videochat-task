import { LobbyPage } from '../pages/LobbyPage.js';
import { RoomPage } from '../pages/RoomPage.js';

/**
 * Helper to navigate, enter name and join/create a room
 */
export async function joinRoom(page, name, roomId = '') {
  const lobby = new LobbyPage(page);
  await lobby.goto(roomId);
  await lobby.enterName(name);
  await lobby.submit();
  const room = new RoomPage(page);
  return room;
}
