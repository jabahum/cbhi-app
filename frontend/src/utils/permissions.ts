const restrictedSections = new Set(["Schemes", "Policies", "Services", "Users", "Roles & Privileges"]);

export function isSchemeAdministrator(roles: readonly string[] = []) {
  return roles.some((role) => role.trim().toLowerCase() === "scheme administrator");
}

export function canAccessSection(section: string, roles: readonly string[] = []) {
  return !restrictedSections.has(section) || isSchemeAdministrator(roles);
}
