import { Link } from 'react-router-dom';

import { useEducationNavigation } from '../lib/education-navigation';

export function EducationBreadcrumb({ items, current }: {
	items: Array<{ label: string; path: string }>;
	current: string;
}) {
	const { ancestorTo } = useEducationNavigation();
	const directory = ancestorTo('/institutions');

	return <nav aria-label="Education breadcrumb" className="education-breadcrumb">
		<Link state={directory.state} to={directory.path}>Institutions</Link>
		{items.map(({ label, path }) => {
			const target = ancestorTo(path);
			return <span key={path}>
				<span aria-hidden="true" className="breadcrumb-divider">/</span>
				<Link state={target.state} to={target.path}>{label}</Link>
			</span>;
		})}
		<span>
			<span aria-hidden="true" className="breadcrumb-divider">/</span>
			<span aria-current="page">{current}</span>
		</span>
	</nav>;
}
