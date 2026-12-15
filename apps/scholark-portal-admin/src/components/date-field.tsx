import { useId } from 'react';

const endDateOffsets = [30, 90, 180, 365];

type DateFieldProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: 'date' | 'datetime-local';
	timeZone?: 'utc' | 'local';
	ariaLabel?: string;
	className?: string;
	help?: string;
	min?: string;
	required?: boolean;
	endDate?: boolean;
	strictlyAfterMin?: boolean;
	clearable?: boolean;
	tomorrowMorning?: boolean;
	compact?: boolean;
};

export function DateField({
	label, value, onChange, type = 'datetime-local', timeZone = 'local', ariaLabel,
	className, help, min, required, endDate, strictlyAfterMin, clearable, tomorrowMorning, compact,
}: DateFieldProps) {
	const inputId = useId();
	const helpId = `${inputId}-help`;
	const now = new Date();
	const shortcuts = [
		{ label: type === 'date' ? 'Today' : 'Now', days: 0 },
		...(endDate ? endDateOffsets.map((days) => ({ label: `In ${days} days`, days })) : []),
		...(tomorrowMorning ? [{ label: 'Tomorrow, 9:00 AM', days: 1, hour: 9 }] : []),
	];

	function shortcutValue(base: Date, days: number, hour?: number): string {
		const date = new Date(base.getTime());
		if (timeZone === 'utc') {
			date.setUTCDate(date.getUTCDate() + days);
			if (hour !== undefined) date.setUTCHours(hour, 0, 0, 0);
		} else {
			date.setDate(date.getDate() + days);
			if (hour !== undefined) date.setHours(hour, 0, 0, 0);
			date.setTime(date.getTime() - date.getTimezoneOffset() * 60_000);
		}
		return date.toISOString().slice(0, type === 'date' ? 10 : 16);
	}

	function canUseShortcut(date: string): boolean {
		return !min || (strictlyAfterMin ? date > min : date >= min);
	}

	function applyShortcut(shortcut: (typeof shortcuts)[number]) {
		const nextValue = shortcutValue(new Date(), shortcut.days, shortcut.hour);
		if (canUseShortcut(nextValue)) onChange(nextValue);
	}

	return <div className={className ? `admin-date-field ${className}` : 'admin-date-field'}>
		<label htmlFor={inputId}>{label}
			<input id={inputId} type={type} value={value} min={min} required={required}
				aria-label={ariaLabel} aria-describedby={help ? helpId : undefined}
				onChange={(event) => onChange(event.target.value)}/>
		</label>
		{compact ? <select aria-label={'Shortcuts for ' + (ariaLabel ?? label)} className="admin-date-preset" value="" onChange={(event) => {
			if (event.target.value === 'clear') {
				onChange('');
				return;
			}
			const shortcut = shortcuts.find(({ label }) => label === event.target.value);
			if (shortcut) applyShortcut(shortcut);
		}}>
			<option disabled value="">Quick dates</option>
			{shortcuts.map((shortcut) => <option key={shortcut.label} value={shortcut.label}
				disabled={!canUseShortcut(shortcutValue(now, shortcut.days, shortcut.hour))}>{shortcut.label}</option>)}
			{clearable && <option value="clear" disabled={!value}>Clear</option>}
		</select> : <div aria-label={`Shortcuts for ${ariaLabel ?? label}`} className="admin-date-shortcuts" role="group">
			{shortcuts.map((shortcut) => <button key={shortcut.label} type="button"
				aria-label={`${shortcut.label} for ${ariaLabel ?? label}`}
				disabled={!canUseShortcut(shortcutValue(now, shortcut.days, shortcut.hour))}
				onClick={() => applyShortcut(shortcut)}>{shortcut.label}</button>)}
			{clearable && <button aria-label={`Clear ${ariaLabel ?? label}`} disabled={!value} onClick={() => onChange('')} type="button">Clear</button>}
		</div>}
		{help && <p className="admin-date-help" id={helpId}>{help}</p>}
	</div>;
}
