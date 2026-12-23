import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { educationDirectoryTitles, useEducationNavigation } from '../lib/education-navigation';

export function EducationDirectoryHeading({ path, children }: {
	path: keyof typeof educationDirectoryTitles;
	children: ReactNode;
}) {
	const { ancestorTo, fromHere } = useEducationNavigation();
	return (
		<header className="page-heading education-directory-heading">
			<h1 id="page-title">{educationDirectoryTitles[path]}</h1>
			<div className="education-directory-tools">
				<nav aria-label="Education directories" className="education-directory-nav">
					{Object.entries(educationDirectoryTitles).map(([destination, label]) => {
						if (destination === path) return <span aria-current="page" key={destination}>{label}</span>;
						const target = ancestorTo(destination, fromHere);
						return <Link key={destination} state={target.state} to={target.path}>{label}</Link>;
					})}
				</nav>
				<div className="institution-heading-actions">{children}</div>
			</div>
		</header>
	);
}
