import { plugin } from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";

/** A stable ID within its source. Open the composer, without creating a session. */
export type ProjectDestination = {
	readonly id: string;
	readonly name: string;
	readonly hint: string;
	readonly open: () => void;
	readonly disabled?: boolean;
};

/** Use a plugin-scoped ID. While mounted, report the full current list from an effect. */
export type ProjectSource = {
	readonly id: string;
	readonly component: ComponentType<{ report: (rows: readonly ProjectDestination[]) => void }>;
};

export const ProjectSources = plugin("rolandk.quickstart").registry<ProjectSource, readonly ProjectSource[]>(
	"project-sources",
	{ version: 1 },
);
