// Pi Roam resolves project folders on the server, not in the browser running the tests.
export async function projectFolder() {
	return process.cwd();
}
