/** The address to call. Tests send everything to a local fake server. */
export const at = (url: string) => (process.env.MOCK ? url.replace("https://", process.env.MOCK + "/") : url);
export const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
/** A mistake the person can fix: shown as it is. */
export class Say extends Error {}
