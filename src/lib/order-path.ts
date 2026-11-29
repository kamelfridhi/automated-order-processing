export type PathStep =
	{ kind: 'box'; label: string } | { kind: 'decision'; label: string; answer: 'Yes' | 'No' };

export interface PathEvent {
	eventType: string;
	details?: Record<string, unknown>;
}

type Phase = 'open' | 'in_review' | 'awaiting_erp';

function box(label: string): PathStep {
	return { kind: 'box', label };
}

function decision(label: string, answer: 'Yes' | 'No'): PathStep {
	return { kind: 'decision', label, answer };
}

export function orderPath(events: PathEvent[]): PathStep[] {
	const steps: PathStep[] = [box('Email received'), box('Set status: New')];
	const rest = events.filter((event) => event.eventType !== 'received');
	if (rest.length === 0) return steps;

	steps.push(box('Classify email'));

	let phase: Phase = 'open';
	let reachedExtract = false;

	function markAsOrder(): void {
		if (reachedExtract) return;
		steps.push(decision('Order-related?', 'Yes'));
		steps.push(decision('Duplicate?', 'No'));
		steps.push(box('Extract order data'));
		reachedExtract = true;
	}

	function erpResult(accepted: boolean): void {
		steps.push(decision('Accepted by the ERP?', accepted ? 'Yes' : 'No'));
		if (accepted) {
			steps.push(box('Set status: Transferred'));
			steps.push(box('Save'));
			phase = 'open';
			return;
		}
		steps.push(box('Set status: Needs review'));
		steps.push(box('Manual review'));
		phase = 'in_review';
	}

	for (const event of rest) {
		switch (event.eventType) {
			case 'classified_irrelevant':
				steps.push(decision('Order-related?', 'No'));
				steps.push(box('Mark as irrelevant'));
				steps.push(box('Save'));
				break;
			case 'duplicate_detected':
				steps.push(decision('Order-related?', 'Yes'));
				steps.push(decision('Duplicate?', 'Yes'));
				steps.push(box('Mark as duplicate'));
				steps.push(box('Save'));
				break;
			case 'extraction_failed':
				markAsOrder();
				steps.push(decision('Extracted?', 'No'));
				steps.push(box('Set status: Needs review'));
				steps.push(box('Manual review'));
				phase = 'in_review';
				break;
			case 'validation_failed':
				markAsOrder();
				steps.push(decision('Extracted?', 'Yes'));
				steps.push(box('Order validation'));
				steps.push(decision('Complete and valid?', 'No'));
				steps.push(box('Set status: Needs review'));
				steps.push(box('Manual review'));
				phase = 'in_review';
				break;
			case 'order_corrected': {
				const extractionError = event.details?.extractionError === true;
				steps.push(box('Review and correct order data'));
				steps.push(decision('Extraction error?', extractionError ? 'Yes' : 'No'));
				if (extractionError) steps.push(box('Record extraction error'));
				steps.push(box('ERP order submission'));
				phase = 'awaiting_erp';
				break;
			}
			case 'erp_accepted':
			case 'erp_rejected':
			case 'erp_unavailable':
				if (phase !== 'awaiting_erp') {
					markAsOrder();
					steps.push(decision('Extracted?', 'Yes'));
					steps.push(box('Order validation'));
					steps.push(decision('Complete and valid?', 'Yes'));
					steps.push(box('ERP order submission'));
				}
				erpResult(event.eventType === 'erp_accepted');
				break;
		}
	}

	return steps;
}
