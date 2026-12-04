/** Opens an external URL with the operating system's default browser. */
export async function openExternalUrl(url: string): Promise<void> {
  try {
    const { open } = await import('@tauri-apps/plugin-shell');
    await open(url);
  } catch {
    // The desktop plugin is unavailable only in non-Tauri development previews.
  }
}
