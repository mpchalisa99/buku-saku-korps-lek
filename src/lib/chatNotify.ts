import type { ChatMessage, ChatRoom, PersonnelRecord } from './types';

const LAST_READ_KEY_PREFIX = 'lek_chat_last_read_v1_';
const MUTE_KEY = 'lek_chat_muted_v1';

/**
 * Extracts the counterparty NRP if roomId is a DM involving currentUserNrp.
 * Expected format: dm-NRP1-NRP2
 */
export function parseDmRoomId(roomId: string, currentUserNrp: string): string | null {
  const cleanSelf = currentUserNrp.trim();
  if (!cleanSelf) return null;
  const match = /^dm-(\d{4,10})-(\d{4,10})$/.exec(roomId.trim());
  if (!match) return null;
  const [, a, b] = match;
  if (a === cleanSelf) return b;
  if (b === cleanSelf) return a;
  return null;
}

/**
 * Checks whether a roomId is either a group channel or a DM belonging to currentUserNrp.
 */
export function isRoomVisibleToUser(roomId: string, currentUserNrp: string): boolean {
  if (!roomId.startsWith('dm-')) return true;
  return parseDmRoomId(roomId, currentUserNrp) !== null;
}

/**
 * Builds/merges DM rooms discovered from messages, resolving names from personnel directory
 * or sender_name, and sorts them with the most recent message first.
 */
export function mergeAndSortDmRooms(
  existingRooms: ChatRoom[],
  messages: ChatMessage[],
  personnel: PersonnelRecord[],
  currentUserNrp: string
): ChatRoom[] {
  const personnelMap = new Map<string, string>();
  for (const p of personnel) {
    if (p.nrp && p.nama) personnelMap.set(p.nrp.trim(), p.nama.trim());
  }

  const roomMap = new Map<string, ChatRoom>();
  const latestTsMap = new Map<string, string>();

  // Keep only existing DM rooms belonging to current user
  for (const r of existingRooms) {
    if (!r.isDm) continue;
    const otherNrp = parseDmRoomId(r.id, currentUserNrp);
    if (!otherNrp) continue;
    const dirName = personnelMap.get(otherNrp);
    roomMap.set(r.id, {
      ...r,
      code: `DM-${otherNrp}`,
      dmTargetNrp: otherNrp,
      dmTargetName: dirName || r.dmTargetName || r.name,
      name: dirName || r.name || `Prajurit ${otherNrp}`,
      description: `Pesan langsung terenkripsi dengan NRP ${otherNrp}`,
    });
  }

  // Auto-discover DM rooms from messages involving current user
  for (const msg of messages) {
    const otherNrp = parseDmRoomId(msg.roomId, currentUserNrp);
    if (!otherNrp) continue;

    const prevTs = latestTsMap.get(msg.roomId);
    if (!prevTs || msg.timestamp > prevTs) {
      latestTsMap.set(msg.roomId, msg.timestamp);
    }

    const dirName = personnelMap.get(otherNrp);
    const senderLabel =
      msg.senderNrp.trim() === otherNrp && msg.senderName.trim()
        ? msg.senderName.trim()
        : undefined;
    const existing = roomMap.get(msg.roomId);
    const bestName =
      dirName ||
      senderLabel ||
      (existing?.name && !existing.name.startsWith('Prajurit ') ? existing.name : undefined) ||
      `Prajurit ${otherNrp}`;

    roomMap.set(msg.roomId, {
      id: msg.roomId,
      code: `DM-${otherNrp}`,
      name: bestName,
      description: `Pesan langsung terenkripsi dengan NRP ${otherNrp}`,
      isDm: true,
      dmTargetNrp: otherNrp,
      dmTargetName: bestName,
    });
  }

  return Array.from(roomMap.values()).sort((a, b) => {
    const tsA = latestTsMap.get(a.id) ?? '';
    const tsB = latestTsMap.get(b.id) ?? '';
    if (tsA !== tsB) return tsB.localeCompare(tsA);
    return a.name.localeCompare(b.name, 'id-ID');
  });
}

export function loadChatLastReadMap(nrp: string): Record<string, string> {
  if (!nrp) return {};
  try {
    const raw = window.localStorage.getItem(`${LAST_READ_KEY_PREFIX}${nrp.trim()}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveChatLastReadMap(nrp: string, map: Record<string, string>): void {
  if (!nrp) return;
  try {
    window.localStorage.setItem(`${LAST_READ_KEY_PREFIX}${nrp.trim()}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadChatSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveChatSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Gentle two-tone chime synthesized with Web Audio API (no external audio file required).
 */
export function playSoftMessageBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(784, now); // G5
    osc1.frequency.setValueAtTime(1046.5, now + 0.09); // C6
    osc1.connect(gain);

    osc1.start(now);
    osc1.stop(now + 0.3);

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // Browser autoplay policy may block audio before first user gesture — ignore silently
  }
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function showBrowserMessageNotification(
  title: string,
  body: string,
  onClick?: () => void
): void {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission !== 'granted') return;
  try {
    const note = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'lek-incoming-message',
    });
    if (onClick) {
      note.onclick = () => {
        window.focus();
        onClick();
        note.close();
      };
    }
  } catch {
    // Ignore environments where Notification constructor is restricted
  }
}
