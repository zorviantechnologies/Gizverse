import { defineMiddleware } from 'astro:middleware';
import { getSessionUser, hasAnyRole } from './lib/auth';
import { ADMIN_PANEL_ROLES } from './lib/types';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const user = await getSessionUser(context.request, context.cookies);
  context.locals.user = user;

  // Server-side route protection for dashboards
  if (pathname.startsWith('/dashboard')) {
    if (!user) {
      return context.redirect(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }

  if (pathname.startsWith('/admin')) {
    if (!user) {
      return context.redirect(`/login?next=${encodeURIComponent(pathname)}`);
    }
    if (!hasAnyRole(user, ADMIN_PANEL_ROLES)) {
      return context.redirect(hasAnyRole(user, ['judge']) ? '/judge' : '/dashboard');
    }
  }

  if (pathname.startsWith('/judge')) {
    if (!user) {
      return context.redirect(`/login?next=${encodeURIComponent(pathname)}`);
    }
    if (!hasAnyRole(user, ['judge', 'super_admin', 'admin'])) {
      return context.redirect('/dashboard');
    }
  }

  const response = await next();

  // Security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  return response;
});
