import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import type { ReactNode } from 'react';

export function ActionConfirmation({ label, children, onCancel, onConfirm }: {
	label: string;
	children: ReactNode;
	onCancel: () => void;
	onConfirm: () => void;
}) {
	return <Modal title={label} closeLabel="Cancel confirmation" onClose={onCancel} className="admin-compact-modal">
		{children}
		<div className="scholark-modal-actions">
			<Button onClick={onCancel} type="button" variant="outline">Cancel</Button>
			<Button onClick={onConfirm} type="button">{label}</Button>
		</div>
	</Modal>;
}
