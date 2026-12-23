import { IconButton } from "@earendil-works/elanor-react";
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { messages, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { AddIcon, MakeElsewhere, useMessages, useRegistry, useWatch, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, type RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import styles from "./quick-session.module.css";

export default defineFacet((_host, self) => {
	self.contribute(CodingRailRows, [{ kind: Project.name, line: NewSession }]);
});

const NO_READ = [] as const;

function NewSession({ row }: { readonly row: RailRow }) {
	const { t } = useMessages(messages);
	const place = useWorkspace(row.workspace, NO_READ);
	const makes = useWatch(place.kind === "ready" ? place.held.can.present?.makes : undefined);
	const start = useRegistry(MakeElsewhere)?.get(SessionWorkspace.name);
	if (!start || !makes?.includes(SessionWorkspace.name)) return null;

	const label = `${t("newSession")}: ${row.name}`;
	return (
		<IconButton
			aria-label={label}
			className={styles.start}
			density="compact"
			hierarchy="tertiary"
			onClick={() => start.open(row.workspace)}
			title={label}
		>
			<AddIcon />
		</IconButton>
	);
}
