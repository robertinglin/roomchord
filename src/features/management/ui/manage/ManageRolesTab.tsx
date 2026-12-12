import React, { useState } from "react";
import { useConfirm } from "@shared/ui/ConfirmDialog";
import type { ManagementAction, ManagementRole, ManagementScope, RoleRule } from "@mtngg/sdk/browser";
import { cleanRoleId } from "@entities/chat/model/roles";
import type { RoleDefinition } from "@entities/chat/model/types";
import type { RoleInput, RoleUpdateInput } from "@entities/chat/model/managementTypes";
import { cloneRoleRules, roleScopeRules } from "@features/management/model/rolePermissions";
import { RolePermissionEditor } from "@features/management/ui/manage/RolePermissionEditor";
import { Glyph } from "@shared/ui/design";
import { panel, field, button, row, layout, misc } from "@shared/ui/manage.styles";
import * as stylex from "@stylexjs/stylex";

function roleIdForNewRole(name: string, roles: RoleDefinition[]) {
  const baseRoleId = cleanRoleId(name);
  return roles.some((role) => role.id === baseRoleId) ? `${baseRoleId}-${roles.length + 1}` : baseRoleId;
}

function roleRecord(role: RoleDefinition, managementRoles: ManagementRole[] | undefined): ManagementRole {
  const managed = managementRoles?.find((item) => item.id === role.id);
  if (managed) return managed;
  return role as RoleDefinition & ManagementRole;
}

export function ManageRolesTab({
  canManageRoles,
  roles,
  managementRoles,
  permissionActions = [],
  permissionScopes = [],
  onArchiveRole,
  onCreateRole,
  onUpdateRole
}: {
  canManageRoles: boolean;
  roles: RoleDefinition[];
  managementRoles?: ManagementRole[];
  permissionActions?: ManagementAction[];
  permissionScopes?: ManagementScope[];
  onArchiveRole: (roleId: string) => void;
  onCreateRole: (input: RoleInput) => Promise<void> | void;
  onUpdateRole: (roleId: string, input: RoleUpdateInput) => Promise<void> | void;
}) {
  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [roleColor, setRoleColor] = useState("#38bdf8");
  const [roleRules, setRoleRules] = useState<RoleRule[]>([]);
  const [rolePosition, setRolePosition] = useState(0);
  const [roleManagers, setRoleManagers] = useState<string[]>([]);
  const [editingRoleId, setEditingRoleId] = useState<string | undefined>();
  const [editRoleName, setEditRoleName] = useState("");
  const [editRoleDescription, setEditRoleDescription] = useState("");
  const [editRoleColor, setEditRoleColor] = useState("");
  const [editRoleRules, setEditRoleRules] = useState<RoleRule[]>([]);
  const [editRolePosition, setEditRolePosition] = useState(0);
  const [editRoleManagers, setEditRoleManagers] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const editingRole = editingRoleId ? roles.find((role) => role.id === editingRoleId) : undefined;

  async function createRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = roleName.trim();
    if (!cleanName) return;
    setBusy(true); setError("");
    try {
    await onCreateRole({ roleId: roleIdForNewRole(cleanName, roles), name: cleanName, description: roleDescription.trim() || undefined, color: roleColor.trim() || undefined, position: rolePosition, assignmentManagerRoleIds: roleManagers, rules: cloneRoleRules(roleRules) });
    setRoleName("");
    setRoleDescription("");
    setRoleColor("#38bdf8");
    setRoleRules([]);
    setRoleManagers([]);
    } catch (cause) { console.warn("Creating role failed:", cause); setError("The role couldn't be created. Try again."); } finally { setBusy(false); }
  }

  function openRoleEditor(role: RoleDefinition) {
    setEditingRoleId(role.id);
    setEditRoleName(role.name);
    setEditRoleDescription(role.description || "");
    setEditRoleColor(role.color || "");
    setEditRoleRules(roleScopeRules(roleRecord(role, managementRoles)));
    const managed = roleRecord(role, managementRoles) as ManagementRole & { assignmentManagerRoleIds?: string[] };
    setEditRolePosition(managed.position || 0);
    setEditRoleManagers(managed.assignmentManagerRoleIds || []);
  }

  async function saveRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRoleId || !editRoleName.trim()) return;
    setBusy(true); setError("");
    try {
    await onUpdateRole(editingRoleId, { name: editRoleName.trim(), description: editRoleDescription.trim(), color: editRoleColor.trim(), position: editRolePosition, assignmentManagerRoleIds: editRoleManagers, rules: cloneRoleRules(editRoleRules) });
    setEditingRoleId(undefined);
    } catch (cause) { console.warn("Saving role failed:", cause); setError("The role couldn't be saved. Try again."); } finally { setBusy(false); }
  }

  function orderingFields(position: number, changePosition: (value: number) => void, managers: string[], changeManagers: (value: string[]) => void, roleId?: string) {
    const eligible = roles.filter(role => !role.systemRole && role.id !== roleId && Number(roleRecord(role, managementRoles).position || 0) > position);
    return <><label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Role order</span><input aria-label={roleId ? "Manage role order" : "Role order"} type="number" min={0} max={1000000} value={position} onChange={event => changePosition(Number(event.target.value))} {...stylex.props(field.input)} /></label>
      <label {...stylex.props(field.field)}><span {...stylex.props(field.label)}>Roles that may assign this role</span><select aria-label={roleId ? "Manage assignment delegates" : "Assignment delegates"} multiple value={managers} onChange={event => changeManagers([...event.currentTarget.selectedOptions].map(option => option.value))} {...stylex.props(field.select)}>{eligible.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
      <p {...stylex.props(misc.hint)}>Only members with a selected higher role can assign this role to lower members. Delegates cannot edit permissions, assign manager roles, or change room roles. Clear the selection to revoke delegation.</p></>;
  }

  const [confirmDialog, confirm] = useConfirm();
  return (
    <>{confirmDialog}
    <div {...stylex.props(layout.section)}>
      {error ? <p role="alert" {...stylex.props(misc.hint)}>{error}</p> : null}
      {canManageRoles ? (
        <form {...stylex.props(panel.panel)} onSubmit={createRole}>
          <header {...stylex.props(panel.head)}>
            <h3 {...stylex.props(panel.h3)}>New role</h3>
          </header>
          <div {...stylex.props(panel.body)}>
            <label {...stylex.props(field.field)}>
              <span {...stylex.props(field.label)}>Role name</span>
              <input aria-label="Role name" value={roleName} onChange={(event) => setRoleName(event.target.value)} placeholder="Launch Lead" {...stylex.props(field.input)} />
            </label>
            <label {...stylex.props(field.field)}>
              <span {...stylex.props(field.label)}>Description</span>
              <input aria-label="Role description" value={roleDescription} onChange={(event) => setRoleDescription(event.target.value)} placeholder="Coordinates launch threads" {...stylex.props(field.input)} />
            </label>
            <label {...stylex.props(field.field, field.fieldLast)}>
              <span {...stylex.props(field.label)}>Colour</span>
              <span {...stylex.props(field.colorRow)}>
                <input
                  aria-label="Role color swatch"
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(roleColor) ? roleColor : "#38bdf8"}
                  onChange={(event) => setRoleColor(event.target.value)}
                  {...stylex.props(field.colorSwatch)}
                />
                <input aria-label="Role color" value={roleColor} onChange={(event) => setRoleColor(event.target.value)} placeholder="#38bdf8" {...stylex.props(field.input, field.colorHex)} />
              </span>
            </label>
            {orderingFields(rolePosition, setRolePosition, roleManagers, setRoleManagers)}
            {permissionActions.length && permissionScopes.length ? <RolePermissionEditor actions={permissionActions} scopes={permissionScopes} value={roleRules} onChange={setRoleRules} /> : null}
            <div {...stylex.props(button.actions, button.actionsEnd)}>
              <button type="submit" disabled={busy || !roleName.trim()} {...stylex.props(button.btn, button.primary)}>
                <Glyph size={15}><><path d="M12 5v14M5 12h14" /></></Glyph>
                Create role
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <section {...stylex.props(panel.panel)}>
        <header {...stylex.props(panel.head)}>
          <h3 {...stylex.props(panel.h3)}>Roles</h3>
          <span {...stylex.props(panel.meta)}>{roles.length} role{roles.length === 1 ? "" : "s"}</span>
        </header>
        {roles.length ? (
          <div {...stylex.props(panel.bodyFlush)}>
            <div {...stylex.props(layout.rowStack)}>
              {roles.map((role) => (
                <div {...stylex.props(row.row)} key={role.id}>
                  <span {...stylex.props(row.rowLeadGrow)}>
                    <span {...stylex.props(row.roleDot)} style={role.color ? { backgroundColor: role.color } : undefined} aria-hidden="true" />
                    <span {...stylex.props(row.rowMain)}>
                      <span {...stylex.props(row.rowTitle)}>{role.name}</span>
                      <span {...stylex.props(row.rowSub)}>{role.description || role.id}</span>
                    </span>
                  </span>
                  {canManageRoles ? (
                    <span {...stylex.props(row.rowEnd)}>
                      <button type="button" onClick={() => openRoleEditor(role)} {...stylex.props(button.btn, button.ghost, button.sm)}>Manage</button>
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div {...stylex.props(panel.body)}><p {...stylex.props(misc.hint)}>No roles defined.</p></div>
        )}
      </section>

      {editingRole && canManageRoles ? (
        <form {...stylex.props(panel.panel)} onSubmit={saveRole}>
          <header {...stylex.props(panel.head)}>
            <h3 {...stylex.props(panel.h3)}>{editingRole.name}</h3>
          </header>
          <div {...stylex.props(panel.body)}>
            <label {...stylex.props(field.field)}>
              <span {...stylex.props(field.label)}>Role name</span>
              <input aria-label="Manage role name" value={editRoleName} onChange={(event) => setEditRoleName(event.target.value)} {...stylex.props(field.input)} />
            </label>
            <label {...stylex.props(field.field)}>
              <span {...stylex.props(field.label)}>Description</span>
              <input aria-label="Manage role description" value={editRoleDescription} onChange={(event) => setEditRoleDescription(event.target.value)} {...stylex.props(field.input)} />
            </label>
            <label {...stylex.props(field.field, field.fieldLast)}>
              <span {...stylex.props(field.label)}>Colour</span>
              <input aria-label="Manage role color" value={editRoleColor} onChange={(event) => setEditRoleColor(event.target.value)} {...stylex.props(field.input)} />
            </label>
            {orderingFields(editRolePosition, setEditRolePosition, editRoleManagers, setEditRoleManagers, editingRoleId)}
            {permissionActions.length && permissionScopes.length ? <RolePermissionEditor actions={permissionActions} scopes={permissionScopes} value={editRoleRules} onChange={setEditRoleRules} /> : null}
            <div {...stylex.props(button.actions)}>
              <button type="submit" disabled={busy || !editRoleName.trim()} {...stylex.props(button.btn, button.primary)}>Save role</button>
              <button type="button" onClick={() => setEditingRoleId(undefined)} {...stylex.props(button.btn, button.ghost)}>Cancel</button>
            </div>
            {!editingRole.systemRole ? (
              <button
                type="button"
                onClick={() => { const role = editingRole; void confirm({ title: `Archive ${role.name}?`, description: "Members lose the permissions this role gives them.", confirmLabel: "Archive role" }).then((ok) => { if (!ok) return; onArchiveRole(role.id); setEditingRoleId(undefined); }); }}
                {...stylex.props(button.btn, button.danger, button.sm, button.fullWidth)}
              >
                Archive role
              </button>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
    </>
  );
}
