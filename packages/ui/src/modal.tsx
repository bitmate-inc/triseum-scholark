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
	children: ReactNode | ((requestClose: (onDiscard?: () => void) => void) => ReactNode);
	discard?: { message: string; keepLabel: string; discardLabel: string };
	busy?: boolean;
	className?: string;
}) {
	const titleId = useId();
	const descriptionId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const keepRef = useRef<HTMLButtonElement>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const lastField = useRef<HTMLElement | null>(null);
	const scrollPosition = useRef(0);
	const content = useRef<HTMLDivElement>(null);
	const [confirmClose, setConfirmClose] = useState<() => void>();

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
		if (confirmClose) {
			keepRef.current?.focus();
		} else if (lastField.current?.isConnected && !lastField.current.closest('[hidden]')) {
			lastField.current.focus({ preventScroll: true });
			if (content.current) content.current.scrollTop = scrollPosition.current;
		}
	}, [confirmClose]);

	function keepEditing() {
		setConfirmClose(undefined);
		if (!lastField.current?.isConnected) closeRef.current?.focus();
	}

	function requestClose(close = onClose) {
		if (busy) return;
		if (confirmClose) keepEditing();
		else if (discard) {
			scrollPosition.current = content.current?.scrollTop ?? 0;
			setConfirmClose(() => close);
		}
		else close();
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
			<Button ref={closeRef} type="button" size="icon" variant="ghost" aria-label={closeLabel} disabled={busy} onClick={() => requestClose()}>
				<X aria-hidden="true"/>
			</Button>
		</header>
		<div className="scholark-modal-content" ref={content} onFocusCapture={(event) => {
			if (event.target.closest('dialog') === dialogRef.current && event.target.matches('input, textarea, select')) {
				lastField.current = event.target;
			}
		}}>
			<div hidden={Boolean(confirmClose)}>{typeof children === 'function' ? children(requestClose) : children}</div>
			{confirmClose && discard && <section>
				<p role="alert">{discard.message}</p>
				<div className="scholark-modal-actions">
					<Button ref={keepRef} type="button" variant="outline" onClick={keepEditing}>{discard.keepLabel}</Button>
					<Button type="button" onClick={() => {
						setConfirmClose(undefined);
						confirmClose();
					}}>{discard.discardLabel}</Button>
				</div>
			</section>}
		</div>
	</dialog>;
}
