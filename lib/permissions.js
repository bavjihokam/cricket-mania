export const PERMISSIONS = {
  ADMIN_DASHBOARD_VIEW: "admin:dashboard:view",
  USERS_VIEW: "users:view",
  USERS_MANAGE: "users:manage",
  USERS_DEEP_MANAGE: "users:deep_manage",
  MATCHES_VIEW: "matches:view",
  MATCHES_MANAGE: "matches:manage",
  MATCHES_DEEP_MANAGE: "matches:deep_manage",
  TEAMS_MANAGE: "teams:manage",
  PLAYERS_MANAGE: "players:manage",
  CONTESTS_VIEW: "contests:view",
  CONTESTS_MANAGE: "contests:manage",
  CONTESTS_DEEP_MANAGE: "contests:deep_manage",
  SCORING_VIEW: "scoring:view",
  SCORING_MANAGE: "scoring:manage",
  RESULTS_FINALIZE: "results:finalize",
  LEADERBOARDS_MONITOR: "leaderboards:monitor",
  WALLET_VIEW: "wallet:view",
  WALLET_ADJUST: "wallet:adjust",
  WALLET_BULK_BONUS: "wallet:bulk_bonus",
  REFERRALS_VIEW: "referrals:view",
  NOTIFICATIONS_BROADCAST: "notifications:broadcast",
  REPORTS_VIEW: "reports:view",
  MODERATION_MANAGE: "moderation:manage",
  CMS_MANAGE: "cms:manage",
  SYSTEM_OPS: "system:ops",
  AUDIT_LOGS_VIEW: "audit:view",
  ROLES_MANAGE: "roles:manage",
  SETTINGS_MANAGE: "settings:manage",
};

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

const SUPER_ADMIN_ONLY_PERMS = [
  PERMISSIONS.ROLES_MANAGE,
  PERMISSIONS.WALLET_BULK_BONUS,
  PERMISSIONS.SYSTEM_OPS,
];

export const ROLE_PERMISSIONS = {
  USER: [],
  SUPPORT: [
    PERMISSIONS.ADMIN_DASHBOARD_VIEW,
    PERMISSIONS.USERS_VIEW,
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.MATCHES_VIEW,
    PERMISSIONS.CONTESTS_VIEW,
    PERMISSIONS.WALLET_VIEW,
    PERMISSIONS.REFERRALS_VIEW,
    PERMISSIONS.NOTIFICATIONS_BROADCAST,
    PERMISSIONS.MODERATION_MANAGE,
    PERMISSIONS.AUDIT_LOGS_VIEW,
  ],
  MATCH_MANAGER: [
    PERMISSIONS.ADMIN_DASHBOARD_VIEW,
    PERMISSIONS.MATCHES_VIEW,
    PERMISSIONS.MATCHES_MANAGE,
    PERMISSIONS.MATCHES_DEEP_MANAGE,
    PERMISSIONS.TEAMS_MANAGE,
    PERMISSIONS.PLAYERS_MANAGE,
    PERMISSIONS.SCORING_VIEW,
    PERMISSIONS.SCORING_MANAGE,
    PERMISSIONS.LEADERBOARDS_MONITOR,
    PERMISSIONS.AUDIT_LOGS_VIEW,
  ],
  CONTEST_MANAGER: [
    PERMISSIONS.ADMIN_DASHBOARD_VIEW,
    PERMISSIONS.MATCHES_VIEW,
    PERMISSIONS.CONTESTS_VIEW,
    PERMISSIONS.CONTESTS_MANAGE,
    PERMISSIONS.CONTESTS_DEEP_MANAGE,
    PERMISSIONS.LEADERBOARDS_MONITOR,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.AUDIT_LOGS_VIEW,
  ],
  ADMIN: ALL_PERMISSIONS.filter((p) => !SUPER_ADMIN_ONLY_PERMS.includes(p)),
  SUPER_ADMIN: ALL_PERMISSIONS,
};

export const ROLE_META = {
  USER: { label: "Player", badgeClass: "bg-slate-100 text-slate-700" },
  SUPPORT: { label: "Support", badgeClass: "bg-sky-100 text-sky-700" },
  MATCH_MANAGER: { label: "Match Manager", badgeClass: "bg-emerald-100 text-emerald-700" },
  CONTEST_MANAGER: { label: "Contest Manager", badgeClass: "bg-amber-100 text-amber-800" },
  ADMIN: { label: "Admin", badgeClass: "bg-indigo-100 text-indigo-700" },
  SUPER_ADMIN: { label: "Super Admin", badgeClass: "bg-rose-100 text-rose-700" },
};

export function isAdminRole(role) {
  return Boolean(role && role !== "USER" && ROLE_PERMISSIONS[role]);
}

export function getPermissionsForRole(role) {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(role, permission) {
  if (!role) return false;
  if (role === "SUPER_ADMIN") return true;
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission);
}

export function canAccessAdminSection(role, requiredPermission) {
  if (!isAdminRole(role)) return false;
  if (!requiredPermission) return true;
  return hasPermission(role, requiredPermission);
}
