import { createHash } from 'node:crypto';

const REPLY_PREFIX = /^((re|fw|fwd|aw|wg)\s*:\s*)+/i;

export function normalizeSubject(subject: string): string {
	return subject.trim().replace(REPLY_PREFIX, '').replace(/\s+/g, ' ').toLowerCase();
}

export function normalizeSender(from: string): string {
	return from.trim().toLowerCase();
}

export function hashBody(body: string): string {
	const normalized = body.replace(/\s+/g, ' ').trim().toLowerCase();
	return createHash('sha256').update(normalized).digest('hex');
}
