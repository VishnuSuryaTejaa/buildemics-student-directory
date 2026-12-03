/**
 * Wire format of POST /api/profile/extract: the profile JSON streams as text
 * while the model writes it, then one ASCII record separator, then a status
 * record sent only after the validated draft has been saved.
 */
export const STATUS_SEPARATOR = "\u001e";

export type ExtractStatus = { ok: true; reviewNotes: string[] } | { ok: false; error: string };
