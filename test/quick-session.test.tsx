import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, Pi } from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { componentOf, homePath, PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import quickSession from "../web.tsx";

function Page() {
	return <PageView current page={usePageView()} />;
}

it("opens the selected project's composer and follows session creation permissions", async (test) => {
	const project = ids.workspace("work");
	const page = await pageStandIns(
		{
			tree: {
				workspace: ids.workspace("pi"),
				kind: Pi.name,
				name: "Global",
				children: [
					{ workspace: project, kind: Project.name, name: "Work", makes: [SessionWorkspace.name] },
					{ workspace: ids.workspace("other"), kind: Project.name, name: "Other" },
				],
			},
			builtIns: ["things", "preferences", "mentions", "transcript", "layout", "coding"],
			facets: [{ name: "rolandk.quickstart", facet: quickSession }],
			components: [componentOf(StartComposer, ({ place }) => <span>Start at {place}</span>, { replaces: true })],
			address: homePath([], CodingApp),
		},
		context,
	);
	test.after(() => page.close(context));
	page.render(<Page />);
	const start = await page.screen.findByRole("button", { name: "New session: Work" });
	assert.equal(page.screen.queryByRole("button", { name: "New session: Other" }), null);
	await page.user.click(start);
	await page.screen.findByText(`Start at ${project}`);
	page.behavior.setMakes(project, []);
	await waitFor(() => assert.ok(!page.screen.queryByRole("button", { name: "New session: Work" })));
	assert.deepEqual(page.errors, []);
});
