"use client";

import { useTranslations } from "next-intl";

import {
	type Resource,
	useGetInstructorGameResourcesQuery,
	useGetPublicGameResourcesQuery
} from "./game-documents-api";

export function ResourceList({ resources }: { resources?: Resource[] }) {
	const t = useTranslations("gameDocuments");
	if (!resources?.length) return null;
	const groups = new Map<string, Resource[]>();
	for (const resource of resources) {
		const group = groups.get(resource.group) ?? [];
		group.push(resource);
		groups.set(resource.group, group);
	}
	return (
		<details>
			<summary>{t("resources")}</summary>
			{[...groups].map(([group, entries]) => (
				<section key={group}>
					<h4>{group}</h4>
					<ul>
						{entries.map((resource) => (
							<li key={resource.id}>
								<a href={resource.url} rel="noreferrer" target="_blank">{resource.title}</a>
								{resource.description && <p>{resource.description}</p>}
							</li>
						))}
					</ul>
				</section>
			))}
		</details>
	);
}

export function PublicGameResources({ slug, versionId }: { slug: string; versionId?: string }) {
	const result = useGetPublicGameResourcesQuery({ slug, versionId });
	return <ResourceList resources={result.currentData}/>;
}

export function InstructorGameResources({ listingId }: { listingId: string }) {
	const result = useGetInstructorGameResourcesQuery(listingId);
	return <ResourceList resources={result.currentData}/>;
}
