import assert from "node:assert/strict";
import test from "node:test";
import { cleanupRetiredAuth } from "../src/lib/retired-auth-cleanup.ts";

test("retired auth cleanup deletes only the old account database and retries failures", async () => {
  const deleted: string[] = [];
  for (const outcome of ["error", "blocked", "success", "success"] as const) {
    const api = {
      deleteDatabase(name: string) {
        deleted.push(name);
        const request = { error: new Error("storage unavailable") } as IDBOpenDBRequest;
        queueMicrotask(() => {
          const listener = request[`on${outcome}`];
          if (listener) Reflect.apply(listener, request, [{}]);
        });
        return request;
      },
    };
    if (outcome === "success") await cleanupRetiredAuth(api);
    else await assert.rejects(cleanupRetiredAuth(api));
  }
  assert.deepEqual(deleted, Array(4).fill("iruda-extension-private-auth"));
  await cleanupRetiredAuth(undefined);
});
