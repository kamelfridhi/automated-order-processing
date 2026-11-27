import { createServerClient } from '@supabase/ssr';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import type { Database } from '#lib/types/database.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient<Database>(
		PUBLIC_SUPABASE_URL,
		PUBLIC_SUPABASE_ANON_KEY,
		{
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookies, headers) => {
					for (const { name, value, options } of cookies) {
						event.cookies.set(name, value, { ...options, path: '/' });
					}
					event.setHeaders(headers);
				}
			}
		}
	);

	const { data } = await event.locals.supabase.auth.getUser();
	event.locals.user = data.user;

	const path = event.url.pathname;
	const isPublic = path === '/login' || path.startsWith('/api/');

	if (!event.locals.user && !isPublic) {
		redirect(303, '/login');
	}
	if (event.locals.user && path === '/login') {
		redirect(303, '/');
	}

	return resolve(event);
};
