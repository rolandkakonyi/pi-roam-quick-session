import { plugin } from "@earendil-works/pi-roam/v1";

export const quickSessionPlugin = plugin("rolandk.quickstart");

export const labels = quickSessionPlugin.messages({
	en: {
		sibling: "New session here",
		picker: "New session in project…",
		recent: "Recent projects",
		destinations: "Start in",
		empty: "No matching destinations",
	},
});
