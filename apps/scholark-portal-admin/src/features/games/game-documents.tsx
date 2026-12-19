import { Button } from '@repo/ui/button';
import {
type FormEvent,
useEffect,
useState
} from 'react';

import { adminDocumentRequest,type AdminGameProfile } from '../../lib/admin-api';

type Resource = {
	id?: string;
	gameVersionId?: string;
	title: string;
	description?: string;
	group: string;
	type: 'document' | 'video' | 'link';
	audience: 'public' | 'license_holder' | 'instructor';
	url: string;
	sortOrder: number;
	publishedAt?: string;
};

type Agreement = { id?: string; title: string; version: string; documentUrl: string; publishedAt?: string };
const emptyResource: Resource = { title: '', group: 'Resources', url: '', type: 'document', audience: 'license_holder', sortOrder: 0 };
const emptyAgreement: Agreement = { title: 'End User License Agreement', version: '', documentUrl: '' };

function errorMessage(error: unknown) {
	return error instanceof Error ? error.message : 'The document request failed.';
}

export function GameResources({ game }: { game: AdminGameProfile }) {
	const path = `games/${game.id}/resources`;
	const [list, setList] = useState<Resource[]>();
	const [draft, setDraft] = useState<Resource>();
	const [published, setPublished] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		void adminDocumentRequest<Resource[]>(path, 'GET', undefined, controller.signal).then(setList).catch((cause) => {
			if (!controller.signal.aborted) setError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path]);

	function edit(resource: Resource) {
		setDraft(resource);
		setPublished(Boolean(resource.publishedAt));
		setError(undefined);
	}

	async function save(event: FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setBusy(true);
		setError(undefined);
		try {
			const { id, title, group, url, type, audience, sortOrder, description, gameVersionId } = draft;
			const resource = await adminDocumentRequest<Resource>(id ? `${path}/${id}` : path, id ? 'PUT' : 'POST',
				{ title, group, url, type, audience, sortOrder, description, gameVersionId: gameVersionId || null, published });
			setList((current) => [...(current ?? []).filter(({ id }) => id !== resource.id), resource]
				.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title)));
			setDraft(undefined);
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	return <section className="detail-section">
		<div className="institution-related-heading"><h2>Game resources</h2><Button disabled={busy || !list} onClick={() => edit(emptyResource)} size="sm" type="button">Add resource</Button></div>
		{error && <p role="alert">{error}</p>}
		{list?.length === 0 && <p>No resources.</p>}
		{Boolean(list?.length) && <ul className="related-record-list">{list?.map((resource) => <li key={resource.id}>
			<a href={resource.url} rel="noreferrer" target="_blank">{resource.title}</a>
			<small>{resource.group} · {resource.publishedAt ? 'Published' : 'Draft'} · {resource.audience.replace('_', ' ')}</small>
			<Button disabled={busy} onClick={() => edit(resource)} size="sm" type="button" variant="outline">Edit</Button>
		</li>)}</ul>}
		{draft && <form className="institution-form" onSubmit={(event) => void save(event)}>
			<fieldset disabled={busy} className="institution-form-fields">
				<label>Title<input maxLength={200} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label>
				<label>Group<input maxLength={160} required value={draft.group} onChange={(event) => setDraft({ ...draft, group: event.target.value })}/></label>
				<label>URL<input maxLength={2048} required type="url" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })}/></label>
				<label>Version<select value={draft.gameVersionId ?? ''} onChange={(event) => setDraft({ ...draft, gameVersionId: event.target.value })}>
					<option value="">All versions</option>{game.versionList.map((version) => <option key={version.id} value={version.id}>{version.publisherVersion}</option>)}
				</select></label>
				<label>Type<select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as Resource['type'] })}>
					<option value="document">Document</option><option value="video">Video</option><option value="link">Link</option>
				</select></label>
				<label>Audience<select value={draft.audience} onChange={(event) => setDraft({ ...draft, audience: event.target.value as Resource['audience'] })}>
					<option value="license_holder">License holders</option><option value="instructor">Assigned instructors</option><option value="public">Public</option>
				</select></label>
				<label>Display order<input min={0} required type="number" value={draft.sortOrder} onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value) })}/></label>
				<label>Description<textarea maxLength={4000} value={draft.description ?? ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })}/></label>
				<label><input checked={published} onChange={(event) => setPublished(event.target.checked)} type="checkbox"/>Published</label>
			</fieldset>
			<div className="institution-form-actions"><Button disabled={busy} type="submit">Save resource</Button><Button disabled={busy} onClick={() => setDraft(undefined)} type="button" variant="outline">Cancel</Button></div>
		</form>}
	</section>;
}

export function PublisherAgreements({ publisherId }: { publisherId: string }) {
	const path = `publishers/${publisherId}/agreements`;
	const [list, setList] = useState<Agreement[]>();
	const [draft, setDraft] = useState<Agreement>();
	const [published, setPublished] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		void adminDocumentRequest<Agreement[]>(path, 'GET', undefined, controller.signal).then(setList).catch((cause) => {
			if (!controller.signal.aborted) setError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path]);

	function edit(agreement: Agreement) {
		setError(undefined);
		setPublished(false);
		setDraft(agreement);
	}

	async function save(event: FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setBusy(true);
		setError(undefined);
		try {
			const { title, version, documentUrl, id } = draft;
			const agreement = await adminDocumentRequest<Agreement>(id ? `${path}/${id}` : path, id ? 'PUT' : 'POST',
				{ title, version, documentUrl, published });
			setList((current) => [...(current ?? []).filter(({ id }) => id !== agreement.id), agreement]);
			setDraft(undefined);
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	return <section className="detail-section">
		<div className="institution-related-heading"><h2>End user license agreements</h2><Button disabled={busy || !list} onClick={() => edit(emptyAgreement)} size="sm" type="button">Add revision</Button></div>
		{error && <p role="alert">{error}</p>}
		{list?.length === 0 && <p>No agreements.</p>}
		{Boolean(list?.length) && <ul className="related-record-list">{list?.map((agreement) => <li key={agreement.id}>
			<a href={agreement.documentUrl} rel="noreferrer" target="_blank">{agreement.title}</a>
			<small>{agreement.version} · {agreement.publishedAt ? 'Published' : 'Draft'}</small>
			{!agreement.publishedAt && <Button disabled={busy} onClick={() => edit(agreement)} size="sm" type="button" variant="outline">Edit</Button>}
		</li>)}</ul>}
		{draft && <form className="institution-form" onSubmit={(event) => void save(event)}>
			<fieldset disabled={busy} className="institution-form-fields">
				<label>Title<input maxLength={200} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label>
				<label>Revision<input maxLength={120} required value={draft.version} onChange={(event) => setDraft({ ...draft, version: event.target.value })}/></label>
				<label>Permanent document URL<input maxLength={2048} required type="url" value={draft.documentUrl} onChange={(event) => setDraft({ ...draft, documentUrl: event.target.value })}/></label>
				<label><input checked={published} onChange={(event) => setPublished(event.target.checked)} type="checkbox"/>Publish this revision and lock its details</label>
			</fieldset>
			<div className="institution-form-actions"><Button disabled={busy} type="submit">Save agreement</Button><Button disabled={busy} onClick={() => setDraft(undefined)} type="button" variant="outline">Cancel</Button></div>
		</form>}
	</section>;
}

export function GameVersionAgreement({ game, versionId }: { game: AdminGameProfile; versionId: string }) {
	const path = `games/${game.id}/versions/${versionId}/agreement`;
	const publisherPath = `publishers/${game.publisher.id}/agreements`;
	const [list, setList] = useState<Agreement[]>();
	const [saved, setSaved] = useState('');
	const [selected, setSelected] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		void Promise.all([
			adminDocumentRequest<Agreement[]>(publisherPath, 'GET', undefined, controller.signal),
			adminDocumentRequest<{ revisionId: string | null }>(path, 'GET', undefined, controller.signal),
		]).then(([agreements, assignment]) => {
			setList(agreements.filter((agreement) => agreement.publishedAt));
			setSaved(assignment.revisionId ?? '');
			setSelected(assignment.revisionId ?? '');
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path, publisherPath]);

	async function save(event: FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(undefined);
		try {
			const result = await adminDocumentRequest<{ revisionId: string | null }>(path, 'PUT', { revisionId: selected || null });
			setSaved(result.revisionId ?? '');
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	return <form className="institution-form" onSubmit={(event) => void save(event)}>
		<label>License agreement<select disabled={!list || busy} value={selected} onChange={(event) => setSelected(event.target.value)}>
			<option value="">No agreement required</option>
			{list?.map((agreement) => <option key={agreement.id} value={agreement.id}>{agreement.title} · {agreement.version}</option>)}
		</select></label>
		<Button disabled={!list || busy || selected === saved} size="sm" type="submit" variant="outline">Save agreement assignment</Button>
		{error && <p role="alert">{error}</p>}
	</form>;
}
