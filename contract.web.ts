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

const sourceKey = "quick-session-projects-v1";

// Components is always served, even when Quick session is disabled or predates project sources.
export function projectSource(pluginName: string) {
	return plugin(pluginName).component<ProjectSourceProps>(sourceKey);
}

// The registry contributor can be a checkout's folder name. The token carries the stable plugin ID.
export function projectSourceOf(id: string) {
	const suffix = "." + sourceKey;
	return id.endsWith(suffix) ? projectSource(id.slice(0, -suffix.length)) : undefined;
}
