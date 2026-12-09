import { App } from "@octokit/app";

export type InstallationOctokit = Awaited<ReturnType<App["getInstallationOctokit"]>>;

export function createGithubApp(appId: string, privateKey: string): App {
  return new App({ appId, privateKey });
}

/** Narrow an unknown error to an Octokit RequestError-like shape. */
export function httpStatusOf(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err && typeof err.status === "number") return err.status;
  return undefined;
}
