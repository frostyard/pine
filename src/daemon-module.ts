// An operator-selected module is trusted daemon code. Session extensions, workspace
// discovery and agent settings never participate in selecting this entry point.
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import type { MergeReadiness } from "./types.ts";
import type { Logger } from "./util.ts";

export class DaemonRequestError extends Error {
	status: number;
	constructor(status: number, message: string) { super(message); this.status = status; }
}

export interface OwnerDecision {
	version: string;
	question: string;
	approve(receipt: string): void;
}

/** Only a plain, authenticated owner chat can invoke this hook. The returned action
 * shares the transaction that records the original message and its visible answer. */
export interface OwnerChat {
	agent: string;
	session: string;
	text: string;
}
export type NotifyBoardItem = (item: number, change: "posted" | "taken" | "settled") => void;
export type PostBoardTask = (agent:string, session:string, text:string, data: Record<string,unknown>) => number;
export interface ChatReports {
	compose(origin: number, instructions: string, evidence: string, signal: AbortSignal): Promise<string>;
	post(origin: number, key: string, title: string, text: string): number;
}
export interface DaemonServices {
	/** Does this module still hold a board item on a worker outside this daemon? */
	holdsBoardItem?(item: number): boolean;
	ownerChat?(message: OwnerChat): ((task: number, enqueue: (text: string) => number) => string) | undefined;
	resolveOwnerDecision?(key: string): OwnerDecision | undefined;
	// Compatibility with the fork's existing authenticated delivery routes and tool.
	delivery?: {
		status(ticket: string): unknown;
		// Only the host supplies the currently executing task, never the tool input.
		handoff?(caller: { agent: string; task: number }, input: { ticket: string; pr: string; head: string }): unknown;
		append(ticket: string, revision: number, event: unknown): unknown;
		mergeReadiness(ticket: string): MergeReadiness | undefined;
	};
	stop?(): void | Promise<void>;
}

export interface DaemonModule {
	apiVersion: 1;
	id: string;
	start(context: {db: DatabaseSync; log: Logger; RequestError: typeof DaemonRequestError; notifyBoardItem: NotifyBoardItem; postBoardTask: PostBoardTask; chatReports: ChatReports}): DaemonServices;
}

export async function loadDaemonModule(entry: string | undefined, db: DatabaseSync, log: Logger, notifyBoardItem: NotifyBoardItem, reportsFor: (moduleId: string) => ChatReports, postBoardTask: PostBoardTask): Promise<DaemonServices | undefined> {
	if (entry === undefined) return;
	if (!path.isAbsolute(entry)) throw new Error("PINE_DAEMON_MODULE requires an absolute installed entry path");
	const mod: DaemonModule = (await import(pathToFileURL(entry).href)).default;
	if (mod?.apiVersion !== 1 || typeof mod.id !== "string" || !/^[a-z][a-z0-9.-]{0,79}$/.test(mod.id) || typeof mod.start !== "function")
		throw new Error("Invalid daemon module: expected a v1 module with an id and start function");
	const service = mod.start({db,log:log.child(mod.id),RequestError:DaemonRequestError,notifyBoardItem,postBoardTask,chatReports:reportsFor(mod.id)});
	if (!service || typeof service !== "object" || "then" in service) throw new Error("A v1 daemon module must synchronously return its services");
	log.info(`loaded daemon module ${mod.id} (API v1)`);
	return {
		delivery: service.delivery,
		holdsBoardItem: service.holdsBoardItem?.bind(service),
		ownerChat: service.ownerChat?.bind(service),
		stop: () => service.stop?.(),
		resolveOwnerDecision(key) {
			const proposal = service.resolveOwnerDecision?.(key);
			// A different installed provider cannot inherit an old question's authority.
			return proposal && {...proposal, version: JSON.stringify([mod.id, proposal.version])};
		},
	};
}
