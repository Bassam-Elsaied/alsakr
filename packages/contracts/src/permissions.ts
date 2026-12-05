export const PERMISSIONS = [
  'content.read',
  'content.edit',
  'content.publish',
  'media.manage',
  'settings.manage',
  'seo.manage',
  'contacts.view',
  'contacts.handle',
  'chat.view',
  'chat.reply',
  'chat.assign',
  'users.manage',
  'audit.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = ['owner', 'admin', 'editor', 'support'] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const ROLE_GRANTS: Record<RoleKey, readonly Permission[]> = {
  owner: PERMISSIONS,
  admin: PERMISSIONS,
  editor: ['content.read', 'content.edit', 'content.publish', 'media.manage'],
  support: ['chat.view', 'chat.reply', 'chat.assign', 'contacts.view', 'contacts.handle'],
};

export function hasPermissions(granted: readonly string[], required: readonly string[]): boolean {
  return required.every((permission) => granted.includes(permission));
}
