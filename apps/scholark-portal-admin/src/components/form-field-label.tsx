import type { ReactNode } from 'react';

export function FormFieldLabel({ children, required = true }: { children: ReactNode; required?: boolean }) {
	return <span className="admin-field-label">{children}{required && <b aria-hidden="true" className="admin-required-mark"/>}</span>;
}
