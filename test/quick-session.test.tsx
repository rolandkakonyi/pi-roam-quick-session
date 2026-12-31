import assert from "node:assert/strict";
import { it } from "node:test";
import { defineFacet, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { targetPath } from "@earendil-works/pi-roam/v1/testing";
import { componentPage, type ComponentPage, type ComponentPageOptions } from "@earendil-works/pi-roam/v1/testing/component";
import { componentOf, Components, homePath, navigate, PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor, within } from "@testing-library/dom";
import { type ProjectDestination, projectSource, type ProjectSourceProps } from "pi-roam-quick-session/contract.web";
import { useEffect } from "react";
import { projectFolder } from "./project.node.ts";

function Page() {
	return <PageView current page={usePageView()} />;
}

const by = { kind: "manual" } as const;

async function setRole(page: ComponentPage, workspace: WorkspaceId, role: "viewer" | "editor") {
	await page.things.setRole({ workspace, party: { kind: "person", person: page.person }, role, source: by, by });
}

async function openPage(facets: ComponentPageOptions["facets"] = []) {
	const page = await componentPage({
		builtIns: ["things", "preferences", "mentions", "transcript", "layout", "coding", "commands"],
		components: [componentOf(StartComposer, ({ place }) => <span>Start at {place}</span>, { replaces: true })],
		address: homePath([], CodingApp),
		facets,
	});
	await setRole(page, page.pi, "viewer");
	return page;
}

async function project(page: ComponentPage, name: string, role: "editor" | "viewer" = "editor", workspace = page.pi) {
	const folder = await projectFolder();
	const id = await page.things.makeWorkspace({ kind: Project.name, workspace, name, input: { folder }, by });
	await setRole(page, id, role);
	return id;
}

function session(page: ComponentPage, workspace: WorkspaceId, name: string) {
	return page.things.makeWorkspace({ kind: SessionWorkspace.name, workspace, name, input: {}, by });
}

async function render(page: ComponentPage) {
	page.render(<Page />);
	await page.loaded();
}

it("opens the selected project's composer and follows session creation permissions", async () => {
	const page = await openPage();
	const work = await project(page, "Work");
	await project(page, "Other", "viewer");
	await render(page);
	const start = await page.screen.findByRole("button", { name: "New session: Work" });
	assert.ok(!page.screen.queryByRole("button", { name: "New session: Other" }));
	await page.user.click(start);
	await page.screen.findByText(`Start at ${work}`);
	await setRole(page, work, "viewer");
	await waitFor(() => assert.ok(!page.screen.queryByRole("button", { name: "New session: Work" })));
	assert.deepEqual(page.errors, []);
});

it("starts beside a pinned session or a Global session, only when its parent permits it", async () => {
	const page = await openPage();
	await setRole(page, page.pi, "editor");
	const work = await project(page, "Work");
	await session(page, page.pi, "Loose");
	const pinned = await session(page, work, "Review");
	await page.things.setMark({
		person: page.person, workspace: pinned, row: pinned, mark: "pi.coding.pinned", value: true,
	});
	await render(page);
	const { screen, user } = page;
	const menu = async (name: string) => {
		await user.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
		await page.loaded();
	};
	await menu("Review");
	await user.click(await screen.findByText("New session here"));
	await screen.findByText(`Start at ${work}`);
	await menu("Loose");
	await user.click(await screen.findByText("New session here"));
	await screen.findByText(`Start at ${page.pi}`);
	await setRole(page, work, "viewer");
	await waitFor(() => assert.ok(!screen.queryByRole("button", { name: "New session: Work" })));
	await menu("Review");
	await screen.findByText(/Unpin/);
	assert.ok(!screen.queryByText("New session here"));
	assert.deepEqual(page.errors, []);
});

async function openPicker({ screen, user }: ComponentPage) {
	await user.click(await screen.findByRole("button", { name: "Search Pi" }));
	await user.click(await screen.findByText("New session in project…"));
	return within(await screen.findByRole("listbox"));
}

it("finds permitted projects by path and opens the composer from the command palette", async () => {
	const page = await openPage();
	await setRole(page, page.pi, "editor");
	await project(page, "Hidden", "viewer");
	await project(page, "API");
	const work = await project(page, "Work");
	const api = await project(page, "API", "editor", work);
	await render(page);
	const { screen, user } = page;
	const list = await openPicker(page);
	await list.findByRole("group", { name: "Start in" });
	assert.equal(list.getAllByText("API").length, 2);
	assert.ok(!list.queryByText("Hidden"));
	await user.keyboard("work api");
	assert.equal(list.getAllByRole("option").length, 1);
	await user.keyboard("{Enter}");
	await screen.findByText(`Start at ${api}`);
	const again = await openPicker(page);
	await user.click(await again.findByText("No project"));
	await screen.findByText(`Start at ${page.pi}`);
	assert.deepEqual(page.errors, []);
});

it("ranks the project of an opened session first and removes it when permission changes", async () => {
	const page = await openPage();
	await project(page, "Alpha");
	const work = await project(page, "Work");
	const review = await session(page, work, "Review");
	navigate(targetPath(
		[page.pi, work, review],
		{ kind: "workspace", workspace: review },
		{ kind: "app", app: CodingApp },
	));
	await render(page);
	const list = await openPicker(page);
	await list.findByText("Recent projects");
	assert.deepEqual(list.getAllByRole("option").map((row) => row.textContent), ["Work", "Alpha"]);
	await setRole(page, work, "viewer");
	await waitFor(() => assert.ok(!list.queryByText("Work")));
	assert.ok(!list.queryByText("Recent projects"));
	assert.deepEqual(page.errors, []);
});

it("shows the last five distinct projects, then the rest alphabetically", async () => {
	const page = await openPage();
	const projects = new Map<string, WorkspaceId>();
	for (const name of ["Zulu", "Beta", "Echo", "Delta", "Alpha", "Foxtrot", "Charlie"]) {
		projects.set(name, await project(page, name));
	}
	await render(page);
	for (const name of ["Zulu", "Beta", "Echo", "Delta", "Alpha", "Foxtrot", "Echo"]) {
		await page.user.click(await page.screen.findByRole("button", { name: `New session: ${name}` }));
		await page.screen.findByText(`Start at ${projects.get(name)}`);
	}
	const list = await openPicker(page);
	const group = async (name: string) => {
		const rows = within(await list.findByRole("group", { name }));
		return rows.getAllByRole("option").map((row) => row.textContent);
	};
	assert.deepEqual(await group("Recent projects"), ["Echo", "Foxtrot", "Alpha", "Delta", "Beta"]);
	assert.deepEqual(await group("Start in"), ["Charlie", "Zulu"]);
	await page.user.keyboard("xyzzy");
	await list.findByText("No matching destinations");
	assert.equal(list.queryAllByRole("option").length, 0);
	assert.deepEqual(page.errors, []);
});

function source(id: string, component: (props: ProjectSourceProps) => null) {
	const facet = defineFacet((_, self) => self.contribute(Components, [componentOf(projectSource(id), component)]));
	return { name: `checkout-${id}`, facet };
}

it("mounts a live source only in the picker and skips offline destinations", async () => {
	let opened = 0;
	let reportRows: ((rows: readonly ProjectDestination[]) => void) | undefined;
	const page = await openPage([
		source("demo.north", ({ report }) => {
			useEffect(() => {
				reportRows = report;
				report([{ ...destination, disabled: true }]);
				return () => {
					reportRows = undefined;
				};
			}, [report]);
			return null;
		}),
	]);
	const work = await project(page, "Work");
	const destination = { id: work, name: "Work", hint: "North Pi", open: () => opened++ };
	await render(page);
	await page.screen.findByRole("button", { name: "New session: Work" });
	assert.equal(typeof reportRows, "undefined");
	const list = await openPicker(page);
	await list.findByText("North Pi");
	assert.equal(list.getAllByText("Work").length, 2);
	const initialReport = reportRows;
	await page.user.keyboard("north work{Enter}");
	assert.equal(list.getAllByRole("option").length, 1);
	assert.equal(opened, 0);
	assert.ok(reportRows);
	reportRows([]);
	await list.findByText("No matching destinations");
	reportRows([destination]);
	await list.findByText("North Pi");
	assert.equal(reportRows, initialReport);
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.equal(reportRows, undefined));
	assert.equal(opened, 1);
	assert.deepEqual(page.errors, []);
});

it("shares five distinct recent picks across sources even with matching project IDs", async () => {
	const picked: string[] = [];
	const pick = (name: string) => () => {
		picked.push(name);
	};
	const sources = ["North", "South"].map((hint) =>
		source(`demo.${hint.toLowerCase()}`, ({ report }) => {
			useEffect(() => {
				report([
					{ id: work, name: "Work", hint, open: pick(hint) },
					{ id: "", name: "Global", hint, open: pick(`${hint} Global`) },
				]);
			}, [report]);
			return null;
		}),
	);
	const page = await openPage(sources);
	const old = await project(page, "Old");
	const work = await project(page, "Work");
	await render(page);
	for (const [name, id] of [["Old", old], ["Work", work]]) {
		await page.user.click(await page.screen.findByRole("button", { name: `New session: ${name}` }));
		await page.screen.findByText(`Start at ${id}`);
	}
	for (const name of ["Work North", "Work South", "Global North", "Global South", "Work North"]) {
		const list = await openPicker(page);
		await page.user.click(await list.findByRole("option", { name }));
	}
	assert.deepEqual(picked, ["North", "South", "North Global", "South Global", "North"]);
	const list = await openPicker(page);
	const recent = within(await list.findByRole("group", { name: "Recent projects" }));
	assert.deepEqual(recent.getAllByRole("option").map((row) => row.textContent), [
		"WorkNorth", "GlobalSouth", "GlobalNorth", "WorkSouth", "Work",
	]);
	const rest = within(list.getByRole("group", { name: "Start in" }));
	assert.equal(rest.getByRole("option").textContent, "Old");
	assert.deepEqual(page.errors, []);
});
