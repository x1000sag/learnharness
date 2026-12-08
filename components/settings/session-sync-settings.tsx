"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "./controls.tsx";

/** Names the private repository and the push interval. Saving the name does not push. */
export function SessionSyncSettings({
	intervalMinutes,
	onIntervalChange,
}: {
	intervalMinutes: number;
	onIntervalChange: (minutes: number) => void;
}) {
	const [owner, setOwner] = useState("");
	const [name, setName] = useState("");
	const [error, setError] = useState<string | null>(null);
	const intervalRef = useRef<HTMLInputElement>(null);
	useEffect(() => {
		let live = true;
		void fetch("/api/session-sync")
			.then((response) => response.json())
			.then((body: { owner?: unknown; name?: unknown }) => {
				if (!live) return;
				if (typeof body.owner === "string") setOwner(body.owner);
				if (typeof body.name === "string") setName(body.name);
			})
			.catch(() => {});
		return () => { live = false; };
	}, []);
	const save = () => {
		const minutes = Number(intervalRef.current?.value);
		if (Number.isFinite(minutes) && minutes > 0) onIntervalChange(minutes);
		void fetch("/api/session-sync", {
			method: "PUT",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ owner, name }),
		}).then(async (response) => {
			if (response.ok) {
				setError(null);
				return;
			}
			const body = await response.json().catch(() => ({})) as { error?: unknown };
			setError(typeof body.error === "string" ? body.error : "Could not save the repository.");
		});
	};
	return (
		<>
			<SettingsRow label="GitHub repository" hint="owner/name of the private repository. The app does not create it." testid="row-session-sync-repo" stack>
				<span className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
					<input aria-label="GitHub owner" data-testid="session-sync-owner" value={owner} onChange={(event) => setOwner(event.target.value)} className="h-8 w-full min-w-0 rounded-sm border border-border bg-background px-2 text-sm sm:w-28" />
					<span aria-hidden="true" className="hidden sm:inline">/</span>
					<input aria-label="GitHub repository name" data-testid="session-sync-name" value={name} onChange={(event) => setName(event.target.value)} className="h-8 w-full min-w-0 rounded-sm border border-border bg-background px-2 text-sm sm:w-36" />
					<Button type="button" size="xs" variant="outline" data-testid="session-sync-save" onClick={save}>Save</Button>
				</span>
			</SettingsRow>
			<SettingsRow label="Push interval" hint="Minutes between pushes. The default is 5." testid="row-push-interval" stack>
				<input
					ref={intervalRef}
					type="text"
					inputMode="decimal"
					aria-label="Push interval in minutes"
					data-testid="push-interval-minutes"
					defaultValue={intervalMinutes}
					onChange={(event) => {
						const minutes = Number(event.target.value);
						if (Number.isFinite(minutes) && minutes > 0) onIntervalChange(minutes);
					}}
					className="h-8 w-full rounded-sm border border-border bg-background px-2 text-sm sm:w-24"
				/>
			</SettingsRow>
			{error ? <p role="alert" data-testid="session-sync-save-error">{error}</p> : null}
		</>
	);
}
