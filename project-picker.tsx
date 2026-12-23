import {
	arr,
	compareNames,
	type KindName,
	type MessageData,
	Pi,
	PI_WORKSPACE,
	str,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { CodingApp, messages, Project } from "@earendil-works/pi-roam/v1/coding";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	Components,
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
import { useEffect, useMemo, useState } from "react";
import { type ProjectDestination, projectSource, sourceKey } from "./contract.web.ts";
import { labels, quickSessionPlugin } from "./plugin.ts";

const web = plugin(quickSessionPlugin.name);

export const pickProject = {
	id: web.id("pick-project"),
	title: labels.message("picker"),
	icon: FolderIcon,
};

const recentProjects = web.pageSlot<string[]>("recent-projects", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

function visit(ids: string[], key: string) {
	return [key, ...ids.filter((id) => id !== key)].slice(0, 5);
}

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
		if (signedIn && project) remember((ids) => visit(ids, project));
	}, [signedIn, project, remember]);
}

function ProjectPicker({ open }: { readonly open: (workspace: WorkspaceId) => void }) {
	const places = useRolePlaces(PI_WORKSPACE, { makes: SessionWorkspace });
	const [recent, remember] = usePageSlot(recentProjects);
	const query = useCommandMenuQuery().trim();
	const { t } = useMessages(messages);
	const names = useNames();
	const iconOf = useKindIcon();
	const components = useRegistry(Components);
	const sources = useMemo(() => {
		const rows = [];
		for (const [id, entry] of components ?? []) {
			if (id === `${entry.plugin}.${sourceKey}`) rows.push({ id, component: projectSource(entry.plugin) });
		}
		return rows;
	}, [components]);
	const [reports, setReports] = useState(() => new Map<(typeof sources)[number], readonly ProjectDestination[]>());
	// Neither typing nor receiving a report should rerender a source and trigger another report.
	const readers = useMemo(
		() =>
			sources.map((source) => (
				<source.component
					key={source.id}
					report={(rows) => setReports((previous) => new Map(previous).set(source, rows))}
				/>
			)),
		[sources],
	);

	let notice: MessageData | undefined;
	const destinations = new Map<string, ProjectDestination & { kind: KindName }>();
	if (places.kind === "ready") {
		for (const { workspace, kind, name, path } of places.rows) {
			if (kind !== Project.name && kind !== Pi.name) continue;
			const global = kind === Pi.name;
			destinations.set(workspace, {
				id: workspace,
				kind,
				name: global ? t("noProject") : name,
				hint: global ? names.place(kind, name) : path.slice(1, -1).map((part) => part.name).join(" › "),
				open: () => open(workspace),
			});
		}
	} else if (places.kind !== "loading") {
		notice = places.kind === "failed" ? messages.message("errorText", places.error) : messages.message("notAvailable");
	}
	for (const source of sources) {
		for (const row of reports.get(source) ?? []) {
			// Keep existing local workspace IDs; qualify contributed IDs even when two Pis share a project ID.
			const key = JSON.stringify(["source", source.id, row.id]);
			destinations.set(key, {
				...row,
				kind: Project.name,
				open: () => {
					remember((ids) => visit(ids, key));
					row.open();
				},
			});
		}
	}

	const choices = Array.from(destinations, ([key, destination]) => {
		const { name, hint } = destination;
		const score = Math.max(rankLabel(query, name), hint ? rankLabel(query, `${hint} ${name}`) : 0);
		return { ...destination, key, score, position: recent.indexOf(key) };
	})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score || compareNames(a, b));
	if (places.kind === "ready" && !choices.length) notice = labels.message("empty");

	const recentChoices = query
		? []
		: choices.filter((item) => item.position >= 0).sort((a, b) => a.position - b.position);
	const rest = query ? choices : choices.filter((item) => item.position < 0);
	function item({ key, name, hint, kind, disabled, open }: (typeof choices)[number]) {
		return (
			<CommandItem
				key={key}
				title={name}
				hint={hint || undefined}
				icon={iconOf(kind)}
				disabled={disabled}
				onPick={open}
			/>
		);
	}
	return (
		<>
			{readers}
			{notice && <CommandGroup title={notice}>{null}</CommandGroup>}
			{recentChoices.length > 0 && (
				<CommandGroup title={labels.message("recent")}>{recentChoices.map(item)}</CommandGroup>
			)}
			{rest.length > 0 && <CommandGroup title={labels.message("destinations")}>{rest.map(item)}</CommandGroup>}
		</>
	);
}
