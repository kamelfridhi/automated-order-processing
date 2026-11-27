import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '#lib/types/database.ts';

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient<Database>;
			user: User | null;
		}
	}
}

export {};
