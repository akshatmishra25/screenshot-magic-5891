import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthCtx = {
  session: Session | null;
  loading: boolean;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
};
const Ctx = createContext<AuthCtx>({
  session: null,
  loading: true,
  passwordRecovery: false,
  clearPasswordRecovery: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ session: Session | null; loading: boolean; passwordRecovery: boolean }>({
    session: null,
    loading: true,
    passwordRecovery: false,
  });

  const clearPasswordRecovery = useCallback(() => {
    setState((prev) => (prev.passwordRecovery ? { ...prev, passwordRecovery: false } : prev));
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) =>
      setState((prev) => ({
        session,
        loading: false,
        passwordRecovery:
          event === "PASSWORD_RECOVERY"
            ? true
            : event === "SIGNED_OUT" || event === "USER_UPDATED"
              ? false
              : prev.passwordRecovery,
      })),
    );
    supabase.auth.getSession().then(({ data }) =>
      setState((prev) => ({ ...prev, session: data.session, loading: false })),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  return <Ctx.Provider value={{ ...state, clearPasswordRecovery }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
