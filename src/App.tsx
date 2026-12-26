import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  Calendar,
  Eye,
  EyeOff,
  Home,
  Lock,
  MessageSquareLock,
  Newspaper,
  NotebookPen,
  Palette,
  Plus,
  Shield,
  WifiOff,
} from 'lucide-react';
import type {
  AgendaEntry,
  AppDataSnapshot,
  AppSettings,
  ChatMessage,
  ChatRoom,
  KanbanTask,
  NavTab,
  NewsCategory,
  NewsItem,
  PersonnelRecord,
  PocketRefItem,
  RssNewsItem,
  SavedSketch,
  SecurityLogItem,
  SessionUser,
  SocialChannel,
  ThemeMode,
} from './lib/types';
import {
  appendSecurityLog,
  DEFAULT_ROOM_PASSPHRASE,
  getInitialSettings,
  INITIAL_BOOT_PIN,
  loadAgenda,
  loadDmRooms,
  loadKanban,
  loadNewsReadIds,
  loadRefs,
  loadRssCache,
  loadSecurityLogs,
  loadSketches,
  CHAT_ROOMS,
  loadSocialChannels,
  safeSessionGet,
  safeSessionSet,
  safeStorageGet,
  safeStorageSet,
  saveNewsReadIds,
  saveSession,
  STORAGE_KEYS,
} from './lib/storage';
import { createId, generateRandomHex, hashPin } from './lib/crypto';
import { buildDmRoomId } from './lib/personnel';
import { applyThemeToDocument, getThemeDef } from './lib/themes';
import { sanitizeHttpUrl, sanitizePlainText } from './lib/sanitize';
import { toLocalDateString } from './lib/format';
import {
  isRoomVisibleToUser,
  loadChatLastReadMap,
  loadChatSoundMuted,
  mergeAndSortDmRooms,
  parseDmRoomId,
  playSoftMessageBeep,
  saveChatLastReadMap,
  saveChatSoundMuted,
  showBrowserMessageNotification,
} from './lib/chatNotify';
import {
  deleteNewsFromSupabase,
  fetchAllPersonnel,
  fetchMessagesFromSupabase,
  fetchNewsFromSupabase,
  fetchUserProfile,
  insertEncryptedMessageToSupabase,
  insertNewsToSupabase,
  mapNewsRow,
  signInWithNrp,
  signOutAccount,
  signUpWithNrp,
  subscribeToMessagesRealtime,
  subscribeToNewsRealtime,
  supabase,
  updateNewsPinInSupabase,
} from './lib/supabase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LoginScreen } from './components/LoginScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { BerandaTab } from './components/BerandaTab';
import { KalenderTab } from './components/KalenderTab';
import { BukuDinasTab } from './components/BukuDinasTab';
import { BeritaTab } from './components/BeritaTab';
import { ChatAESTab } from './components/ChatAESTab';
import { KeamananTab } from './components/KeamananTab';
import { PersonnelDirectoryPage } from './components/PersonnelDirectoryPage';
import { ThemePickerModal } from './components/ThemePicker';
import { ConfirmModal, type ConfirmState } from './components/ConfirmModal';
import { ToastContainer, type ToastMessage, type ToastType } from './components/ToastContainer';

const BOTTOM_NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'kalender', label: 'Kalender', icon: Calendar },
  { id: 'catatan', label: 'Catatan', icon: NotebookPen },
  { id: 'berita', label: 'Berita', icon: Newspaper },
  { id: 'chat', label: 'Pesan', icon: MessageSquareLock },
];

export default function App() {
  const isOnline = useOnlineStatus();

  const [authChecking, setAuthChecking] = useState(true);
  const [session, setSession] = useState<SessionUser | null>(null);

  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([]);
  const [loadingPersonnel, setLoadingPersonnel] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const base = getInitialSettings();
    const stored = safeStorageGet<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
    return { ...base, ...stored, syncProvider: 'supabase' };
  });

  const [news, setNews] = useState<NewsItem[]>([]);
  const [loadingNews, setLoadingNews] = useState(false);
  const [newsReadIds, setNewsReadIds] = useState<Set<string>>(() => loadNewsReadIds());
  const newsReadIdsRef = useRef<Set<string>>(newsReadIds);

  const [agenda, setAgenda] = useState<AgendaEntry[]>(() => loadAgenda());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [dmRooms, setDmRooms] = useState<ChatRoom[]>(() => loadDmRooms());
  const [kanban, setKanban] = useState<KanbanTask[]>(() => loadKanban());
  const [sketches, setSketches] = useState<SavedSketch[]>(() => loadSketches());
  const [refs, setRefs] = useState<PocketRefItem[]>(() => loadRefs());
  const [socialChannels, setSocialChannels] = useState<SocialChannel[]>(() =>
    loadSocialChannels()
  );
  const [logs, setLogs] = useState<SecurityLogItem[]>(() => loadSecurityLogs());
  const [roomKeys, setRoomKeys] = useState<Record<string, string>>(() =>
    safeSessionGet<Record<string, string>>(STORAGE_KEYS.ROOM_KEYS_SESSION, {})
  );

  const [newsRealtimeOk, setNewsRealtimeOk] = useState(false);
  const [msgRealtimeOk, setMsgRealtimeOk] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('beranda');
  const [pendingAgendaId, setPendingAgendaId] = useState<string | null>(null);
  const [openEditorSignal, setOpenEditorSignal] = useState(0);
  const [requestedChatRoomId, setRequestedChatRoomId] = useState<string | null>(null);
  const [pinLocked, setPinLocked] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [chatLastReadMap, setChatLastReadMap] = useState<Record<string, string>>({});
  const [chatSoundMuted, setChatSoundMuted] = useState<boolean>(() => loadChatSoundMuted());

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const activeTabRef = useRef<NavTab>('beranda');
  const activeChatRoomIdRef = useRef<string>(CHAT_ROOMS[0].id);
  const sessionRef = useRef<SessionUser | null>(null);
  const personnelRef = useRef<PersonnelRecord[]>([]);
  const chatSoundMutedRef = useRef<boolean>(chatSoundMuted);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const next = new Set<string>();
    for (const m of messages) next.add(m.id);
    seenMessageIdsRef.current = next;
  }, [messages]);

  useEffect(() => {
    newsReadIdsRef.current = newsReadIds;
  }, [newsReadIds]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    personnelRef.current = personnel;
  }, [personnel]);

  useEffect(() => {
    chatSoundMutedRef.current = chatSoundMuted;
  }, [chatSoundMuted]);

  // Load per-NRP unread timestamps when user logs in
  useEffect(() => {
    if (session?.nrp) {
      setChatLastReadMap(loadChatLastReadMap(session.nrp));
    } else {
      setChatLastReadMap({});
    }
  }, [session?.nrp]);

  // Auto-discover & sort DM contacts whenever messages, personnel, or active user updates
  useEffect(() => {
    if (!session?.nrp) return;
    setDmRooms((prev) => {
      const merged = mergeAndSortDmRooms(prev, messages, personnel, session.nrp);
      const changed =
        merged.length !== prev.length ||
        merged.some(
          (r, idx) =>
            r.id !== prev[idx]?.id ||
            r.name !== prev[idx]?.name ||
            r.dmTargetName !== prev[idx]?.dmTargetName
        );
      if (!changed) return prev;
      safeStorageSet(STORAGE_KEYS.DM_ROOMS, merged);
      return merged;
    });
  }, [messages, personnel, session?.nrp]);

  const markRoomAsRead = useCallback((roomId: string, latestTs?: string) => {
    const nrp = sessionRef.current?.nrp;
    if (!nrp || !roomId) return;
    const nowIso = new Date().toISOString();
    const candidate = latestTs && latestTs > nowIso ? latestTs : nowIso;
    setChatLastReadMap((prev) => {
      if ((prev[roomId] ?? '') >= candidate) return prev;
      const next = { ...prev, [roomId]: candidate };
      saveChatLastReadMap(nrp, next);
      return next;
    });
  }, []);

  const handleActiveChatRoomChange = useCallback(
    (roomId: string) => {
      activeChatRoomIdRef.current = roomId;
      if (activeTabRef.current === 'chat') {
        markRoomAsRead(roomId);
      }
    },
    [markRoomAsRead]
  );

  // Mark currently active room as read whenever user switches to tab "Pesan"
  useEffect(() => {
    if (activeTab === 'chat' && activeChatRoomIdRef.current) {
      markRoomAsRead(activeChatRoomIdRef.current);
    }
  }, [activeTab, markRoomAsRead]);

  const handleToggleSoundMute = useCallback(() => {
    setChatSoundMuted((prev) => {
      const next = !prev;
      saveChatSoundMuted(next);
      return next;
    });
  }, []);

  const syncStatusLabel = useMemo(() => {
    if (!isOnline) return 'Offline — Tersimpan Lokal';
    if (newsRealtimeOk || msgRealtimeOk) return 'Terhubung Real-Time';
    return 'Menghubungkan ke Server...';
  }, [isOnline, newsRealtimeOk, msgRealtimeOk]);

  const latestRssItem = useMemo<RssNewsItem | null>(() => {
    const cache = loadRssCache();
    const list = cache.tniau?.items || cache.tni?.items || cache.global?.items || [];
    return list[0] ?? null;
  }, [activeTab]);

  const showToast = useCallback((type: ToastType, text: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const showIncomingMessageToast = useCallback(
    (title: string, text: string, onClick: () => void) => {
      const id = createId('toast-msg');
      setToasts((prev) => [...prev.slice(-2), { id, type: 'message', title, text, onClick }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const addLog = useCallback((entry: Omit<SecurityLogItem, 'id' | 'timestamp'>) => {
    setLogs((prev) => appendSecurityLog(prev, entry));
  }, []);

  const requestConfirm = useCallback((opts: Omit<ConfirmState, 'open'>) => {
    setConfirmState({ ...opts, open: true });
  }, []);

  // Apply selected color theme
  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  // Initialize salted local PIN hash once
  useEffect(() => {
    if (!settings.pinHash) {
      const salt = settings.pinSalt || generateRandomHex(16);
      void hashPin(INITIAL_BOOT_PIN, salt).then((pinHash) => {
        setSettings((prev) => {
          const next: AppSettings = {
            ...prev,
            pinSalt: salt,
            pinHash,
            pinLength: prev.pinLength || 4,
          };
          safeStorageSet(STORAGE_KEYS.SETTINGS, next);
          return next;
        });
      });
    }
  }, [settings.pinHash, settings.pinSalt]);

  const hydrateAuthenticatedSession = useCallback(
    async (userId: string, fallbackEmail?: string) => {
      const emailNrp = fallbackEmail?.split('@')[0]?.replace(/\D/g, '') || '';
      const fallbackUser: SessionUser = {
        userId,
        nrp: emailNrp || '-',
        nama: 'Prajurit Korps Elektronika',
        role: 'user',
        loggedInAt: new Date().toISOString(),
      };

      // Langsung izinkan pengguna yang sudah terautentikasi masuk agar tidak tertahan di login
      setSession((prev) =>
        prev && prev.userId === userId ? prev : fallbackUser
      );
      lastActivityRef.current = Date.now();

      if (hydratedUserIdRef.current === userId) return;
      hydratedUserIdRef.current = userId;

      try {
        const profile = await fetchUserProfile(userId);
        const resolvedUser: SessionUser = {
          userId,
          nrp: profile?.nrp || fallbackUser.nrp,
          nama: profile?.full_name || fallbackUser.nama,
          unit: profile?.unit ?? undefined,
          role: profile?.role === 'admin' ? 'admin' : 'user',
          loggedInAt: new Date().toISOString(),
        };
        setSession(resolvedUser);
        saveSession(resolvedUser);
      } catch (err) {
        saveSession(fallbackUser);
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat profil prajurit.';
        showToast('error', message);
      }

      // Ambil data setelah login sah tanpa memblokir perpindahan layar
      setLoadingPersonnel(true);
      setLoadingNews(true);

      void fetchAllPersonnel()
        .then((rows) => {
          setPersonnel(rows);
        })
        .catch((err) => {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal memuat direktori personel.'
          );
        })
        .finally(() => {
          setLoadingPersonnel(false);
        });

      void fetchNewsFromSupabase(newsReadIdsRef.current)
        .then((items) => {
          setNews(items);
        })
        .catch((err) => {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal memuat berita Korps.'
          );
        })
        .finally(() => {
          setLoadingNews(false);
        });

      void fetchMessagesFromSupabase()
        .then((rows) => {
          setMessages(rows);
        })
        .catch((err) => {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal memuat riwayat pesan.'
          );
        });
    },
    [showToast]
  );

  // Hydrate Supabase Auth session & listen to changes
  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (data.session?.user) {
          await hydrateAuthenticatedSession(data.session.user.id, data.session.user.email);
        } else {
          setSession(null);
          saveSession(null);
        }
      } catch (err) {
        if (active) {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal memeriksa sesi masuk.'
          );
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    };

    void init();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!active) return;
        if (event === 'SIGNED_OUT' || !nextSession?.user) {
          hydratedUserIdRef.current = null;
          setSession(null);
          saveSession(null);
          setPersonnel([]);
          setNews([]);
          setMessages([]);
          setNewsRealtimeOk(false);
          setMsgRealtimeOk(false);
          setPinLocked(false);
          setPrivacyBlur(false);
          return;
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const userId = nextSession.user.id;
          const userEmail = nextSession.user.email;
          const emailNrp = userEmail?.split('@')[0]?.replace(/\D/g, '') || '';
          setSession((prev) =>
            prev && prev.userId === userId
              ? prev
              : {
                  userId,
                  nrp: emailNrp || '-',
                  nama: 'Prajurit Korps Elektronika',
                  role: 'user',
                  loggedInAt: new Date().toISOString(),
                }
          );
          setAuthChecking(false);
          // Tunda query DB agar tidak bentrok dengan internal auth lock Supabase JS v2
          window.setTimeout(() => {
            if (active) {
              void hydrateAuthenticatedSession(userId, userEmail);
            }
          }, 0);
        }
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [hydrateAuthenticatedSession, showToast]);

  // Subscribe to Supabase Realtime ONLY when authenticated
  useEffect(() => {
    if (!session) return;

    const newsChannel = subscribeToNewsRealtime(
      (row) => {
        const mapped = mapNewsRow(row, newsReadIdsRef.current);
        setNews((prev) => {
          const exists = prev.some((n) => n.id === mapped.id);
          const next = exists
            ? prev.map((n) => (n.id === mapped.id ? mapped : n))
            : [mapped, ...prev];
          return next.sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return b.createdAt.localeCompare(a.createdAt);
          });
        });
      },
      (deletedId) => {
        setNews((prev) => prev.filter((n) => n.id !== deletedId));
      },
      (connected) => setNewsRealtimeOk(connected)
    );

    const msgChannel = subscribeToMessagesRealtime(
      (incoming) => {
        const currentUser = sessionRef.current;
        if (!currentUser) return;
        if (!isRoomVisibleToUser(incoming.roomId, currentUser.nrp)) return;

        const isDuplicate = seenMessageIdsRef.current.has(incoming.id);
        seenMessageIdsRef.current.add(incoming.id);

        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });

        if (isDuplicate) return;

        // Auto-discover/promote DM room in sidebar immediately
        const otherNrp = parseDmRoomId(incoming.roomId, currentUser.nrp);
        if (otherNrp) {
          setDmRooms((prev) => {
            const merged = mergeAndSortDmRooms(
              prev,
              [incoming],
              personnelRef.current,
              currentUser.nrp
            );
            safeStorageSet(STORAGE_KEYS.DM_ROOMS, merged);
            return merged;
          });
        }

        // Notify only for messages sent by others
        if (incoming.senderNrp.trim() !== currentUser.nrp.trim()) {
          const isActivelyViewing =
            activeTabRef.current === 'chat' &&
            activeChatRoomIdRef.current === incoming.roomId &&
            !document.hidden;

          if (isActivelyViewing) {
            markRoomAsRead(incoming.roomId, incoming.timestamp);
            return;
          }

          const dirMatch = personnelRef.current.find(
            (p) => p.nrp.trim() === incoming.senderNrp.trim()
          );
          const senderLabel =
            dirMatch?.nama || incoming.senderName.trim() || `Prajurit ${incoming.senderNrp}`;
          const roomLabel = otherNrp
            ? 'Pesan langsung'
            : CHAT_ROOMS.find((r) => r.id === incoming.roomId)?.code ?? incoming.roomId;

          const openTargetRoom = () => {
            setRequestedChatRoomId(incoming.roomId);
            activeChatRoomIdRef.current = incoming.roomId;
            setActiveTab('chat');
            markRoomAsRead(incoming.roomId, incoming.timestamp);
          };

          if (!chatSoundMutedRef.current) {
            playSoftMessageBeep();
          }

          showIncomingMessageToast(
            `Pesan baru dari ${senderLabel} (${incoming.senderNrp})`,
            `${roomLabel} — Ketuk untuk membuka percakapan.`,
            openTargetRoom
          );

          if (document.hidden) {
            showBrowserMessageNotification(
              `Pesan baru dari ${senderLabel} (${incoming.senderNrp})`,
              `Ada pesan terenkripsi baru di ${roomLabel}.`,
              openTargetRoom
            );
          }
        }
      },
      (deletedId) => {
        setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      },
      (connected) => setMsgRealtimeOk(connected)
    );

    return () => {
      void supabase.removeChannel(newsChannel);
      void supabase.removeChannel(msgChannel);
      setNewsRealtimeOk(false);
      setMsgRealtimeOk(false);
    };
  }, [session, markRoomAsRead, showIncomingMessageToast]);

  // Auto-Lock timer & visibility blur
  useEffect(() => {
    if (!session) return;
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      if (settings.autoLockMinutes > 0 && !pinLocked) {
        const idleMs = Date.now() - lastActivityRef.current;
        if (idleMs >= settings.autoLockMinutes * 60 * 1000) {
          setPinLocked(true);
          addLog({
            type: 'PIN',
            severity: 'info',
            actorNrp: session.nrp,
            message: `Layar dikunci otomatis setelah ${settings.autoLockMinutes} menit tidak aktif.`,
          });
        }
      }
    }, 5000);

    const onVisChange = () => {
      if (document.hidden && settings.blurOnHide) {
        setPrivacyBlur(true);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [session, settings.autoLockMinutes, settings.blurOnHide, pinLocked, addLog]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>, logMsg?: string) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        safeStorageSet(STORAGE_KEYS.SETTINGS, next);
        return next;
      });
      if (logMsg) {
        addLog({
          type: 'ADMIN',
          severity: 'info',
          actorNrp: session?.nrp ?? '000000',
          message: logMsg,
        });
      }
    },
    [addLog, session?.nrp]
  );

  const selectTheme = useCallback(
    (theme: ThemeMode) => {
      setSettings((prev) => {
        const next: AppSettings = { ...prev, theme };
        safeStorageSet(STORAGE_KEYS.SETTINGS, next);
        return next;
      });
      showToast('success', `Tema diganti ke ${getThemeDef(theme).name}.`);
    },
    [showToast]
  );

  const handleStartDm = useCallback(
    (target: PersonnelRecord) => {
      if (!session) return;
      const roomId = buildDmRoomId(session.nrp, target.nrp);
      setDmRooms((prev) => {
        if (prev.some((r) => r.id === roomId)) return prev;
        const room: ChatRoom = {
          id: roomId,
          code: `DM-${target.nrp}`,
          name: target.nama,
          description: `Pesan langsung terenkripsi dengan NRP ${target.nrp}`,
          isDm: true,
          dmTargetNrp: target.nrp,
          dmTargetName: target.nama,
        };
        const next = [room, ...prev];
        safeStorageSet(STORAGE_KEYS.DM_ROOMS, next);
        return next;
      });
      setRequestedChatRoomId(roomId);
      setActiveTab('chat');
      showToast('info', `Ruang pesan dibuka untuk ${target.nama}.`);
    },
    [session, showToast]
  );

  const handleLogin = async (nrp: string, password: string) => {
    const authSession = await signInWithNrp(nrp, password);
    const emailNrp = authSession.user.email?.split('@')[0]?.replace(/\D/g, '') || nrp;
    setSession((prev) =>
      prev && prev.userId === authSession.user.id
        ? prev
        : {
            userId: authSession.user.id,
            nrp: emailNrp,
            nama: 'Prajurit Korps Elektronika',
            role: 'user',
            loggedInAt: new Date().toISOString(),
          }
    );
    setPinLocked(false);
    setActiveTab('beranda');
    addLog({
      type: 'AUTH',
      severity: 'info',
      actorNrp: nrp,
      message: `Masuk dengan akun NRP ${nrp}.`,
    });
    void hydrateAuthenticatedSession(authSession.user.id, authSession.user.email);
    if (settings.usingDefaultPin) {
      showToast('info', 'Selamat bertugas. Segera ganti PIN awal di Pengaturan.');
    } else {
      showToast('success', 'Berhasil masuk ke Buku Agenda Lek.');
    }
  };

  const handleRegister = async (
    nrp: string,
    password: string
  ): Promise<'signed_in' | 'registered'> => {
    const result = await signUpWithNrp(nrp, password);
    if (result.session?.user) {
      const uid = result.session.user.id;
      const emailNrp = result.session.user.email?.split('@')[0]?.replace(/\D/g, '') || nrp;
      setSession((prev) =>
        prev && prev.userId === uid
          ? prev
          : {
              userId: uid,
              nrp: emailNrp,
              nama: 'Prajurit Korps Elektronika',
              role: 'user',
              loggedInAt: new Date().toISOString(),
            }
      );
      setPinLocked(false);
      setActiveTab('beranda');
      addLog({
        type: 'AUTH',
        severity: 'info',
        actorNrp: nrp,
        message: `Akun NRP ${nrp} berhasil diaktifkan dan masuk.`,
      });
      void hydrateAuthenticatedSession(
        result.session.user.id,
        result.session.user.email
      );
      if (settings.usingDefaultPin) {
        showToast(
          'success',
          'Akun aktif. Segera ganti PIN keamanan awal di menu Pengaturan.'
        );
      } else {
        showToast('success', 'Akun berhasil diaktifkan. Selamat bertugas.');
      }
      return 'signed_in';
    }

    addLog({
      type: 'AUTH',
      severity: 'info',
      actorNrp: nrp,
      message: `Pendaftaran akun NRP ${nrp} berhasil dikirim.`,
    });
    showToast(
      'success',
      `Akun NRP ${nrp} berhasil diaktifkan. Silakan masuk dengan kata sandi Anda.`
    );
    return 'registered';
  };

  const isNativeApp = useMemo(() => Capacitor.isNativePlatform(), []);

  const handleLogout = () => {
    if (session) {
      addLog({
        type: 'AUTH',
        severity: 'info',
        actorNrp: session.nrp,
        message: `${session.nama} keluar dari sesi akun.`,
      });
    }
    void signOutAccount().catch(() => undefined);
    hydratedUserIdRef.current = null;
    seenMessageIdsRef.current.clear();
    setSession(null);
    saveSession(null);
    setPersonnel([]);
    setNews([]);
    setMessages([]);
    setRoomKeys({});
    safeSessionSet(STORAGE_KEYS.ROOM_KEYS_SESSION, {});
    setChatDraft('');
    setPendingAgendaId(null);
    setRequestedChatRoomId(null);
    setPinLocked(false);
    setPrivacyBlur(false);
  };

  const handleRequestLogout = () => {
    requestConfirm({
      title: 'Keluar dari Akun?',
      message: 'Keluar dari akun NRP saat ini?',
      cancelLabel: 'Batal',
      confirmLabel: 'Ya, Keluar',
      destructive: true,
      onConfirm: handleLogout,
    });
  };

  const handleRequestExit = () => {
    requestConfirm({
      title: 'Tutup Aplikasi?',
      message: 'Tutup aplikasi Buku Agenda Lek?',
      cancelLabel: 'Batal',
      confirmLabel: 'Tutup Aplikasi',
      destructive: true,
      onConfirm: () => {
        if (Capacitor.isNativePlatform()) {
          void CapacitorApp.exitApp().catch(() => {
            showToast(
              'info',
              'Untuk menutup aplikasi, silakan tekan tombol kembali atau geser keluar aplikasi ini.'
            );
          });
        } else {
          showToast(
            'info',
            'Untuk menutup di browser, silakan tutup tab atau geser keluar aplikasi ini.'
          );
        }
      },
    });
  };

  const handleSubmitPin = async (pin: string): Promise<boolean> => {
    const salt = settings.pinSalt;
    const expected = settings.pinHash || (await hashPin(INITIAL_BOOT_PIN, salt));
    const entered = await hashPin(pin, salt);

    if (entered === expected) {
      setPinLocked(false);
      lastActivityRef.current = Date.now();
      updateSettings({ failedPinAttempts: 0, lockoutUntil: 0 });
      addLog({
        type: 'PIN',
        severity: 'info',
        actorNrp: session?.nrp ?? '000000',
        message: 'Kunci PIN dibuka.',
      });
      return true;
    }

    const nextAttempts = settings.failedPinAttempts + 1;
    if (nextAttempts >= 5) {
      const lockoutUntil = Date.now() + 30 * 1000;
      updateSettings({ failedPinAttempts: 0, lockoutUntil });
      addLog({
        type: 'PIN',
        severity: 'danger',
        actorNrp: session?.nrp ?? '000000',
        message: 'PIN salah 5x berturut-turut. Jeda keamanan 30 detik diaktifkan.',
      });
    } else {
      updateSettings({ failedPinAttempts: nextAttempts });
      addLog({
        type: 'PIN',
        severity: 'warning',
        actorNrp: session?.nrp ?? '000000',
        message: `Percobaan PIN gagal (${nextAttempts}/5).`,
      });
    }
    return false;
  };

  // News handlers (Supabase + RBAC enforced both client & RLS)
  const handlePublishNews = async (input: {
    title: string;
    category: NewsCategory;
    body: string;
    pinned: boolean;
  }): Promise<boolean> => {
    if (!session || session.role !== 'admin') {
      showToast('error', 'Hanya akun Admin yang dapat menerbitkan berita Korps.');
      return false;
    }
    try {
      const created = await insertNewsToSupabase({
        title: input.title,
        category: input.category,
        body: input.body,
        authorNrp: session.nrp,
        authorName: session.nama,
        pinned: input.pinned,
      });
      const nextRead = new Set(newsReadIdsRef.current);
      nextRead.add(created.id);
      setNewsReadIds(nextRead);
      saveNewsReadIds(nextRead);

      const mapped = mapNewsRow(created, nextRead);
      setNews((prev) => {
        if (prev.some((n) => n.id === mapped.id)) return prev;
        return [mapped, ...prev].sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.createdAt.localeCompare(a.createdAt);
        });
      });

      addLog({
        type: 'ADMIN',
        severity: 'info',
        actorNrp: session.nrp,
        message: `Menerbitkan berita: "${mapped.title}".`,
      });
      showToast('success', 'Berita resmi berhasil diterbitkan.');
      return true;
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal menerbitkan berita.'
      );
      return false;
    }
  };

  const handleTogglePinNews = async (id: string) => {
    if (!session || session.role !== 'admin') return;
    const target = news.find((n) => n.id === id);
    if (!target) return;
    const nextPinned = !target.pinned;
    try {
      await updateNewsPinInSupabase(id, nextPinned);
      setNews((prev) =>
        prev
          .map((n) => (n.id === id ? { ...n, pinned: nextPinned } : n))
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return b.createdAt.localeCompare(a.createdAt);
          })
      );
      showToast('info', 'Status sematan berita diperbarui.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengubah status sematan.'
      );
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (!session || session.role !== 'admin') return;
    const target = news.find((n) => n.id === id);
    try {
      await deleteNewsFromSupabase(id);
      setNews((prev) => prev.filter((n) => n.id !== id));
      addLog({
        type: 'ADMIN',
        severity: 'warning',
        actorNrp: session.nrp,
        message: `Menghapus berita: "${target?.title ?? id}".`,
      });
      showToast('success', 'Berita dihapus.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus berita.'
      );
    }
  };

  const handleToggleReadNews = (id: string) => {
    if (!session) return;
    const nextRead = new Set(newsReadIdsRef.current);
    const isAlreadyRead = nextRead.has(id);
    if (isAlreadyRead) {
      nextRead.delete(id);
    } else {
      nextRead.add(id);
    }
    setNewsReadIds(nextRead);
    saveNewsReadIds(nextRead);
    setNews((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, readBy: isAlreadyRead ? [] : ['__self__'] } : n
      )
    );
  };

  const handleSaveArticleToNote = (article: RssNewsItem) => {
    if (!session) return;
    const now = new Date();
    const safeUrl = sanitizeHttpUrl(article.url);
    const entry: AgendaEntry = {
      id: createId('agenda'),
      title: sanitizePlainText(article.title),
      category: 'CATATAN',
      date: toLocalDateString(now),
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      content: [
        article.summary ? sanitizePlainText(article.summary) : '',
        `Sumber: ${sanitizePlainText(article.source)}`,
        safeUrl ? `Tautan: ${safeUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      tags: ['berita', article.category],
      checklist: [],
      authorNrp: session.nrp,
      authorName: session.nama,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    handleSaveAgenda(entry);
    showToast('success', 'Berita disimpan ke tab Catatan.');
  };

  // Agenda / Notes handlers (local personal vault)
  const handleSaveAgenda = useCallback((entry: AgendaEntry) => {
    setAgenda((prev) => {
      const exists = prev.some((a) => a.id === entry.id);
      const next = exists ? prev.map((a) => (a.id === entry.id ? entry : a)) : [entry, ...prev];
      safeStorageSet(STORAGE_KEYS.AGENDA, next);
      return next;
    });
  }, []);

  const handleQuickSaveAgenda = (entry: AgendaEntry) => {
    handleSaveAgenda(entry);
    showToast('success', 'Catatan tersimpan.');
  };

  const handleDeleteAgenda = (id: string) => {
    setAgenda((prev) => {
      const next = prev.filter((a) => a.id !== id);
      safeStorageSet(STORAGE_KEYS.AGENDA, next);
      return next;
    });
    showToast('success', 'Catatan dihapus.');
  };

  const handleOpenAgenda = (id: string) => {
    setPendingAgendaId(id);
    setOpenEditorSignal((n) => n + 1);
    setActiveTab('catatan');
  };

  const handleAddAgendaForDate = (date: string) => {
    if (!session) return;
    const now = new Date();
    const entry: AgendaEntry = {
      id: createId('agenda'),
      title: 'Agenda Baru',
      category: 'CATATAN',
      date,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      content: '',
      tags: [],
      checklist: [],
      authorNrp: session.nrp,
      authorName: session.nama,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    handleSaveAgenda(entry);
    handleOpenAgenda(entry.id);
    showToast('success', 'Catatan baru dibuat.');
  };

  const handleFabClick = () => {
    if (!session) return;
    if (activeTab === 'beranda' && quickInputRef.current) {
      quickInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => quickInputRef.current?.focus(), 200);
      return;
    }
    handleAddAgendaForDate(toLocalDateString());
  };

  // Messaging handlers (E2E AES-256-GCM before sending to Supabase)
  const handleChangeRoomKey = (roomId: string, key: string) => {
    setRoomKeys((prev) => {
      const next = { ...prev, [roomId]: key };
      safeSessionSet(STORAGE_KEYS.ROOM_KEYS_SESSION, next);
      return next;
    });
    addLog({
      type: 'CRYPTO',
      severity: 'info',
      actorNrp: session?.nrp ?? '000000',
      message: `Kata sandi ruang "${roomId}" diperbarui pada sesi ini.`,
    });
  };

  const handleSendMessage = async (msg: ChatMessage): Promise<boolean> => {
    if (!session) return false;
    try {
      const saved = await insertEncryptedMessageToSupabase({
        roomId: msg.roomId,
        senderUid: session.userId,
        senderNrp: session.nrp,
        senderName: session.nama,
        payload: msg.payload,
      });
      seenMessageIdsRef.current.add(saved.id);
      setMessages((prev) => {
        if (prev.some((m) => m.id === saved.id)) return prev;
        return [...prev, saved];
      });
      markRoomAsRead(saved.roomId, saved.timestamp);
      return true;
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengirim pesan terenkripsi.'
      );
      return false;
    }
  };

  const handleClearRoom = (roomId: string) => {
    setMessages((prev) => prev.filter((m) => m.roomId !== roomId));
    showToast('info', 'Tampilan pesan ruang dibersihkan di perangkat ini.');
  };

  // Kanban, Sketches, Refs & Social Channels
  const handleSaveKanban = (items: KanbanTask[]) => {
    setKanban(items);
    safeStorageSet(STORAGE_KEYS.KANBAN, items);
  };

  const handleSaveSketch = (sketch: SavedSketch) => {
    setSketches((prev) => {
      const next = [sketch, ...prev].slice(0, 12);
      safeStorageSet(STORAGE_KEYS.SKETCHES, next);
      return next;
    });
  };

  const handleDeleteSketch = (id: string) => {
    setSketches((prev) => {
      const next = prev.filter((s) => s.id !== id);
      safeStorageSet(STORAGE_KEYS.SKETCHES, next);
      return next;
    });
  };

  const handleSaveRefs = (items: PocketRefItem[]) => {
    setRefs(items);
    safeStorageSet(STORAGE_KEYS.REFS, items);
  };

  const handleSaveSocialChannels = (channels: SocialChannel[]) => {
    setSocialChannels(channels);
    safeStorageSet(STORAGE_KEYS.SOCIAL, channels);
  };

  const handleRestoreSnapshot = (snap: AppDataSnapshot) => {
    if (Array.isArray(snap.agenda)) {
      setAgenda(snap.agenda);
      safeStorageSet(STORAGE_KEYS.AGENDA, snap.agenda);
    }
    if (Array.isArray(snap.kanban)) {
      setKanban(snap.kanban);
      safeStorageSet(STORAGE_KEYS.KANBAN, snap.kanban);
    }
    if (Array.isArray(snap.sketches)) {
      setSketches(snap.sketches);
      safeStorageSet(STORAGE_KEYS.SKETCHES, snap.sketches);
    }
    if (Array.isArray(snap.refs)) {
      setRefs(snap.refs);
      safeStorageSet(STORAGE_KEYS.REFS, snap.refs);
    }
    if (Array.isArray(snap.socialChannels)) {
      setSocialChannels(snap.socialChannels);
      safeStorageSet(STORAGE_KEYS.SOCIAL, snap.socialChannels);
    }
    if (snap.settings) {
      updateSettings({
        theme: snap.settings.theme,
        autoLockMinutes: snap.settings.autoLockMinutes,
        blurOnHide: snap.settings.blurOnHide,
      });
    }
    addLog({
      type: 'BACKUP',
      severity: 'info',
      actorNrp: session?.nrp ?? '000000',
      message: 'Data lokal berhasil dipulihkan dari file cadangan.',
    });
  };

  const snapshot: AppDataSnapshot = useMemo(
    () => ({
      settings: {
        theme: settings.theme,
        adminNrp: settings.adminNrp,
        autoLockMinutes: settings.autoLockMinutes,
        blurOnHide: settings.blurOnHide,
        syncProvider: settings.syncProvider,
      },
      news,
      agenda,
      messages,
      kanban,
      sketches,
      refs,
      socialChannels,
      logs,
    }),
    [settings, news, agenda, messages, kanban, sketches, refs, socialChannels, logs]
  );

  const unreadNewsCount = useMemo(
    () => news.filter((n) => !newsReadIds.has(n.id)).length,
    [news, newsReadIds]
  );

  const visibleDmRooms = useMemo(() => {
    if (!session?.nrp) return [];
    return dmRooms.filter((r) => parseDmRoomId(r.id, session.nrp) !== null);
  }, [dmRooms, session?.nrp]);

  const unreadByRoom = useMemo<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    if (!session?.nrp) return counts;
    const myNrp = session.nrp.trim();
    const allowedIds = new Set<string>([
      ...CHAT_ROOMS.map((r) => r.id),
      ...visibleDmRooms.map((r) => r.id),
    ]);

    for (const msg of messages) {
      if (!allowedIds.has(msg.roomId)) continue;
      if (msg.senderNrp.trim() === myNrp) continue;
      const lastRead = chatLastReadMap[msg.roomId] ?? '';
      if (msg.timestamp > lastRead) {
        counts[msg.roomId] = (counts[msg.roomId] ?? 0) + 1;
      }
    }
    return counts;
  }, [messages, visibleDmRooms, chatLastReadMap, session?.nrp]);

  const unreadChatCount = useMemo(
    () => Object.values(unreadByRoom).reduce((sum, n) => sum + n, 0),
    [unreadByRoom]
  );

  const resolvedRoomKeys = useMemo(() => {
    const base: Record<string, string> = {
      komando: DEFAULT_ROOM_PASSPHRASE,
      radar: DEFAULT_ROOM_PASSPHRASE,
      harlek: DEFAULT_ROOM_PASSPHRASE,
      umum: DEFAULT_ROOM_PASSPHRASE,
    };
    return { ...base, ...roomKeys };
  }, [roomKeys]);

  const showFab = activeTab === 'beranda' || activeTab === 'catatan';

  if (!session) {
    return (
      <>
        <LoginScreen
          theme={settings.theme}
          onSelectTheme={selectTheme}
          onLogin={handleLogin}
          onRegister={handleRegister}
          authChecking={authChecking}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top App Bar */}
      <header
        className="no-print nav-bar-glass sticky top-0 z-30 border-b safe-pt safe-pl safe-pr"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-7xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className="flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <img
              src="/logo-sbp.png"
              alt="Logo Swa Bhuwana Paksa"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <span
              className="font-display text-lg sm:text-xl font-bold tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Buku Agenda Lek
            </span>
          </button>

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            {BOTTOM_NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                  style={{
                    color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent-gold)' : 'transparent',
                  }}
                >
                  <span>{item.label}</span>
                  {item.id === 'berita' && unreadNewsCount > 0 && (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-tabular font-bold inline-flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--accent-gold)',
                        color: 'var(--accent-on-gold)',
                      }}
                    >
                      {unreadNewsCount > 99 ? '99+' : unreadNewsCount}
                    </span>
                  )}
                  {item.id === 'chat' && unreadChatCount > 0 && (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-tabular font-bold inline-flex items-center justify-center border"
                      style={{
                        backgroundColor: '#dc2626',
                        color: '#fff9db',
                        borderColor: '#d4af37',
                      }}
                    >
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('keamanan')}
              aria-label="Pengaturan dan Keamanan"
              title="Pengaturan & Keamanan"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition active:scale-95"
              style={{
                color: activeTab === 'keamanan' ? 'var(--accent-on-gold)' : 'var(--accent-gold)',
                backgroundColor: activeTab === 'keamanan' ? 'var(--accent-gold)' : 'transparent',
              }}
            >
              <Shield className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setPrivacyBlur((v) => !v)}
              aria-label={privacyBlur ? 'Matikan Blur Layar' : 'Aktifkan Blur Layar'}
              title={privacyBlur ? 'Matikan Blur' : 'Blur Layar'}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
              style={{ color: privacyBlur ? 'var(--accent-gold)' : 'var(--text-secondary)' }}
            >
              {privacyBlur ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => setPinLocked(true)}
              aria-label="Kunci Layar"
              title="Kunci Layar"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Lock className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              aria-label="Pilih Tema Warna"
              title={`Tema: ${getThemeDef(settings.theme).name}`}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
              style={{ color: 'var(--accent-gold)' }}
            >
              <Palette className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 main-scroll-pad safe-pl safe-pr transition-all ${
          privacyBlur ? 'privacy-blurred' : ''
        }`}
      >
        {activeTab === 'beranda' && (
          <BerandaTab
            user={session}
            isAdmin={session.role === 'admin'}
            personnelCount={personnel.length}
            loadingPersonnel={loadingPersonnel}
            news={news}
            latestRssTitle={latestRssItem}
            agenda={agenda}
            syncStatusLabel={syncStatusLabel}
            usingDefaultPin={settings.usingDefaultPin}
            onNavigate={setActiveTab}
            onOpenAgenda={handleOpenAgenda}
            onQuickSaveAgenda={handleQuickSaveAgenda}
            onOpenDirectory={() => setActiveTab('personel')}
            onOpenSecuritySettings={() => setActiveTab('keamanan')}
            isNativeApp={isNativeApp}
            onRequestLogout={handleRequestLogout}
            onRequestExit={handleRequestExit}
            quickInputRef={quickInputRef}
          />
        )}

        {activeTab === 'kalender' && (
          <KalenderTab
            agenda={agenda}
            onOpenAgenda={handleOpenAgenda}
            onAddAgendaForDate={handleAddAgendaForDate}
          />
        )}

        {activeTab === 'catatan' && (
          <BukuDinasTab
            user={session}
            agenda={agenda}
            initialSelectedId={pendingAgendaId}
            openEditorSignal={openEditorSignal}
            onClearInitialSelection={() => setPendingAgendaId(null)}
            onSaveEntry={handleSaveAgenda}
            onDeleteEntry={handleDeleteAgenda}
            onSendToChat={(text) => {
              setChatDraft(text);
              setActiveTab('chat');
              showToast('info', 'Catatan disiapkan di kolom Pesan.');
            }}
            onToast={showToast}
            onRequestConfirm={requestConfirm}
          />
        )}

        {activeTab === 'berita' && (
          <BeritaTab
            user={session}
            news={news}
            loadingNews={loadingNews}
            readIds={newsReadIds}
            socialChannels={socialChannels}
            onPublish={handlePublishNews}
            onTogglePin={(id) => void handleTogglePinNews(id)}
            onDelete={(id) => void handleDeleteNews(id)}
            onToggleRead={handleToggleReadNews}
            onSaveArticleToNote={handleSaveArticleToNote}
            onSaveSocialChannels={handleSaveSocialChannels}
            onToast={showToast}
            onRequestConfirm={requestConfirm}
          />
        )}

        {activeTab === 'chat' && (
          <ChatAESTab
            user={session}
            messages={messages}
            dmRooms={visibleDmRooms}
            roomKeys={resolvedRoomKeys}
            settings={settings}
            syncStatusLabel={syncStatusLabel}
            draftText={chatDraft}
            requestedRoomId={requestedChatRoomId}
            unreadByRoom={unreadByRoom}
            soundMuted={chatSoundMuted}
            onToggleSoundMute={handleToggleSoundMute}
            onActiveRoomChange={handleActiveChatRoomChange}
            onClearRequestedRoom={() => setRequestedChatRoomId(null)}
            onOpenDirectory={() => setActiveTab('personel')}
            onClearDraft={() => setChatDraft('')}
            onChangeRoomKey={handleChangeRoomKey}
            onSendMessage={handleSendMessage}
            onClearRoom={handleClearRoom}
            onToast={showToast}
            onRequestConfirm={requestConfirm}
          />
        )}

        {activeTab === 'personel' && (
          <PersonnelDirectoryPage
            personnel={personnel}
            loading={loadingPersonnel}
            isAdmin={session.role === 'admin'}
            onPasswordResetSuccess={(nrp) =>
              addLog({
                type: 'ADMIN',
                severity: 'warning',
                actorNrp: session.nrp,
                message: `Mereset kata sandi akun NRP ${nrp}.`,
              })
            }
            onStartDm={handleStartDm}
            onToast={showToast}
            onBack={() => setActiveTab('beranda')}
          />
        )}

        {activeTab === 'keamanan' && (
          <KeamananTab
            user={session}
            personnel={personnel}
            loadingPersonnel={loadingPersonnel}
            settings={settings}
            syncStatusLabel={syncStatusLabel}
            logs={logs}
            kanban={kanban}
            sketches={sketches}
            refs={refs}
            snapshot={snapshot}
            privacyBlur={privacyBlur}
            onSelectTheme={selectTheme}
            onStartDm={handleStartDm}
            onTogglePrivacy={() => setPrivacyBlur((v) => !v)}
            onLockNow={() => setPinLocked(true)}
            onLogout={handleLogout}
            onRequestExit={handleRequestExit}
            onUpdateSettings={updateSettings}
            onRestoreSnapshot={handleRestoreSnapshot}
            onSaveKanban={handleSaveKanban}
            onSaveSketch={handleSaveSketch}
            onDeleteSketch={handleDeleteSketch}
            onSaveRefs={handleSaveRefs}
            onClearLogs={() => {
              setLogs([]);
              safeStorageSet(STORAGE_KEYS.LOGS, []);
              showToast('success', 'Riwayat aktivitas dibersihkan.');
            }}
            onToast={showToast}
            onRequestConfirm={requestConfirm}
          />
        )}
      </main>

      {/* Gold Floating Action Button (+) — only on Beranda & Catatan */}
      {showFab && (
        <button
          type="button"
          onClick={handleFabClick}
          aria-label="Buat catatan cepat"
          title="Catatan Baru"
          className="no-print btn-gold fixed right-4 sm:right-6 z-30 w-13 h-13 rounded-full shadow-xl flex items-center justify-center lg:bottom-7"
          style={{
            bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <Plus className="w-6 h-6" strokeWidth={2.5} />
        </button>
      )}

      {/* Thumb-Zone Bottom 5-Tab Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="no-print lg:hidden nav-bar-glass fixed bottom-0 left-0 right-0 z-40 border-t safe-pb safe-pl safe-pr"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="relative flex flex-col items-center justify-center min-h-[48px] transition active:scale-95"
                style={{ color: active ? 'var(--accent-gold)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="mt-1 text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                  {item.label}
                </span>
                {item.id === 'berita' && unreadNewsCount > 0 && (
                  <span
                    className="absolute top-1.5 right-[20%] min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono-tabular font-bold flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent-gold)', color: 'var(--accent-on-gold)' }}
                  >
                    {unreadNewsCount > 99 ? '99+' : unreadNewsCount}
                  </span>
                )}
                {item.id === 'chat' && unreadChatCount > 0 && (
                  <span
                    className="absolute top-1.5 right-[18%] min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono-tabular font-bold flex items-center justify-center border"
                    style={{
                      backgroundColor: '#dc2626',
                      color: '#fff9db',
                      borderColor: '#d4af37',
                    }}
                  >
                    {unreadChatCount > 99 ? '99+' : unreadChatCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Privacy Mode Veil */}
      {privacyBlur && !pinLocked && (
        <div
          className="no-print fixed inset-0 z-40 flex flex-col items-center justify-center p-6 bg-[#08152b]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <img
            src="/logo-sbp.png"
            alt="Logo Swa Bhuwana Paksa"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full object-cover mb-4"
          />
          <p className="font-display text-2xl font-bold text-[#f4f1ea]">
            Mode Privasi Aktif
          </p>
          <p className="mt-1 text-xs text-[#c5d1e3] text-center max-w-xs">
            Tampilan dikaburkan sementara untuk melindungi isi layar.
          </p>
          <button
            type="button"
            onClick={() => setPrivacyBlur(false)}
            className="btn-gold mt-5 min-h-[44px] px-6 rounded-xl text-sm inline-flex items-center gap-2"
          >
            <Eye className="w-4 h-4" />
            <span>Tampilkan Layar</span>
          </button>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          className="no-print fixed bottom-20 lg:bottom-5 left-4 z-40 rounded-xl px-3.5 py-2 text-xs font-medium shadow-lg inline-flex items-center gap-2 border"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-accent)',
            color: 'var(--accent-gold)',
          }}
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline — Catatan tetap tersimpan di perangkat</span>
        </div>
      )}

      {/* PIN Vault Lock Overlay */}
      <PinLockScreen
        open={pinLocked}
        userName={session.nama}
        userNrp={session.nrp}
        pinLength={settings.pinLength || 4}
        usingDefaultPin={settings.usingDefaultPin}
        failedAttempts={settings.failedPinAttempts}
        lockoutUntil={settings.lockoutUntil}
        onSubmitPin={handleSubmitPin}
        onLogout={handleLogout}
      />

      {/* Quick Theme Picker Modal */}
      <ThemePickerModal
        open={showThemeModal}
        activeTheme={settings.theme}
        onSelectTheme={selectTheme}
        onClose={() => setShowThemeModal(false)}
      />

      {/* Non-blocking Confirm Dialog & Toasts */}
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </div>
  );
}
