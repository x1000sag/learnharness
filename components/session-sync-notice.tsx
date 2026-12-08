"use client";

import { useEffect, useState } from "react";

export function SessionSyncNotice({ failure, conflict }: { failure: string | null; conflict: boolean }) {
	if (!failure && !conflict) return null;
	return (
		<div data-testid="session-sync-notice" role="status" className="fixed top-4 left-1/2 z-40 w-max max-w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-sm border border-border bg-background px-3 py-2 text-sm shadow">
			{failure ? <p data-testid="session-sync-failure">{failure}</p> : null}
			{conflict ? <p data-testid="session-sync-conflict">The remote has commits that are not local.</p> : null}
		</div>
	);
}

export default function SessionSyncNoticeHost() {
	const [state, setState] = useState<{ failure: string | null; conflict: boolean }>({ failure: null, conflict: false });
	useEffect(() => {
		let live = true;
		const load = () => {
			void fetch("/api/session-sync")
				.then((response) => response.json())
				.then((body: { failure?: unknown; conflict?: unknown }) => {
					if (!live) return;
					setState({
						failure: typeof body.failure === "string" ? body.failure : null,
						conflict: body.conflict === true,
					});
				})
				.catch(() => {});
		};
		load();
		const timer = setInterval(load, 30_000);
		return () => {
			live = false;
			clearInterval(timer);
		};
	}, []);
	return <SessionSyncNotice failure={state.failure} conflict={state.conflict} />;
}
