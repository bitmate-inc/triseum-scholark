import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { educationDirectoryTitles, useEducationNavigation } from '../lib/education-navigation';

export function EducationDirectoryHeading({ path, children }: {
	path: keyof typeof educationDirectoryTitles;
	children: ReactNode;
}) {
	const { ancestorTo, currentReturnState, fromHere } = useEducationNavigation();
	const navigate = useNavigate();
	return (
		<header className="page-heading education-directory-heading">
			<h1 id="page-title">{educationDirectoryTitles[path]}</h1>
			<div className="education-directory-tools">
				<nav aria-label="Education directories" className="education-directory-nav">
					{Object.entries(educationDirectoryTitles).map(([destination, label]) => {
						if (destination === path) return <span aria-current="page" key={destination}>{label}</span>;
						const target = ancestorTo(destination, fromHere);
						return <Link key={destination} state={target.state} to={target.path} onClick={(event) => {
							if (target.state !== fromHere || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
							const current = currentReturnState();
							if (current.educationBack.path === fromHere.educationBack.path) return;
							event.preventDefault();
							navigate(target.path, { state: current });
						}}>{label}</Link>;
					})}
				</nav>
				<div className="institution-heading-actions">{children}</div>
			</div>
		</header>
	);
}
