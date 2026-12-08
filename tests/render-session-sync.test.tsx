/**
 * Session-sync display: a failure and a conflict are shown. A success
 * renders nothing. The interval control writes the learner's minutes.
 */

import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as ReactDOMClient from "react-dom/client";
import { parseHTML } from "linkedom";
import { SessionSyncNotice } from "../components/session-sync-notice.tsx";
import { SessionSyncSettings } from "../components/settings/session-sync-settings.tsx";

const dom = parseHTML("<html><body></body></html>");
(globalThis as Record<string, unknown>).window = dom.window;
(globalThis as Record<string, unknown>).document = dom.document;
(globalThis as Record<string, unknown>).fetch = async () => ({ ok: true, json: async () => ({}) });

describe("session sync display", () => {
	it("shows a failure and the conflict, and renders nothing for success", () => {
		const failure = renderToStaticMarkup(<SessionSyncNotice failure="SSH could not authenticate to GitHub." conflict={false} />);
		assert.match(failure, /session-sync-failure/);
		assert.match(failure, /SSH could not authenticate to GitHub\./);
		assert.equal(failure.includes("<button"), false);

		const conflict = renderToStaticMarkup(<SessionSyncNotice failure={null} conflict />);
		assert.match(conflict, /session-sync-conflict/);
		assert.match(conflict, /The remote has commits that are not local\./);
		assert.equal(conflict.includes("<button"), false);

		const success = renderToStaticMarkup(<SessionSyncNotice failure={null} conflict={false} />);
		assert.equal(success, "");
	});

	it("the General settings control writes the push interval", async () => {
		const dom = parseHTML("<html><body><div id='root'></div></body></html>");
		Object.assign(globalThis, { window: dom.window, document: dom.document, IS_REACT_ACT_ENVIRONMENT: true, HTMLElement: dom.window.HTMLElement });
		const written: number[] = [];
		const host = dom.document.getElementById("root")!;
		const root = ReactDOMClient.createRoot(host);
		await act(async () => {
			root.render(<SessionSyncSettings intervalMinutes={5} onIntervalChange={(minutes) => written.push(minutes)} />);
			await new Promise((resolve) => setTimeout(resolve, 0));
		});
		const input = host.querySelector<HTMLInputElement>("[data-testid='push-interval-minutes']")!;
		assert.equal(input.value, "5");
		input.value = "12";
		await act(async () => { host.querySelector<HTMLButtonElement>("[data-testid='session-sync-save']")!.click(); });
		assert.deepEqual(written, [12]);
		assert.equal(host.querySelector("[data-testid='session-sync-save']")?.textContent, "Save");
		root.unmount();
	});
});
