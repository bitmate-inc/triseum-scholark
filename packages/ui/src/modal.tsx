"use client";

import { X } from "lucide-react";
import {
	type ReactNode,
	useId,
	useLayoutEffect,
	useRef,
	useState
} from "react";

import { Button } from "./button";

export function Modal({ title, description, closeLabel, onClose, children, discard, busy = false, className }: {
	title: string;
	description?: ReactNode;
	closeLabel: string;
	onClose: () => void;
	children: ReactNode;
	discard?: { message: string; keepLabel: string; discardLabel: string };
	busy?: boolean;
	className?: string;
}) {
	const titleId = useId();
	const descriptionId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const keepRef = useRef<HTMLButtonElement>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const [confirming, setConfirming] = useState(false);

	useLayoutEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		const opener = document.activeElement;
		dialog.showModal();
		return () => {
			dialog.close();
			if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
		};
	}, []);

	useLayoutEffect(() => {
		if (confirming) keepRef.current?.focus();
	}, [confirming]);

	function keepEditing() {
		setConfirming(false);
		closeRef.current?.focus();
	}

	function requestClose() {
		if (busy) return;
		if (confirming) keepEditing();
		else if (discard) setConfirming(true);
		else onClose();
	}

	return <dialog
		ref={dialogRef}
		className={`scholark-modal${className ? ` ${className}` : ""}`}
		aria-labelledby={titleId}
		aria-describedby={description ? descriptionId : undefined}
		aria-busy={busy}
		onCancel={(event) => {
			event.preventDefault();
			event.stopPropagation();
			requestClose();
		}}
	>
		<header className="scholark-modal-header">
			<div><h2 id={titleId}>{title}</h2>{description && <div id={descriptionId}>{description}</div>}</div>
			<Button ref={closeRef} type="button" size="icon" variant="ghost" aria-label={closeLabel} disabled={busy} onClick={requestClose}>
				<X aria-hidden="true"/>
			</Button>
		</header>
		<div className="scholark-modal-content">
			<div hidden={confirming}>{children}</div>
			{confirming && discard && <section>
				<p role="alert">{discard.message}</p>
				<div className="scholark-modal-actions">
					<Button ref={keepRef} type="button" variant="outline" onClick={keepEditing}>{discard.keepLabel}</Button>
					<Button type="button" onClick={onClose}>{discard.discardLabel}</Button>
				</div>
			</section>}
		</div>
	</dialog>;
}
