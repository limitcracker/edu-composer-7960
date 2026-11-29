import { api } from "./api";

const ROOM_STORAGE_KEY = "ec_active_room";

export interface StoredRoom {
  id: string;
  pin: string;
  /** Absent on a room saved before teacher tokens existed. */
  teacherToken?: string;
}

export function saveRoomToStorage(id: string, pin: string, teacherToken: string) {
  try { localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify({ id, pin, teacherToken })); } catch { /* storage disabled */ }
}

export function clearRoomFromStorage() {
  try { localStorage.removeItem(ROOM_STORAGE_KEY); } catch { /* storage disabled */ }
}

export function loadRoomFromStorage(): StoredRoom | null {
  try { return JSON.parse(localStorage.getItem(ROOM_STORAGE_KEY) ?? "null"); } catch { return null; }
}

/**
 * A room saved before teacher tokens existed has no owner, so no browser can
 * ever control it again. Close it so it does not stay live with nobody in
 * charge, drop the saved record, and return the message to show the teacher.
 */
export async function discardLegacyRoom(room: StoredRoom): Promise<string> {
  clearRoomFromStorage();
  try {
    await api.retireRoom(room.id);
    return "The room saved in this browser was published before this update. It is now closed, so publish again to get a room you can manage.";
  } catch {
    return "The room saved in this browser was published before this update and could not be closed. Publish again to get a room you can manage.";
  }
}
