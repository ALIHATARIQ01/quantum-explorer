import { useEffect, useState } from 'react';

export type Route = { name: 'home' } | { name: 'cheatsheet' } | { name: 'lesson'; id: number } | { name: 'notFound'; path: string };

/** Parse a location hash such as "#/lesson/3" into a route. */
export function parseHash(hash: string, lessonCount: number): Route {
  const path = hash.replace(/^#/, '') || '/';
  if (path === '/' || path === '') return { name: 'home' };
  if (path === '/cheatsheet' || path === '/cheatsheet/') return { name: 'cheatsheet' };
  const m = /^\/lesson\/(\d+)\/?$/.exec(path);
  if (m) {
    const id = Number(m[1]);
    if (id >= 1 && id <= lessonCount) return { name: 'lesson', id };
  }
  return { name: 'notFound', path };
}

export const lessonHref = (id: number): string => `#/lesson/${id}`;

/** Subscribe to hash changes. Hash routing works on any static host without rewrites. */
export function useHashRoute(lessonCount: number): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash, lessonCount));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash, lessonCount));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [lessonCount]);
  return route;
}
