import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	Check,
	Copy,
	TicketCheck,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';

import { AdminRecordPicker } from '../../components/admin-record-search';
import { DateField } from '../../components/date-field';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	createAdminAcquisitionCodes,
	getAllAdminSectionGameListings,
	type SectionGameListing,
} from '../../lib/admin-api';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';

function toDateInput(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getDefaultExpiryDate(): string {
	const date = new Date();
	date.setFullYear(date.getFullYear() + 1);
	return toDateInput(date);
}

export function CopyAcquisitionCodesButton({ codeList }: { codeList: string[] }) {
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

	return <div className="acquisition-copy">
		<Button onClick={copyCodes} size="sm" type="button" variant="outline">
			{isCopied ? <Check aria-hidden="true" size={14}/> : <Copy aria-hidden="true" size={14}/>}
			{isCopied ? 'Copied' : isSingleCode ? 'Copy code' : 'Copy codes'}
		</Button>
		{copyError && <p role="alert">Clipboard access failed. Select and copy the code directly.</p>}
	</div>;
}

export function GeneratedAcquisitionCodes({ codeList, onDismiss }: { codeList: string[]; onDismiss: () => void }) {
	return <section aria-label="Generated acquisition codes" className="detail-section acquisition-generated-panel">
		<div className="acquisition-generated-heading">
			<h2>{codeList.length === 1 ? 'Acquisition code generated' : `${codeList.length} codes generated`}</h2>
			<div className="institution-heading-actions">
				<CopyAcquisitionCodesButton key={codeList[0]} codeList={codeList}/>
				<Button aria-label="Dismiss generated codes" onClick={onDismiss} size="icon" type="button" variant="ghost"><X aria-hidden="true" size={16}/></Button>
			</div>
		</div>
		<ul>{codeList.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
	</section>;
}

export function AcquisitionCodeGenerationDialog({ initialInstitutionId = '', sectionGameListingId, description, onClose, onGenerated }: {
	initialInstitutionId?: string;
	sectionGameListingId?: string;
	description?: string;
	onClose: () => void;
	onGenerated: (codes: string[]) => void;
}) {
	const single = Boolean(sectionGameListingId);
	const [institution, setInstitution] = useState(initialInstitutionId);
	const [section, setSection] = useState('');
	const [assignment, setAssignment] = useState('');
	const [listingResult, setListingResult] = useState<{ sectionId: string; listings: SectionGameListing[] }>();
	const [listingError, setListingError] = useState<string>();
	const [reload, setReload] = useState(0);
	const [quantity, setQuantity] = useState('10');
	const [expiresAt, setExpiresAt] = useState(getDefaultExpiryDate);
	const [isSaving, setSaving] = useState(false);
	const [error, setError] = useState<string>();
	const listings = listingResult?.sectionId === section ? listingResult.listings : undefined;
	const selectedId = sectionGameListingId ?? assignment;
	const submitHelp = selectedId ? undefined
		: !institution ? 'Choose an institution to continue.'
			: !section ? 'Choose a section to continue.'
				: listingError ? 'Retry loading assignments to continue.'
					: !listings ? 'Loading assignments…'
						: listings.length ? 'Select an assignment to continue.' : 'Choose a section with an institution-funded assignment.';

	useEffect(() => {
		if (single || !section) return;
		const controller = new AbortController();
		void getAllAdminSectionGameListings(controller.signal, undefined, institution, section).then((value) => {
			if (!controller.signal.aborted) {
				setListingResult({ sectionId: section, listings: value.filter((listing) => listing.designatedPayor === 'institution' && !listing.revisionOf) });
			}
		}).catch((cause) => {
			if (!controller.signal.aborted) setListingError(cause instanceof Error ? cause.message : 'Section games could not be loaded.');
		});
		return () => controller.abort();
	}, [institution, reload, section, single]);

	function resetAssignment(nextSection: string) {
		setSection(nextSection);
		setAssignment('');
		setListingResult(undefined);
		setListingError(undefined);
	}

	async function generate(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSaving || !selectedId) return;
		setSaving(true);
		setError(undefined);
		try {
			const result = await createAdminAcquisitionCodes({
				sectionGameListingId: selectedId,
				quantity: single ? 1 : Number(quantity),
				expiresAt: new Date(`${expiresAt}T23:59:59.999`).toISOString(),
			});
			onGenerated(result.codeList);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Acquisition codes could not be generated.');
		} finally {
			setSaving(false);
		}
	}

	return <Modal title={single ? 'Generate acquisition code' : 'Generate acquisition codes'} description={description}
		className="acquisition-editor-modal" closeLabel="Close code generator" busy={isSaving} onClose={onClose}
		discard={institution !== initialInstitutionId || section || quantity !== '10' || expiresAt !== getDefaultExpiryDate() ? { message: 'Discard your code settings?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
		{(requestClose) => <form className="institution-form acquisition-editor-form" onSubmit={(event) => void generate(event)}>
			{!single && <fieldset className="acquisition-editor-group institution-form-fields" disabled={isSaving}>
				<legend>Section game assignment</legend>
				<AdminRecordPicker required clearable emptyLabel="Select an institution" kind="institutions" label="Institution" value={institution}
					onChange={(record) => { setInstitution(record?.id ?? ''); resetAssignment(''); }}/>
				<AdminRecordPicker required clearable disabled={!institution} emptyLabel="Select a section" institutionId={institution} kind="sections" label="Section"
					value={section} onChange={(record) => resetAssignment(record?.id ?? '')}/>
				<label className="institution-form-description"><FormFieldLabel>Assignment</FormFieldLabel><select aria-label="Batch assignment" disabled={!listings?.length} required value={assignment}
					onChange={(event) => setAssignment(event.target.value)}>
					<option value="">{section && !listings && !listingError ? 'Loading assignments…' : 'Select an assignment'}</option>
					{listings?.map((listing) => <option key={listing.id} value={listing.id}>
						{listing.gameTitle} · Version {listing.publisherVersion}{gameVersionSupportSuffix(listing)} · {listing.language}
					</option>)}
				</select></label>
				{listingError ? <div className="acquisition-editor-note" role="alert">{listingError} <Button onClick={() => {
					setListingError(undefined);
					setReload((key) => key + 1);
				}} size="sm" type="button" variant="outline">Try again</Button></div> : <p className="acquisition-editor-note">
					{listings?.length === 0 ? 'This section has no institution-funded assignments.' : 'Codes are available for institution-funded assignments.'}
				</p>}
			</fieldset>}
			<fieldset className="acquisition-editor-group institution-form-fields" disabled={isSaving}>
				<legend>{single ? 'Expiration' : 'Batch settings'}</legend>
				{!single && <label><FormFieldLabel>Number of codes</FormFieldLabel><input max={500} min={1} onChange={(event) => setQuantity(event.target.value)} required type="number" value={quantity}/></label>}
				<DateField className={single ? 'institution-form-description' : undefined} label="Valid through" value={expiresAt} onChange={setExpiresAt}
					type="date" min={toDateInput(new Date())} required endDate/>
			</fieldset>
			<footer className="admin-editor-footer">
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				{submitHelp && <p className="admin-editor-help" id="acquisition-submit-help" role="status">{submitHelp}</p>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={() => requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button aria-describedby={submitHelp ? 'acquisition-submit-help' : undefined} disabled={isSaving || !selectedId} size="sm" type="submit"><TicketCheck aria-hidden="true" size={14}/>
						{isSaving ? 'Generating…' : single ? 'Generate one code' : 'Generate codes'}
					</Button>
				</div>
			</footer>
		</form>}
	</Modal>;
}

export function GenerateListingAcquisitionCode({ sectionGameListingId, description, onGenerated }: {
	sectionGameListingId: string;
	description: string;
	onGenerated?: () => Promise<void>;
}) {
	const [open, setOpen] = useState(false);
	const [codes, setCodes] = useState<string[]>([]);
	const [refreshError, setRefreshError] = useState<string>();

	return <div className="section-listing-code-generator">
		<Button onClick={() => setOpen(true)} size="sm" type="button" variant="outline"><TicketCheck aria-hidden="true" size={14}/> Generate one code</Button>
		{open && <AcquisitionCodeGenerationDialog sectionGameListingId={sectionGameListingId} description={description} onClose={() => setOpen(false)} onGenerated={(result) => {
			setCodes(result);
			setOpen(false);
			setRefreshError(undefined);
			void onGenerated?.().catch(() => setRefreshError('The code was generated. Reload to update the assigned codes list.'));
		}}/>}
		{codes.length > 0 && <GeneratedAcquisitionCodes codeList={codes} onDismiss={() => setCodes([])}/>}
		{refreshError && <p className="acquisition-editor-note" role="status">{refreshError}</p>}
	</div>;
}
