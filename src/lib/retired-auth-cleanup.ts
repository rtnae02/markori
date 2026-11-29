const RETIRED_AUTH_DATABASE = "iruda-extension-private-auth";

/** Remove the retired extension account's local tokens without contacting an auth service. */
export async function cleanupRetiredAuth(
  database: Pick<IDBFactory, "deleteDatabase"> | undefined = globalThis.indexedDB,
): Promise<void> {
  if (!database) return;
  await new Promise<void>((resolve, reject) => {
    const request = database.deleteDatabase(RETIRED_AUTH_DATABASE);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("retired_auth_cleanup_failed"));
    // An old extension page can still hold the database open during an update.
    // Do not mark completion; the next worker start retries the deletion.
    request.onblocked = () => reject(new Error("retired_auth_cleanup_blocked"));
  });
}
