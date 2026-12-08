/**
 * Session-sync state. GET reads the failure and the conflict. PUT records
 * the private repository the learner named. Neither route pushes.
 */

import { readHostSessionSyncState, saveHostSessionSyncRepository } from "@/src/server";

export const dynamic = "force-dynamic";

export function GET() {
	const state = readHostSessionSyncState();
	return Response.json({
		owner: state.owner,
		name: state.name,
		failure: state.failure,
		conflict: state.conflict,
	});
}

export async function PUT(request: Request) {
	const body = await request.json().catch(() => undefined) as { owner?: unknown; name?: unknown } | undefined;
	if (!body || typeof body !== "object") return Response.json({ error: "body must be JSON" }, { status: 400 });
	const saved = saveHostSessionSyncRepository(body.owner, body.name);
	if (!saved.ok) return Response.json({ error: saved.error }, { status: 400 });
	return Response.json({
		owner: saved.state.owner,
		name: saved.state.name,
		failure: saved.state.failure,
		conflict: saved.state.conflict,
	});
}
