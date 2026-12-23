import { plugin } from "@earendil-works/pi-roam/v1/web";

/** A stable ID within its source. Open the composer, without creating a session. */
export type ProjectDestination = {
	readonly id: string;
	readonly name: string;
	readonly hint: string;
	readonly open: () => void;
	readonly disabled?: boolean;
};

export type ProjectSourceProps = { readonly report: (rows: readonly ProjectDestination[]) => void };

export const sourceKey = "quick-session-projects-v1";

// Components is always served, even when Quick session is disabled or predates project sources.
export function projectSource(pluginName: string) {
	return plugin(pluginName).component<ProjectSourceProps>(sourceKey);
}
