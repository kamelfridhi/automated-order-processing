import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		description: 'Supabase project URL'
	},
	PUBLIC_SUPABASE_ANON_KEY: {
		public: true,
		description: 'Supabase anon (public) key'
	},
	SUPABASE_SERVICE_ROLE_KEY: {
		description: 'Supabase service role key (server only)'
	}
});
