import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface RouteMatch {
  path: string;
  params: Record<string, string>;
}

export function matchRoutePattern(pattern: string, currentPath: string): Record<string, string> | null {
  const cleanPattern = pattern.replace(/\/+$/, '') || '/';
  const cleanPath = currentPath.split('?')[0]?.replace(/\/+$/, '') || '/';

  if (cleanPattern === cleanPath) return {};
  const patternParts = cleanPattern.split('/').filter(Boolean);
  const pathParts = cleanPath.split('/').filter(Boolean);

  if (patternParts.length !== pathParts.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i += 1) {
    const pat = patternParts[i]!;
    const seg = pathParts[i]!;
    if (pat.startsWith(':')) {
      params[pat.slice(1)] = decodeURIComponent(seg);
    } else if (pat !== seg) {
      return null;
    }
  }
  return params;
}

interface RouterContextValue {
  path: string;
  query: URLSearchParams;
  navigate: (to: string, replace?: boolean) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({
  children,
  initialPath,
}: {
  children: ReactNode;
  initialPath?: string;
}) {
  const [locationStr, setLocationStr] = useState<string>(() => {
    if (initialPath) return initialPath;
    if (typeof window !== 'undefined') {
      return window.location.pathname + window.location.search;
    }
    return '/';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || initialPath) return;
    const onPopState = () => {
      setLocationStr(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [initialPath]);

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window !== 'undefined' && !initialPath) {
      if (replace) {
        window.history.replaceState(null, '', to);
      } else {
        window.history.pushState(null, '', to);
      }
    }
    setLocationStr(to);
  }, [initialPath]);

  const value = useMemo<RouterContextValue>(() => {
    const [pathname = '/', search = ''] = locationStr.split('?');
    return {
      path: pathname || '/',
      query: new URLSearchParams(search),
      navigate,
    };
  }, [locationStr, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}

export function Link({
  to,
  className,
  children,
  onClick,
}: {
  to: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          onClick?.();
          navigate(to);
        }
      }}
    >
      {children}
    </a>
  );
}
