import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	Check,
	Copy,
	TicketCheck
} from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { createAdminAcquisitionCodes } from '../../lib/admin-api';

export function toDateInput(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getDefaultExpiryDate(): string {
	const date = new Date();
	date.setFullYear(date.getFullYear() + 1);
	return toDateInput(date);
}

export function GeneratedAcquisitionCodes({ codeList }: { codeList: string[] }) {
	const [isCopied, setCopied] = useState(false);
	const [copyError, setCopyError] = useState(false);
	const isSingleCode = codeList.length === 1;

	async function copyCodes() {
		setCopyError(false);
		try {
			await navigator.clipboard.writeText(codeList.join('\n'));
			setCopied(true);
		} catch {
			setCopied(false);
			setCopyError(true);
		}
	}

	return (
		<section aria-label="Generated acquisition codes" className="detail-section acquisition-generated-panel">
			<div className="acquisition-generated-heading">
				<div><h2>{isSingleCode ? 'Acquisition code generated' : `${codeList.length} codes generated`}</h2><p>{isSingleCode ? 'Copy this code now to share it.' : 'Copy these codes now and share them with eligible users.'}</p></div>
				<Button onClick={copyCodes} size="sm" type="button" variant="outline">{isCopied ? <Check size={14}/> : <Copy size={14}/>} {isCopied ? 'Copied' : isSingleCode ? 'Copy code' : 'Copy codes'}</Button>
			</div>
			<ul>{codeList.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
			{copyError && <p role="alert">Clipboard access failed. Select and copy the code directly.</p>}
		</section>
	);
}

export function GenerateListingAcquisitionCode({ sectionGameListingId, onGenerated }: { sectionGameListingId: string; onGenerated?: () => Promise<void> }) {
	const [expiresAt, setExpiresAt] = useState(getDefaultExpiryDate);
	const [isSaving, setSaving] = useState(false);
	const [error, setError] = useState<string>();
	const [code, setCode] = useState<string>();

	async function generate(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSaving) return;
		setSaving(true);
		setError(undefined);
		try {
			const result = await createAdminAcquisitionCodes({
				sectionGameListingId,
				quantity: 1,
				expiresAt: new Date(`${expiresAt}T23:59:59.999`).toISOString(),
			});
			setCode(result.codeList[0]);
			await onGenerated?.();
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'The acquisition code could not be created.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<>
			<form className="institution-form acquisition-code-form" onSubmit={generate}>
				<div className="institution-form-fields">
					<label>Valid through<input min={toDateInput(new Date())} onChange={(event) => setExpiresAt(event.target.value)} required type="date" value={expiresAt}/></label>
				</div>
				{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} size="sm" type="submit"><TicketCheck size={14}/>{isSaving ? 'Generating...' : 'Generate one code'}</Button>
				</div>
			</form>
			{code && <GeneratedAcquisitionCodes codeList={[code]} key={code}/>}
		</>
	);
}
