export const WORKSPACE_TABS = ["growth", "crm", "billing"];

export function normalizeTab(tab) {
  return WORKSPACE_TABS.includes(tab) ? tab : "growth";
}
