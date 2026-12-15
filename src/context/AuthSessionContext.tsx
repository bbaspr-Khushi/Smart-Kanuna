import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../firebase/firebaseApp';
import {
  appendAuditLog,
  derivePinHashPbkdf2,
  generateRandomSaltHex,
  getAppSettings,
  getDeviceSession,
  listDeviceSessions,
  saveDeviceSession,
} from '../storage/officeDb';
import { ChamberRole, DeviceSessionRecord } from '../types/office';

const BOOTSTRAP_ADMIN_EMAIL = 'bbaspr@gmail.com';
const OFFLINE_SESSION_TTL_HOURS = 24;
const EXPIRED_GRACE_HOURS = 4;

export interface ActiveChamberSession {
  uid: string;
  email: string;
  displayName: string;
  role: ChamberRole;
  offlineSessionExpiresAt: string;
  isOfflineVerified: boolean;
  needsPinSetup: boolean;
}

interface AuthSessionContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  session: ActiveChamberSession | null;
  deviceSession: DeviceSessionRecord | null;
  isLocked: boolean;
  isSessionExpired: boolean;
  accessDeniedReason: string | null;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutSession: () => Promise<void>;
  lockWorkspace: () => void;
  setupOfflinePin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  unlockWithOfflinePin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  getIdTokenHeader: () => Promise<Record<string, string>>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export const AuthSessionProvider: React.FC<{
  isOnline: boolean;
  children: React.ReactNode;
}> = ({ isOnline, children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [session, setSession] = useState<ActiveChamberSession | null>(null);
  const [deviceSession, setDeviceSession] = useState<DeviceSessionRecord | null>(null);
  const [isUnlockedInMemory, setIsUnlockedInMemory] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (isOnline) {
      void testFirestoreConnection();
    }
  }, [isOnline]);

  const hydrateOfflineDeviceSession = useCallback(async (uid?: string) => {
    if (uid) {
      const ds = await getDeviceSession(uid);
      if (ds) {
        setDeviceSession(ds);
        return ds;
      }
    }
    const all = await listDeviceSessions();
    const latest = all.sort((a, b) =>
      b.lastVerifiedAt.localeCompare(a.lastVerifiedAt)
    )[0] ?? null;
    setDeviceSession(latest);
    return latest;
  }, []);

  const resolveOnlineChamberMember = useCallback(
    async (user: User) => {
      if (!user.email || !user.emailVerified) {
        setAccessDeniedReason('A verified Google email address is required.');
        setSession(null);
        return;
      }

      const emailLower = user.email.toLowerCase();
      const memberPath = `chambers/default/members/${user.uid}`;
      const memberRef = doc(db, 'chambers', 'default', 'members', user.uid);

      try {
        const snap = await getDoc(memberRef);
        let role: ChamberRole | null = null;
        let status: 'active' | 'suspended' = 'active';
        let displayName = user.displayName || emailLower.split('@')[0];

        if (snap.exists()) {
          const data = snap.data();
          role = data.role as ChamberRole;
          status = (data.status as 'active' | 'suspended') || 'active';
          displayName = (data.displayName as string) || displayName;
        } else if (emailLower === BOOTSTRAP_ADMIN_EMAIL) {
          role = 'advocate_admin';
          await setDoc(memberRef, {
            uid: user.uid,
            email: emailLower,
            displayName,
            role: 'advocate_admin',
            status: 'active',
            addedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          // Check if user has a pending admin-issued invite
          const invitesQ = query(
            collection(db, 'chambers', 'default', 'invites'),
            where('email', '==', emailLower),
            limit(5)
          );
          const inviteSnap = await getDocs(invitesQ);
          const pendingInvite = inviteSnap.docs.find(
            (d) => d.data().status === 'pending'
          );
          if (pendingInvite) {
            const invData = pendingInvite.data();
            role = invData.role as ChamberRole;
            displayName = (invData.displayName as string) || displayName;
            await setDoc(memberRef, {
              uid: user.uid,
              email: emailLower,
              displayName,
              role,
              status: 'active',
              inviteId: pendingInvite.id,
              addedByUid: String(invData.createdByUid || user.uid),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await updateDoc(
              doc(db, 'chambers', 'default', 'invites', pendingInvite.id),
              {
                status: 'claimed',
                updatedAt: serverTimestamp(),
              }
            );
          }
        }

        if (!role || status !== 'active') {
          setAccessDeniedReason(
            status === 'suspended'
              ? 'Your chamber account is currently suspended by an Advocate Admin.'
              : `No active Smart Kanuna chamber membership found for ${emailLower}. Ask an Advocate Admin to invite this email.`
          );
          setSession(null);
          return;
        }

        // Sync public directory & isolated private PII profile
        const appSettings = await getAppSettings();
        const expiresAt = new Date(
          Date.now() + (appSettings.offlineTtlHours || OFFLINE_SESSION_TTL_HOURS) * 3600_000
        ).toISOString();

        const userDirRef = doc(db, 'users', user.uid);
        const dirSnap = await getDoc(userDirRef);
        if (!dirSnap.exists()) {
          await setDoc(userDirRef, {
            uid: user.uid,
            displayName,
            role,
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userDirRef, {
            displayName,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }

        await setDoc(
          doc(db, 'users', user.uid, 'private', 'profile'),
          {
            uid: user.uid,
            email: emailLower,
            deviceId: appSettings.deviceId,
            offlineSessionExpiresAt: expiresAt,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        const existingDevice = await getDeviceSession(user.uid);
        if (existingDevice) {
          const updatedDevice: DeviceSessionRecord = {
            ...existingDevice,
            email: emailLower,
            displayName,
            role,
            offlineSessionExpiresAt: expiresAt,
            lastVerifiedAt: new Date().toISOString(),
            failedAttempts: 0,
            lockedUntil: undefined,
          };
          await saveDeviceSession(updatedDevice);
          setDeviceSession(updatedDevice);
        }

        setAccessDeniedReason(null);
        setIsUnlockedInMemory(true);
        setSession({
          uid: user.uid,
          email: emailLower,
          displayName,
          role,
          offlineSessionExpiresAt: expiresAt,
          isOfflineVerified: false,
          needsPinSetup: !existingDevice?.pinHash,
        });

        await appendAuditLog(
          'auth_login',
          'member',
          user.uid,
          `Signed in online as ${role} (${emailLower})`,
          user.uid
        );
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('the client is offline')
        ) {
          // Offline fallback using verified local device session
          const ds = await hydrateOfflineDeviceSession(user.uid);
          if (ds) {
            setSession({
              uid: ds.uid,
              email: ds.email,
              displayName: ds.displayName,
              role: ds.role,
              offlineSessionExpiresAt: ds.offlineSessionExpiresAt,
              isOfflineVerified: true,
              needsPinSetup: false,
            });
            setAccessDeniedReason(null);
            return;
          }
        }
        handleFirestoreError(error, OperationType.GET, memberPath);
      }
    },
    [hydrateOfflineDeviceSession]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        if (isOnline) {
          try {
            await resolveOnlineChamberMember(user);
          } catch (err) {
            setAuthError(
              err instanceof Error ? err.message : 'Unable to verify chamber role.'
            );
          }
        } else {
          const ds = await hydrateOfflineDeviceSession(user.uid);
          if (ds) {
            setSession({
              uid: ds.uid,
              email: ds.email,
              displayName: ds.displayName,
              role: ds.role,
              offlineSessionExpiresAt: ds.offlineSessionExpiresAt,
              isOfflineVerified: true,
              needsPinSetup: false,
            });
          }
        }
      } else {
        // Check if an authorized offline device session exists when offline
        const ds = await hydrateOfflineDeviceSession();
        if (!isOnline && ds) {
          setSession({
            uid: ds.uid,
            email: ds.email,
            displayName: ds.displayName,
            role: ds.role,
            offlineSessionExpiresAt: ds.offlineSessionExpiresAt,
            isOfflineVerified: false,
            needsPinSetup: false,
          });
        } else {
          setSession(null);
          setIsUnlockedInMemory(false);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [isOnline, resolveOnlineChamberMember, hydrateOfflineDeviceSession]);

  const signInWithGoogle = useCallback(async () => {
    if (!isOnline) {
      setAuthError('Internet connection is required for initial Google sign-in.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setAccessDeniedReason(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    } finally {
      setAuthLoading(false);
    }
  }, [isOnline]);

  const signOutSession = useCallback(async () => {
    const actor = session?.uid || 'unknown';
    await appendAuditLog(
      'auth_logout',
      'member',
      actor,
      'User signed out of Smart Kanuna session',
      actor
    );
    setIsUnlockedInMemory(false);
    setSession(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore offline sign-out network errors
    }
  }, [session?.uid]);

  const lockWorkspace = useCallback(() => {
    setIsUnlockedInMemory(false);
  }, []);

  const setupOfflinePin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = pin.trim();
      if (trimmed.length < 6) {
        return { ok: false, error: 'Offline PIN must be at least 6 characters.' };
      }
      if (trimmed === '1234' || trimmed === '123456' || trimmed === '000000') {
        return { ok: false, error: 'Choose a stronger PIN; trivial default sequences are blocked.' };
      }
      if (!session) {
        return { ok: false, error: 'Sign in online first to authorize this device.' };
      }
      const settings = await getAppSettings();
      const salt = generateRandomSaltHex(16);
      const iterations = 120000;
      const pinHash = await derivePinHashPbkdf2(trimmed, salt, iterations);
      const expiresAt = new Date(
        Date.now() + (settings.offlineTtlHours || OFFLINE_SESSION_TTL_HOURS) * 3600_000
      ).toISOString();

      const record: DeviceSessionRecord = {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        role: session.role,
        deviceId: settings.deviceId,
        pinSalt: salt,
        pinHash,
        pinIterations: iterations,
        offlineSessionExpiresAt: expiresAt,
        lastVerifiedAt: new Date().toISOString(),
        failedAttempts: 0,
      };
      await saveDeviceSession(record);
      setDeviceSession(record);
      setIsUnlockedInMemory(true);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              needsPinSetup: false,
              offlineSessionExpiresAt: expiresAt,
              isOfflineVerified: true,
            }
          : prev
      );
      await appendAuditLog(
        'offline_pin_set',
        'device',
        settings.deviceId,
        `Configured PBKDF2 offline PIN for ${session.email}`,
        session.uid
      );
      return { ok: true };
    },
    [session]
  );

  const unlockWithOfflinePin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      const ds = deviceSession ?? (await hydrateOfflineDeviceSession(session?.uid));
      if (!ds) {
        return { ok: false, error: 'No authorized device profile found. Sign in online first.' };
      }
      if (ds.lockedUntil && new Date(ds.lockedUntil).getTime() > Date.now()) {
        const mins = Math.ceil((new Date(ds.lockedUntil).getTime() - Date.now()) / 60000);
        return {
          ok: false,
          error: `Too many failed attempts. Try again in ${mins} minute(s) or sign in online.`,
        };
      }

      const candidate = await derivePinHashPbkdf2(
        pin.trim(),
        ds.pinSalt,
        ds.pinIterations || 120000
      );
      if (candidate !== ds.pinHash) {
        const nextAttempts = (ds.failedAttempts || 0) + 1;
        const lockedUntil =
          nextAttempts >= 5
            ? new Date(Date.now() + 5 * 60_000).toISOString()
            : undefined;
        const updated: DeviceSessionRecord = {
          ...ds,
          failedAttempts: nextAttempts,
          lockedUntil,
        };
        await saveDeviceSession(updated);
        setDeviceSession(updated);
        return {
          ok: false,
          error: lockedUntil
            ? 'Device locked for 5 minutes after 5 incorrect PIN attempts.'
            : `Incorrect Offline PIN (${5 - nextAttempts} attempts remaining).`,
        };
      }

      const graceExpiry = new Date(
        Date.now() + EXPIRED_GRACE_HOURS * 3600_000
      ).toISOString();
      const nextExpiry =
        new Date(ds.offlineSessionExpiresAt).getTime() > Date.now()
          ? ds.offlineSessionExpiresAt
          : graceExpiry;

      const verified: DeviceSessionRecord = {
        ...ds,
        failedAttempts: 0,
        lockedUntil: undefined,
        lastVerifiedAt: new Date().toISOString(),
        offlineSessionExpiresAt: nextExpiry,
      };
      await saveDeviceSession(verified);
      setDeviceSession(verified);
      setIsUnlockedInMemory(true);
      setSession({
        uid: verified.uid,
        email: verified.email,
        displayName: verified.displayName,
        role: verified.role,
        offlineSessionExpiresAt: verified.offlineSessionExpiresAt,
        isOfflineVerified: true,
        needsPinSetup: false,
      });
      await appendAuditLog(
        'offline_unlock',
        'device',
        verified.deviceId,
        `Unlocked chamber session via offline PBKDF2 PIN (${verified.email})`,
        verified.uid
      );
      return { ok: true };
    },
    [deviceSession, hydrateOfflineDeviceSession, session?.uid]
  );

  const getIdTokenHeader = useCallback(async (): Promise<Record<string, string>> => {
    if (!auth.currentUser) return {};
    try {
      const token = await auth.currentUser.getIdToken();
      return { Authorization: `Bearer ${token}` };
    } catch {
      return {};
    }
  }, []);

  const isSessionExpired = useMemo(() => {
    const exp = session?.offlineSessionExpiresAt || deviceSession?.offlineSessionExpiresAt;
    if (!exp) return false;
    return Date.now() > new Date(exp).getTime();
  }, [session?.offlineSessionExpiresAt, deviceSession?.offlineSessionExpiresAt]);

  const isLocked = useMemo(() => {
    if (!session && !deviceSession) return false;
    if (session?.needsPinSetup) return false;
    if (!isUnlockedInMemory) return true;
    if (!isOnline && isSessionExpired && !session?.isOfflineVerified) return true;
    return false;
  }, [session, deviceSession, isUnlockedInMemory, isOnline, isSessionExpired]);

  const value: AuthSessionContextValue = {
    authReady,
    firebaseUser,
    session,
    deviceSession,
    isLocked,
    isSessionExpired,
    accessDeniedReason,
    authLoading,
    authError,
    signInWithGoogle,
    signOutSession,
    lockWorkspace,
    setupOfflinePin,
    unlockWithOfflinePin,
    getIdTokenHeader,
  };

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
};

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used inside AuthSessionProvider');
  }
  return ctx;
}
