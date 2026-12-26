import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MoreVertical,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ChatMessage,
  ChatRoom,
  SessionUser,
} from '../lib/types';
import { createId, decryptTextAES, encryptTextAES } from '../lib/crypto';
import { CHAT_ROOMS, DEFAULT_ROOM_PASSPHRASE } from '../lib/storage';
import { copyToClipboard, formatShortTime } from '../lib/format';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
} from '../lib/chatNotify';

interface ChatAESTabProps {
  user: SessionUser;
  messages: ChatMessage[];
  dmRooms: ChatRoom[];
  roomKeys: Record<string, string>;
  settings: AppSettings;
  syncStatusLabel: string;
  draftText: string;
  requestedRoomId: string | null;
  unreadByRoom: Record<string, number>;
  soundMuted: boolean;
  onToggleSoundMute: () => void;
  onActiveRoomChange: (roomId: string) => void;
  onClearRequestedRoom: () => void;
  onOpenDirectory: () => void;
  onClearDraft: () => void;
  onChangeRoomKey: (roomId: string, key: string) => void;
  onSendMessage: (msg: ChatMessage) => Promise<boolean>;
  onClearRoom: (roomId: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  }) => void;
}

export const ChatAESTab: React.FC<ChatAESTabProps> = ({
  user,
  messages,
  dmRooms,
  roomKeys,
  syncStatusLabel,
  draftText,
  requestedRoomId,
  unreadByRoom,
  soundMuted,
  onToggleSoundMute,
  onActiveRoomChange,
  onClearRequestedRoom,
  onOpenDirectory,
  onClearDraft,
  onChangeRoomKey,
  onSendMessage,
  onClearRoom,
  onToast,
  onRequestConfirm,
}) => {
  const [activeRoomId, setActiveRoomId] = useState(CHAT_ROOMS[0].id);
  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});
  const [showCipherInspect, setShowCipherInspect] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [showKeyPlain, setShowKeyPlain] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const allRooms = useMemo(() => [...CHAT_ROOMS, ...dmRooms], [dmRooms]);

  const activeRoom = useMemo(
    () => allRooms.find((r) => r.id === activeRoomId) ?? allRooms[0],
    [allRooms, activeRoomId]
  );

  const activeKey = roomKeys[activeRoomId] || DEFAULT_ROOM_PASSPHRASE;
  const hasCustomKey = Boolean(roomKeys[activeRoomId]);

  const roomMessages = useMemo(
    () =>
      messages
        .filter((m) => m.roomId === activeRoomId)
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    [messages, activeRoomId]
  );

  useEffect(() => {
    if (requestedRoomId) {
      setActiveRoomId(requestedRoomId);
      setShowCipherInspect(false);
      setMenuOpen(false);
      onClearRequestedRoom();
    }
  }, [requestedRoomId, onClearRequestedRoom]);

  // Notify parent of the currently opened room so it can track active room & mark as read
  useEffect(() => {
    onActiveRoomChange(activeRoomId);
  }, [activeRoomId, onActiveRoomChange]);

  const handleRequestBrowserNotifications = async () => {
    if (!isBrowserNotificationSupported()) {
      onToast('info', 'Browser ini tidak mendukung notifikasi sistem.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        onToast('success', 'Notifikasi browser diaktifkan untuk pesan masuk.');
      } else if (result === 'denied') {
        onToast(
          'info',
          'Izin notifikasi ditolak di pengaturan browser. Anda tetap mendapat notifikasi di dalam aplikasi.'
        );
      }
    } catch {
      onToast('error', 'Gagal meminta izin notifikasi browser.');
    }
  };

  useEffect(() => {
    if (draftText) {
      setComposer(draftText);
      onClearDraft();
    }
  }, [draftText, onClearDraft]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', onDocClick);
    }
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  // Decrypt all messages for active room when room, messages, or key changes
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const next: Record<string, { ok: boolean; text: string }> = {};
      for (const msg of roomMessages) {
        try {
          const text = await decryptTextAES(msg.payload, activeKey);
          next[msg.id] = { ok: true, text };
        } catch {
          next[msg.id] = {
            ok: false,
            text: 'Kunci ruang berbeda — pesan belum dapat dibuka.',
          };
        }
      }
      if (!cancelled) {
        setDecryptedMap(next);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [roomMessages, activeKey]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [roomMessages.length, activeRoomId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = composer.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const payload = await encryptTextAES(text, activeKey);
      const msg: ChatMessage = {
        id: createId('msg'),
        roomId: activeRoomId,
        senderNrp: user.nrp,
        senderName: user.nama,
        timestamp: new Date().toISOString(),
        payload,
      };
      const ok = await onSendMessage(msg);
      if (ok) setComposer('');
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengirim pesan terenkripsi.'
      );
    } finally {
      setSending(false);
    }
  };

  const openRoomKeyEditor = () => {
    setMenuOpen(false);
    // Tidak menampilkan kunci bawaan di input untuk keamanan.
    setKeyDraft('');
    setShowKeyPlain(false);
    setShowKeyModal(true);
  };

  const handleSaveRoomKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (keyDraft.trim().length < 6) {
      onToast('error', 'Frasa sandi ruang minimal 6 karakter.');
      return;
    }
    onChangeRoomKey(activeRoomId, keyDraft.trim());
    setKeyDraft('');
    setShowKeyModal(false);
    onToast('success', `Kata sandi ruang ${activeRoom.name} diperbarui.`);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Pesan
          </h2>
          <p className="mt-1 text-sm inline-flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-secondary)' }}>
            <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--accent-gold)' }}>
              <Lock className="w-3.5 h-3.5" />
              Terenkripsi
            </span>
            <span aria-hidden="true">·</span>
            <span>{syncStatusLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onToggleSoundMute}
            title={soundMuted ? 'Aktifkan suara notifikasi' : 'Bisukan suara notifikasi'}
            aria-label={soundMuted ? 'Aktifkan suara notifikasi' : 'Bisukan suara notifikasi'}
            className="min-h-[42px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
            style={{
              borderColor: soundMuted ? 'var(--border-subtle)' : 'var(--border-accent)',
              color: soundMuted ? 'var(--text-muted)' : 'var(--accent-gold)',
              backgroundColor: soundMuted ? 'var(--bg-surface)' : 'var(--accent-gold-soft)',
            }}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{soundMuted ? 'Suara Mati' : 'Suara Aktif'}</span>
          </button>

          {notifPermission !== 'unsupported' && notifPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => void handleRequestBrowserNotifications()}
              className="min-h-[42px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <Bell className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              <span>Aktifkan Notifikasi</span>
            </button>
          )}

          {notifPermission === 'granted' && (
            <span
              className="min-h-[42px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--success)',
                backgroundColor: 'var(--success-soft)',
              }}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Notif Aktif</span>
            </span>
          )}

          <button
            type="button"
            onClick={onOpenDirectory}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition"
            style={{
              borderColor: 'var(--border-accent)',
              color: 'var(--accent-gold)',
              backgroundColor: 'var(--accent-gold-soft)',
            }}
          >
            <Users className="w-4 h-4" />
            <span>Daftar NRP</span>
          </button>
        </div>
      </div>

      {/* Main Split Chat Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Rooms Sidebar */}
        <aside className="lg:col-span-4 flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
          {allRooms.map((room) => {
            const active = room.id === activeRoomId;
            const count = messages.filter((m) => m.roomId === room.id).length;
            const unread = active ? 0 : unreadByRoom[room.id] ?? 0;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  setActiveRoomId(room.id);
                  setMenuOpen(false);
                }}
                className="surface-card min-w-[200px] lg:min-w-0 rounded-2xl p-3.5 sm:p-4 text-left transition-colors shrink-0 relative"
                style={{
                  borderColor: active
                    ? 'var(--accent-gold)'
                    : unread > 0
                      ? 'var(--border-accent)'
                      : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="inline-flex items-center gap-1 font-medium"
                    style={{ color: active ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                  >
                    <Lock className="w-3 h-3" />
                    {room.isDm ? `DM · ${room.dmTargetNrp}` : room.code}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {unread > 0 && (
                      <span
                        className="min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-mono-tabular font-bold inline-flex items-center justify-center border"
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#fff9db',
                          borderColor: '#d4af37',
                        }}
                      >
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                    <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      {count > 0 ? `${count} pesan` : 'Kosong'}
                    </span>
                  </div>
                </div>
                <p
                  className="mt-1 text-sm font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {room.name}
                </p>
                <p
                  className="mt-0.5 text-xs line-clamp-1 hidden lg:block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {room.description}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Active Room Panel */}
        <section className="lg:col-span-8 surface-card rounded-2xl flex flex-col min-h-[460px] lg:h-[64vh] overflow-hidden">
          {/* Room Header */}
          <div
            className="px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-3 relative"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                <h3
                  className="font-display text-xl sm:text-2xl font-bold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {activeRoom.name}
                </h3>
              </div>
              <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                Terenkripsi{hasCustomKey ? ' · Kata sandi khusus aktif' : ''}
              </p>
            </div>

            {/* Three-dots Advanced Options Menu */}
            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Opsi lanjutan ruang pesan"
                aria-expanded={menuOpen}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-opacity hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  className="surface-elevated absolute right-0 top-12 z-20 w-56 rounded-xl p-1.5 shadow-xl border space-y-0.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={openRoomKeyEditor}
                    className="w-full min-h-[40px] px-3 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                    <span>Atur Kata Sandi Ruang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCipherInspect((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <Code2 className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                    <span>
                      {showCipherInspect ? 'Sembunyikan Detail Sandi' : 'Lihat Detail Terenkripsi'}
                    </span>
                  </button>
                  {roomMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestConfirm({
                          title: 'Bersihkan Pesan Ruang?',
                          message: `Semua pesan di ${activeRoom.name} akan dihapus dari perangkat ini.`,
                          confirmLabel: 'Bersihkan',
                          destructive: true,
                          onConfirm: () => onClearRoom(activeRoomId),
                        });
                      }}
                      className="w-full min-h-[40px] px-3 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Bersihkan Pesan</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Messages Stream */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 subtle-grid-bg"
          >
            {roomMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <ShieldCheck
                  className="w-10 h-10 mb-3"
                  style={{ color: 'var(--accent-gold)' }}
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Belum ada pesan di ruang ini
                </p>
                <p
                  className="mt-1 text-xs max-w-xs leading-relaxed"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Ketik pesan di bawah untuk memulai percakapan yang otomatis terkunci aman di perangkat Anda.
                </p>
              </div>
            ) : (
              roomMessages.map((msg) => {
                const isMine = msg.senderNrp === user.nrp;
                const dec = decryptedMap[msg.id];

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className="max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3 border"
                      style={{
                        backgroundColor: isMine ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                        borderColor: isMine ? 'var(--border-accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span
                          className="font-semibold"
                          style={{ color: isMine ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                        >
                          {msg.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortTime(msg.timestamp)}</span>
                      </div>

                      <p
                        className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words"
                        style={{
                          color: dec && !dec.ok ? 'var(--danger)' : 'var(--text-primary)',
                        }}
                      >
                        {dec ? dec.text : 'Membuka pesan...'}
                      </p>

                      {dec?.ok && (
                        <div className="mt-2 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyToClipboard(dec.text);
                              if (ok) {
                                setCopiedId(msg.id);
                                window.setTimeout(() => setCopiedId(null), 1500);
                              }
                            }}
                            className="text-[11px] inline-flex items-center gap-1 hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Disalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {showCipherInspect && (
                        <div
                          className="mt-2.5 rounded-xl p-2.5 text-[10px] font-mono-tabular break-all space-y-1 border"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <p>
                            <strong style={{ color: 'var(--accent-gold)' }}>Algoritma:</strong>{' '}
                            {msg.payload.alg}
                          </p>
                          <p>
                            <strong style={{ color: 'var(--accent-gold)' }}>Isi Tersandi:</strong>{' '}
                            {msg.payload.ciphertext}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSend}
            className="p-3 sm:p-4 border-t flex items-end gap-2.5"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <textarea
              rows={1}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend(e);
                }
              }}
              placeholder="Tulis pesan..."
              className="input-field flex-1 min-h-[46px] max-h-32 px-4 py-3 rounded-xl text-sm resize-none"
            />
            <button
              type="submit"
              disabled={!composer.trim() || sending}
              aria-label="Kirim pesan"
              className="btn-gold min-h-[46px] min-w-[48px] px-4 rounded-xl inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline text-sm">Kirim</span>
            </button>
          </form>
        </section>
      </div>

      {/* Room Key Modal */}
      {showKeyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveRoomKey}
            className="surface-elevated w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Kata Sandi Ruang
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {activeRoom.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Masukkan kata sandi rahasia yang disepakati bersama agar pesan di ruang ini hanya bisa dibaca oleh pemilik kata sandi yang sama.
            </p>

            <div className="relative">
              <input
                type={showKeyPlain ? 'text' : 'password'}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="Masukkan kata sandi ruang (min. 6 karakter)"
                className="input-field w-full min-h-[48px] pl-4 pr-12 rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowKeyPlain((v) => !v)}
                aria-label={showKeyPlain ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                style={{ color: 'var(--text-muted)' }}
              >
                {showKeyPlain ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="min-h-[42px] px-4 rounded-xl border text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Batal
              </button>
              <button type="submit" className="btn-gold min-h-[42px] px-5 rounded-xl text-xs">
                Simpan Sandi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
