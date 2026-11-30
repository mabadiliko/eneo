<!--
    Copyright (c) 2024 Sundsvalls Kommun

    Licensed under the MIT License.
-->

<script lang="ts">
  import { IconEllipsis } from "@eneo/icons/ellipsis";
  import { Button } from "$lib/components/ui/button/index.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
  import { getEneo } from "$lib/core/Eneo";
  import { invalidate } from "$app/navigation";
  import { writable, type Writable } from "svelte/store";
  import { Pencil, Trash2, RefreshCw } from "@lucide/svelte";
  import { m } from "$lib/paraglide/messages";
  import MCPServerDialog from "./MCPServerDialog.svelte";
  import DeleteMCPDialog from "./DeleteMCPDialog.svelte";
  import type { components } from "@eneo/eneo-js";
  import { toast } from "$lib/components/toast";
  import { toastError } from "$lib/core/errors/toastError";
  import { useMcpOAuthConnect } from "$lib/features/mcp/McpOAuthConnectService.svelte";
  import { isMcpAuthorizationRequired } from "$lib/features/mcp/oauthRemedy";

  type MCPServerSettings = components["schemas"]["MCPServerSettingsPublic"];

  type Props = {
    mcpServer: MCPServerSettings;
  };

  const { mcpServer }: Props = $props();

  const eneo = getEneo();

  const showEditDialog: Writable<boolean> = writable(false);
  let showDeleteDialog = $state(false);

  let syncing = $state(false);

  async function handleSave(data: Record<string, unknown>, id?: string) {
    if (id) {
      await eneo.mcpServers.update({ id, ...data });
    }
    await Promise.all([
      invalidate("admin:layout"),
      invalidate("spaces:data"),
      invalidate("admin:tools")
    ]);
  }

  async function handleDelete(id: string) {
    await eneo.mcpServers.delete({ id });
    await Promise.all([
      invalidate("admin:layout"),
      invalidate("spaces:data"),
      invalidate("admin:tools")
    ]);
  }

  // An OAuth server syncs through the acting admin's own connection. Without
  // one, offer to connect; the popup must open on a click of its own, so it
  // goes on the toast's action rather than straight after the failed sync.
  const oauthConnect = useMcpOAuthConnect();

  async function connectAndSync() {
    const result = await oauthConnect.connect(mcpServer.mcp_server_id);
    if (result.success) {
      await syncTools();
    } else {
      toastError(result.error, m.mcp_oauth_connect_failed());
    }
  }

  async function syncTools() {
    syncing = true;
    try {
      await eneo.mcpServers.syncTools({ mcp_server_id: mcpServer.mcp_server_id });
      await Promise.all([invalidate("spaces:data"), invalidate("admin:tools")]);
    } catch (error) {
      if (isMcpAuthorizationRequired(error)) {
        toast.info(m.mcp_oauth_connect_to_sync(), {
          action: { label: m.connect(), onClick: () => void connectAndSync() }
        });
      } else {
        toastError(error, m.sync_tools());
      }
    } finally {
      syncing = false;
    }
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        variant="ghost"
        size="icon"
        class="hover:bg-hover-on-fill hover:text-primary"
        aria-label={m.actions()}
      >
        <IconEllipsis />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end">
    <DropdownMenu.Item
      onSelect={() => {
        $showEditDialog = true;
      }}
    >
      <Pencil class="h-4 w-4" />{m.edit()}
    </DropdownMenu.Item>
    <DropdownMenu.Item onSelect={syncTools} disabled={syncing}>
      <RefreshCw class="h-4 w-4 {syncing ? 'animate-spin' : ''}" />
      {syncing ? m.syncing() : m.sync_tools()}
    </DropdownMenu.Item>
    <DropdownMenu.Item
      variant="destructive"
      onSelect={() => {
        showDeleteDialog = true;
      }}
    >
      <Trash2 class="h-4 w-4" />{m.delete()}
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>

<MCPServerDialog openController={showEditDialog} {mcpServer} onSubmit={handleSave} />
<DeleteMCPDialog bind:open={showDeleteDialog} {mcpServer} onDelete={handleDelete} />
