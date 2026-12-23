import assert from "node:assert/strict";
import { it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT as context, defineFacet, Pi } from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ids, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns, type PageStandIns, type PageStandInsOptions } from "@earendil-works/pi-roam/v1/testing/page";
import { componentOf, Components, homePath, PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor, within } from "@testing-library/dom";
import { type ProjectDestination, projectSource, type ProjectSourceProps } from "pi-roam-quick-session/contract.web";
import { useEffect } from "react";
import quickSession from "../web.tsx";

function Page() {
	return <PageView current page={usePageView()} />;
}

const global = ids.workspace("pi");
const root = { workspace: global, kind: Pi.name, name: "Global", role: "editor" } as const;
const work = ids.workspace("work");
const makes = [SessionWorkspace.name];

async function openPage(test: TestContext, options: PageStandInsOptions) {
	const page = await pageStandIns(
		{
			builtIns: ["things", "preferences", "mentions", "transcript", "layout", "coding", "commands"],
			components: [componentOf(StartComposer, ({ place }) => <span>Start at {place}</span>, { replaces: true })],
			address: homePath([], CodingApp),
			...options,
			facets: [{ name: "rolandk.quickstart", facet: quickSession }, ...(options.facets ?? [])],
		},
		context,
	);
	test.after(() => page.close(context));
	page.render(<Page />);
	return page;
}

it("opens the selected project's composer and follows session creation permissions", async (test) => {
	const page = await openPage(test, {
		tree: {
			...root,
			children: [
				{ workspace: work, kind: Project.name, name: "Work", makes },
				{ workspace: ids.workspace("other"), kind: Project.name, name: "Other" },
			],
		},
	});
	const start = await page.screen.findByRole("button", { name: "New session: Work" });
	assert.equal(page.screen.queryByRole("button", { name: "New session: Other" }), null);
	await page.user.click(start);
	await page.screen.findByText(`Start at ${work}`);
	page.behavior.setMakes(work, []);
	await waitFor(() => assert.ok(!page.screen.queryByRole("button", { name: "New session: Work" })));
	assert.deepEqual(page.errors, []);
});

it("starts beside a pinned session or a Global session, only when its parent permits it", async (test) => {
	const pinned = ids.workspace("pinned");
	const page = await openPage(test, {
		tree: {
			...root,
			makes,
			children: [
				{ workspace: ids.workspace("loose"), kind: SessionWorkspace.name, name: "Loose" },
				{
					workspace: work,
					kind: Project.name,
					name: "Work",
					makes,
					children: [
						{ workspace: pinned, kind: SessionWorkspace.name, name: "Review", marks: { "pi.coding.pinned": true } },
					],
				},
			],
		},
		selections: [{ selection: { name: "pi.coding.pinned-sessions" }, workspace: global, rows: [pinned] }],
	});
	const { screen, user } = page;
	const menu = async (name: string) => user.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
	await menu("Review");
	await user.click(await screen.findByText("New session here"));
	await screen.findByText(`Start at ${work}`);
	await menu("Loose");
	await user.click(await screen.findByText("New session here"));
	await screen.findByText(`Start at ${global}`);
	page.behavior.setMakes(work, []);
	await waitFor(() => assert.ok(!screen.queryByRole("button", { name: "New session: Work" })));
	await menu("Review");
	await screen.findByText(/Unpin/);
	assert.ok(!screen.queryByText("New session here"));
	assert.deepEqual(page.errors, []);
});

async function openPicker({ screen, user }: PageStandIns) {
	await user.click(await screen.findByRole("button", { name: "Search Pi" }));
	await user.click(await screen.findByText("New session in project…"));
	return within(await screen.findByRole("listbox"));
}

it("finds permitted projects by path and opens the composer from the command palette", async (test) => {
	const api = ids.workspace("api");
	const page = await openPage(test, {
		tree: {
			...root,
			makes,
			children: [
				{ workspace: ids.workspace("hidden"), kind: Project.name, name: "Hidden" },
				{ workspace: ids.workspace("other"), kind: Project.name, name: "API", makes },
				{
					workspace: work, kind: Project.name, name: "Work", makes,
					children: [{ workspace: api, kind: Project.name, name: "API", makes }],
				},
			],
		},
	});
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
	await screen.findByText(`Start at ${global}`);
	assert.deepEqual(page.errors, []);
});

it("ranks the project of an opened session first and removes it when permission changes", async (test) => {
	const session = ids.workspace("review");
	const page = await openPage(test, {
		tree: {
			...root,
			children: [
				{ workspace: ids.workspace("alpha"), kind: Project.name, name: "Alpha", makes },
				{
					workspace: work, kind: Project.name, name: "Work", makes,
					children: [{ workspace: session, kind: SessionWorkspace.name, name: "Review" }],
				},
			],
		},
		address: targetPath(
			[global, work, session],
			{ kind: "workspace", workspace: session },
			{ kind: "app", app: CodingApp },
		),
	});
	const list = await openPicker(page);
	await list.findByText("Recent projects");
	assert.deepEqual(list.getAllByRole("option").map((row) => row.textContent), ["Work", "Alpha"]);
	page.behavior.setMakes(work, []);
	await waitFor(() => assert.ok(!list.queryByText("Work")));
	assert.ok(!list.queryByText("Recent projects"));
	assert.deepEqual(page.errors, []);
});

it("shows the last five distinct projects, then the rest alphabetically", async (test) => {
	const projects = ["Zulu", "Beta", "Echo", "Delta", "Alpha", "Foxtrot", "Charlie"].map((name) => ({
		workspace: ids.workspace(name),
		kind: Project.name,
		name,
		makes,
	}));
	const page = await openPage(test, { tree: { ...root, children: projects } });
	for (const name of ["Zulu", "Beta", "Echo", "Delta", "Alpha", "Foxtrot", "Echo"]) {
		await page.user.click(await page.screen.findByRole("button", { name: `New session: ${name}` }));
		await page.screen.findByText(`Start at ${ids.workspace(name)}`);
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

it("mounts a live source only in the picker and skips offline destinations", async (test) => {
	const open = test.mock.fn();
	const destination = { id: work, name: "Work", hint: "North Pi", open };
	let reportRows: ((rows: readonly ProjectDestination[]) => void) | undefined;
	const page = await openPage(test, {
		tree: { ...root, children: [{ workspace: work, kind: Project.name, name: "Work", makes }] },
		facets: [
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
		],
	});
	await page.screen.findByRole("button", { name: "New session: Work" });
	assert.equal(typeof reportRows, "undefined");
	const list = await openPicker(page);
	await list.findByText("North Pi");
	assert.equal(list.getAllByText("Work").length, 2);
	const initialReport = reportRows;
	await page.user.keyboard("north work{Enter}");
	assert.equal(list.getAllByRole("option").length, 1);
	assert.equal(open.mock.callCount(), 0);
	assert.ok(reportRows);
	reportRows([]);
	await list.findByText("No matching destinations");
	reportRows([destination]);
	await list.findByText("North Pi");
	assert.equal(reportRows, initialReport);
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.equal(reportRows, undefined));
	assert.equal(open.mock.callCount(), 1);
	assert.deepEqual(page.errors, []);
});

it("shares five distinct recent picks across sources even with matching project IDs", async (test) => {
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
	const page = await openPage(test, {
		tree: {
			...root,
			children: [
				{ workspace: ids.workspace("old"), kind: Project.name, name: "Old", makes },
				{ workspace: work, kind: Project.name, name: "Work", makes },
			],
		},
		facets: sources,
	});
	for (const name of ["Old", "Work"]) {
		await page.user.click(await page.screen.findByRole("button", { name: `New session: ${name}` }));
		await page.screen.findByText(`Start at ${ids.workspace(name.toLowerCase())}`);
	}
	for (const name of ["WorkNorth", "WorkSouth", "GlobalNorth", "GlobalSouth", "WorkNorth"]) {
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
