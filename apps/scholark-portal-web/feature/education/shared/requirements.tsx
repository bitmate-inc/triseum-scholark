import { useFormatter, useTranslations } from "next-intl";

import type { AssignmentRequirements } from "../../catalog/shared/model/education";
import { isCompletionCredit } from "./grading";

export function Requirements({ rule, detailed }: { rule?: AssignmentRequirements; detailed?: boolean }) {
	const t = useTranslations("library");
	const format = useFormatter();
	if (!rule) return <p>{t("noRule")}</p>;
	const credit = isCompletionCredit(rule);
	const rangeList = rule.letterGradeRanges ?? rule.passFailRanges;
	return <div>
		<p>{credit ? t("completeLevels", { count: rule.levelList.length })
			: rule.completionThresholdPercent != null ? t(rule.levelList.length ? "thresholdLevels" : "thresholdRule", { percent: rule.completionThresholdPercent })
				: rule.method === "completion_points" ? t("pointRule", { total: rule.scoreMaximum })
					: t("gradePointsMaximum", { total: rule.scoreMaximum })}</p>
		{detailed && rule.levelList.length > 0 && <ul>{rule.levelList.map(({ label, points, sectionIndex }) => <li key={sectionIndex}>
			{label}{points != null && !credit ? ` · ${format.number(points)}` : ""}
		</li>)}</ul>}
		{detailed && !credit && rangeList && rangeList.length > 0 && <p>{rangeList.map(({ minimum, maximum, value }) =>
			`${format.number(minimum)}–${format.number(maximum)} · ${value === "pass" || value === "fail" ? t(value) : value}`
		).join(" / ")}</p>}
	</div>;
}
