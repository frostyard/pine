// Small daemon provider for testing Pine's tool visibility and the owner question
// lifecycle. The separately shipped delivery module tests its domain ledger.
import type { DaemonModule } from "../../src/daemon-module.ts";
export default {
  id: "test.owner-inbox",
  apiVersion: 1,
  start({db}) {
    return {delivery: {
      handoff(caller, input) { return { ...input, caller }; },
      status() { return {phase:"fixture"}; },
      append() { throw new Error("No delivery ledger in the host fixture"); },
      mergeReadiness(ticket) {
        const row = db.prepare("SELECT value,revision FROM state WHERE key='label/current' AND source='api'").get();
        if (!row) return;
        const view = JSON.parse(String(row.value));
        if (view.ticket !== ticket || !view.labeled || view.head !== view.reviewedHead ||
          !view.checks?.length || !view.checks.every((check: {state:string}) => check.state === "success")) return;
        return {ticket,pr:view.url,head:view.head,revision:1,observation:String(row.revision)};
      },
    }};
  },
} satisfies DaemonModule;
