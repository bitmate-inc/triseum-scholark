import { Button } from '@repo/ui/button';
import {
	type ReactNode,
	useId,
	useLayoutEffect,
	useRef
} from 'react';

export function ActionConfirmation({ label, children, onCancel, onConfirm }: {
	label: string;
	children: ReactNode;
	onCancel: () => void;
	onConfirm: () => void;
}) {
	const titleId = useId();
	const effectsId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);

	useLayoutEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		const opener = document.activeElement;
		dialog.showModal();
		return () => {
			dialog.close();
			if (opener instanceof HTMLElement && opener.isConnected && document.activeElement === document.body) {
				opener.focus();
			}
		};
	}, []);

	return (
		<dialog aria-describedby={effectsId} aria-labelledby={titleId} className="game-listing-dialog action-confirmation" onCancel={(event) => {
			event.preventDefault();
			event.stopPropagation();
			onCancel();
		}} ref={dialogRef}>
			<div className="action-confirmation-content">
				<h2 id={titleId}>{label}</h2>
				<div id={effectsId}>{children}</div>
				<div className="institution-form-actions">
					<Button onClick={onCancel} type="button" variant="outline">Cancel</Button>
					<Button onClick={onConfirm} type="button">{label}</Button>
				</div>
			</div>
		</dialog>
	);
}
