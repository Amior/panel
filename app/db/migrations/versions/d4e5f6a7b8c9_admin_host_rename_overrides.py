"""admin host rename overrides

Revision ID: d4e5f6a7b8c9
Revises: 1a2b3c4d5e6f
Create Date: 2026-12-26 00:00:00.000000

"""

import json

import sqlalchemy as sa
from alembic import op

import app.db.compiles_types


# revision identifiers, used by Alembic.
revision = "d4e5f6a7b8c9"
down_revision = "1a2b3c4d5e6f"
branch_labels = None
depends_on = None


def _id_type(inspector, table_name: str):
    """Match the referenced table's id column type (INT or BIGINT)."""
    column_type = inspector.get_columns(table_name)[0]["type"]
    is_bigint = "BIGINT" in str(column_type).upper()
    return app.db.compiles_types.SqliteCompatibleBigInteger() if is_bigint else sa.Integer()


def _normalize_permissions(value):
    if value is None:
        return {}
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return {}
    if isinstance(value, dict):
        return value
    return {}


def upgrade() -> None:
    with op.batch_alter_table("hosts", schema=None) as batch_op:
        batch_op.add_column(sa.Column("allow_admin_rename", sa.Boolean(), nullable=False, server_default="0"))

    bind = op.get_bind()
    inspector = sa.inspect(bind)
    admin_id_type = _id_type(inspector, "admins")
    host_id_type = _id_type(inspector, "hosts")

    op.create_table(
        "admin_host_overrides",
        sa.Column("id", admin_id_type, autoincrement=True, nullable=False),
        sa.Column("admin_id", admin_id_type, nullable=False),
        sa.Column("host_id", host_id_type, nullable=False),
        sa.Column("remark", sa.String(length=256), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["admin_id"], ["admins.id"], name=op.f("fk_admin_host_overrides_admin_id_admins"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["host_id"], ["hosts.id"], name=op.f("fk_admin_host_overrides_host_id_hosts"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_admin_host_overrides")),
        sa.UniqueConstraint("admin_id", "host_id", name=op.f("uq_admin_host_overrides_admin_id_host_id")),
    )
    with op.batch_alter_table("admin_host_overrides", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_admin_host_overrides_admin_id"), ["admin_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_admin_host_overrides_host_id"), ["host_id"], unique=False)

    # Only the built-in operator role gets host read + rename by default; custom roles
    # are configured by the manager in the admin-role form.
    conn = op.get_bind()
    admin_roles = sa.table(
        "admin_roles",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("permissions", sa.JSON),
    )
    rows = conn.execute(sa.select(admin_roles.c.id, admin_roles.c.name, admin_roles.c.permissions)).fetchall()
    for role_id, role_name, role_permissions in rows:
        if role_name != "operator":
            continue
        permissions = _normalize_permissions(role_permissions)
        hosts = permissions.get("hosts")
        if not isinstance(hosts, dict):
            hosts = {}
        hosts.setdefault("read", True)
        hosts.setdefault("rename", True)
        permissions["hosts"] = hosts
        conn.execute(admin_roles.update().where(admin_roles.c.id == role_id).values(permissions=permissions))


def downgrade() -> None:
    with op.batch_alter_table("admin_host_overrides", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_admin_host_overrides_host_id"))
        batch_op.drop_index(batch_op.f("ix_admin_host_overrides_admin_id"))

    op.drop_table("admin_host_overrides")

    with op.batch_alter_table("hosts", schema=None) as batch_op:
        batch_op.drop_column("allow_admin_rename")

    conn = op.get_bind()
    admin_roles = sa.table(
        "admin_roles",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("permissions", sa.JSON),
    )
    rows = conn.execute(sa.select(admin_roles.c.id, admin_roles.c.name, admin_roles.c.permissions)).fetchall()
    for role_id, role_name, role_permissions in rows:
        if role_name != "operator":
            continue
        permissions = _normalize_permissions(role_permissions)
        hosts = permissions.get("hosts")
        if isinstance(hosts, dict):
            hosts.pop("rename", None)
            permissions["hosts"] = hosts
            conn.execute(admin_roles.update().where(admin_roles.c.id == role_id).values(permissions=permissions))
