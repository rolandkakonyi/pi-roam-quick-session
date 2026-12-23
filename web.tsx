import { IconButton } from "@earendil-works/elanor-react";
import {
	contribute,
	defineFacet,
	keyedEntries,
	PI_WORKSPACE,
	RolePlaces,
	Translations,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { messages, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	command,
	MakeElsewhere,
	pageHold,
	useMessages,
	useRegistry,
	useWatch,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, CodingRailRows, type RailAction, type RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { ProjectSources } from "./contract.web.ts";
import { labels, quickSessionPlugin as plugin } from "./plugin.ts";
import { pickProject, ProjectCommand } from "./project-picker.tsx";
import styles from "./quick-session.module.css";

export default defineFacet((host, self) => {
	self.contribute(Translations, labels.translations);
	host.serve(ProjectSources, {
		compose(table, { report }) {
			const sources = keyedEntries(table, (source) => ({ [source.id]: source }), report);
			return Array.from(sources.values(), ({ value }) => value);
		},
	});
	command(self, pickProject);
	pageHold(self, ProjectCommand);
	self.contribute(CodingRailRows, [{ kind: Project.name, line: NewSession }]);

	// Rail actions run outside React. Keep one live permission list, not a workspace hold per session.
	contribute(host, plugin.id("siblings"), (scope) => {
		const openers = scope.registry(MakeElsewhere);
		const places = scope.get(RolePlaces, {
			under: PI_WORKSPACE,
			kind: "",
			containers: false,
			makes: SessionWorkspace.name,
			activity: false,
		});
		let allowed = new Set<WorkspaceId>();
		function parentOf(row: RailRow) {
			if (row.kind !== "workspace" || row.workspaceKind !== SessionWorkspace.name) return;
			// Pinned rows have a shorter path, but it still ends with the parent and session.
			const parent = row.path.at(-2);
			if (parent && allowed.has(parent)) return parent;
		}
		const sibling: RailAction = {
			id: plugin.id("sibling"),
			title: labels.message("sibling"),
			icon: AddIcon,
			order: 3,
			appliesTo: (row) => parentOf(row) !== undefined && openers.value.has(SessionWorkspace.name),
			run: async (row) => {
				const parent = parentOf(row);
				if (parent) openers.value.get(SessionWorkspace.name)?.open(parent);
			},
		};
		const actions = scope.writable<readonly RailAction[]>([]);
		scope.on(places.list, ({ value }) => {
			allowed = new Set(value.rows.map((place) => place.workspace));
			actions.set([sibling]);
		});
		scope.contribute(CodingRailActions, actions);
	});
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
