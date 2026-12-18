import assert from "node:assert/strict";
import test from "node:test";

import { enqueue, isNetworkError, ownedBy, parseQueue } from "../lib/offline-queue";

test("only a lost connection sends an operation to the queue", () => {
    assert.equal(isNetworkError(new Error("anything"), false), true);
    assert.equal(isNetworkError({ isAxiosError: true, code: "ERR_NETWORK" }, true), true);
    assert.equal(isNetworkError({ isAxiosError: true, code: "ECONNABORTED" }, true), true);
    assert.equal(isNetworkError({ isAxiosError: true, response: { status: 400 } }, true), false);
    assert.equal(isNetworkError(new Error("render"), true), false);
});

test("the queue keeps one copy per operation and survives broken storage", () => {
    const now = new Date("2026-12-18T09:51:00.000Z");
    const once = enqueue([], { id: "beer", value: 60 }, now);
    const twice = enqueue(once, { id: "beer", value: 60 }, now);

    assert.equal(twice.length, 1);
    assert.equal(twice[0].queuedAt, "2026-12-18T09:51:00.000Z");
    assert.deepEqual(parseQueue(JSON.stringify(twice)), twice);
    assert.deepEqual(parseQueue("{broken"), []);
    assert.deepEqual(parseQueue(JSON.stringify([{ nope: 1 }, null])), []);
});

test("queued operations stay with the account that made them", () => {
    const now = new Date("2026-12-18T10:00:00Z");
    const queue = enqueue(enqueue([], { id: "a", value: 1 }, now, "user-1"), { id: "b", value: 2 }, now, "user-2");
    assert.deepEqual(
        ownedBy(queue, "user-1").map((item) => item.id),
        ["a"],
    );
    assert.deepEqual(
        ownedBy(queue, "user-2").map((item) => item.id),
        ["b"],
    );
    assert.deepEqual(
        ownedBy([{ id: "old", payload: {}, queuedAt: "" }], "user-1").map((item) => item.id),
        ["old"],
    );
});
