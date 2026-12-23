import { arr, compareNames, Pi, PI_WORKSPACE, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages, Project } from "@earendil-works/pi-roam/v1/coding";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	FolderIcon,
	MakeElsewhere,
	plugin,
	useCommand,
	useKindIcon,
	useMe,
	useMessages,
	useNames,
	usePageSlot,
	usePageView,
	useRegistry,
	useRolePlaces,
} from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import { useEffect } from "react";
import { labels, quickSessionPlugin } from "./plugin.ts";

const web = plugin(quickSessionPlugin.name);

export const pickProject = {
	id: web.id("pick-project"),
	title: labels.message("picker"),
	icon: FolderIcon,
};

const recentProjects = web.pageSlot<WorkspaceId[]>("recent-projects", {
	initial: [],
	stored: { version: 1, schema: arr(WorkspaceId) },
});

export function ProjectCommand() {
	const start = useRegistry(MakeElsewhere)?.get(SessionWorkspace.name);
	useCommand(pickProject, start ? () => ({ page: <ProjectPicker open={start.open} /> }) : undefined);

	useRecentProject();
	return null;
}

function useRecentProject() {
	const page = usePageView();
	const path = page.kind === "app" || page.kind === "target" ? page.path : [];
	const place = path.at(-1)?.kind === SessionWorkspace.name ? path.at(-2) : path.at(-1);
	// Coding's start screen has no session in the path yet. Resolve its preset against live destinations.
	const starting = page.kind === "app" && page.app.id === CodingApp && page.piece[0] === "~new";
	const destination = starting ? page.piece[1] : place?.workspace;
	const places = useRolePlaces(PI_WORKSPACE, { makes: SessionWorkspace });
	const project =
		places.kind === "ready"
			? places.rows.find((row) => row.workspace === destination && row.kind === Project.name)?.workspace
			: undefined;
	const signedIn = useMe()?.kind === "person";
	const [, remember] = usePageSlot(recentProjects);
	useEffect(() => {
		// Wait for the person's stored list before writing the first visit on a fresh page.
		if (signedIn && project) remember((ids) => [project, ...ids.filter((id) => id !== project)].slice(0, 5));
	}, [signedIn, project, remember]);
}

function ProjectPicker({ open }: { readonly open: (workspace: WorkspaceId) => void }) {
	const places = useRolePlaces(PI_WORKSPACE, { makes: SessionWorkspace });
	const [recent] = usePageSlot(recentProjects);
	const query = useCommandMenuQuery().trim();
	const { t } = useMessages(messages);
	const names = useNames();
	const iconOf = useKindIcon();
	if (places.kind === "loading") return null;
	if (places.kind !== "ready") {
		const title = places.kind === "failed" ? messages.message("errorText", places.error) : messages.message("notAvailable");
		return <CommandGroup title={title}>{null}</CommandGroup>;
	}

	const choices = places.rows
		.filter(({ kind }) => kind === Project.name || kind === Pi.name)
		.map(({ workspace, kind, name, path }) => {
			const global = kind === Pi.name;
			const title = global ? t("noProject") : name;
			const hint = global ? names.place(kind, name) : path.slice(1, -1).map((part) => part.name).join(" › ");
			const score = Math.max(rankLabel(query, title), hint ? rankLabel(query, `${hint} ${title}`) : 0);
			return { workspace, kind, name: title, hint, score, position: recent.indexOf(workspace) };
		})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score || compareNames(a, b));
	if (!choices.length) return <CommandGroup title={labels.message("empty")}>{null}</CommandGroup>;

	const recentChoices = query
		? []
		: choices.filter((item) => item.position >= 0).sort((a, b) => a.position - b.position);
	const rest = query ? choices : choices.filter((item) => item.position < 0);
	function item({ workspace, name, hint, kind }: (typeof choices)[number]) {
		return (
			<CommandItem
				key={workspace}
				title={name}
				hint={hint || undefined}
				icon={iconOf(kind)}
				onPick={() => open(workspace)}
			/>
		);
	}
	return (
		<>
			{recentChoices.length > 0 && (
				<CommandGroup title={labels.message("recent")}>{recentChoices.map(item)}</CommandGroup>
			)}
			{rest.length > 0 && <CommandGroup title={labels.message("destinations")}>{rest.map(item)}</CommandGroup>}
		</>
	);
}
