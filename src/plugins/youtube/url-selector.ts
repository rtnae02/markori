import { sendExtensionMessageToActiveTab } from "@/lib/extension";

export async function openYoutubeUrlSelector(): Promise<boolean> {
  // Keep the content script's wire value local so Vite emits one classic bundle.
  const message = { type: "IRUDA_YT_URL_SELECTOR_SET_MODE", on: true };
  let result = await sendExtensionMessageToActiveTab<unknown>(message);
  if (!result.ok && result.reason === "message_failed") {
    await new Promise(resolve => setTimeout(resolve, 350));
    result = await sendExtensionMessageToActiveTab<unknown>(message);
  }
  if (!result.ok || !result.response || typeof result.response !== "object") return false;
  const response = result.response as Record<string, unknown>;
  return response.ok === true && response.selecting === true;
}
