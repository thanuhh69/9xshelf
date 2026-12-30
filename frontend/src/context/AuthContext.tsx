import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  getFirebaseAuth,
  googleProvider,
  isFirebaseConfigured,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type FirebaseUser,
} from '@/lib/firebase';
import { apiRequest, registerTokenGetter } from '@/services/apiClient';

export interface UserProfile {
  id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  phone?: string | null;
  is_active: boolean;
  email_verified: boolean;
  roles: string[];
  is_admin: boolean;
  created_at: string;
  last_login_at?: string | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isFirebaseLive: boolean;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<UserProfile>;
  signInWithGoogle: () => Promise<UserProfile>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const FIREBASE_MISSING_MSG =
  'Firebase Authentication is not configured yet. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID to frontend/.env.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);

  // Strictly attach genuine Firebase ID tokens only; never issue fallback/dev tokens
  useEffect(() => {
    registerTokenGetter(async () => {
      if (!isFirebaseConfigured) return null;
      const auth = getFirebaseAuth();
      const current = auth?.currentUser ?? firebaseUser;
      if (!current) return null;
      return current.getIdToken();
    });
  }, [firebaseUser]);

  const fetchBackendProfile = useCallback(async (throwOnError = false): Promise<UserProfile | null> => {
    try {
      const profile = await apiRequest<UserProfile>('/users/me', { auth: true });
      setUser(profile);
      return profile;
    } catch (err) {
      setUser(null);
      if (throwOnError) throw err;
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setUser(null);
      setLoading(false);
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        registerTokenGetter(() => fbUser.getIdToken());
        await fetchBackendProfile();
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [fetchBackendProfile]);

  const signInWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error(FIREBASE_MISSING_MSG);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    registerTokenGetter(() => cred.user.getIdToken(true));
    try {
      const profile = await fetchBackendProfile(true);
      if (!profile) throw new Error('Could not verify your account with the server.');
      return profile;
    } catch (err: any) {
      await signOut(auth);
      throw new Error(err?.message || 'Could not verify your account with the server.');
    }
  };

  const signUpWithEmail = async (
    fullName: string,
    email: string,
    password: string,
  ): Promise<UserProfile> => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error(FIREBASE_MISSING_MSG);
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: fullName });
    sendEmailVerification(cred.user).catch(() => {});
    registerTokenGetter(() => cred.user.getIdToken(true));
    try {
      const profile = await fetchBackendProfile(true);
      if (!profile) throw new Error('Could not create your user profile on the server.');
      return profile;
    } catch (err: any) {
      await signOut(auth);
      throw new Error(err?.message || 'Could not create your user profile on the server.');
    }
  };

  const signInWithGoogle = async (): Promise<UserProfile> => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error(FIREBASE_MISSING_MSG);
    const cred = await signInWithPopup(auth, googleProvider);
    registerTokenGetter(() => cred.user.getIdToken(true));
    try {
      const profile = await fetchBackendProfile(true);
      if (!profile) throw new Error('Could not verify your Google account with the server.');
      return profile;
    } catch (err: any) {
      await signOut(auth);
      throw new Error(err?.message || 'Could not verify your Google account with the server.');
    }
  };

  const resetPassword = async (email: string): Promise<void> => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error(FIREBASE_MISSING_MSG);
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isFirebaseLive: isFirebaseConfigured,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        resetPassword,
        logout,
        refreshProfile: fetchBackendProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
