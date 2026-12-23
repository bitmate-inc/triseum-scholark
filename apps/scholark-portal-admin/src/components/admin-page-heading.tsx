import type { ReactNode } from 'react';

export function AdminPageHeading({ title, description, children }: {
	title: string;
	description?: string;
	children?: ReactNode;
}) {
	return <header className="page-heading admin-page-heading">
		<div><h1 id="page-title">{title}</h1>{description && <p className="page-description">{description}</p>}</div>
		{children && <div className="institution-heading-actions">{children}</div>}
	</header>;
}
