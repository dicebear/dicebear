---
title: MCP Server – DiceBear Avatars in Claude, ChatGPT and Cursor
description: >
  Connect the free DiceBear MCP server to Claude, ChatGPT, Copilot, Cursor and
  other AI assistants. They look up avatar styles and options and answer with
  avatar URLs and SVGs that work.
---

# MCP server

DiceBear runs a [Model Context Protocol](https://modelcontextprotocol.io/)
server. Once you connect it, your AI assistant looks up avatar styles and their
options before it answers and returns avatar URLs that work. It needs no account
and no key:

```http
https://api.dicebear.com/mcp
```

The server speaks Streamable HTTP and serves the current version, `11.x`. Its
tools only read, so an assistant that asks before every tool call can be allowed
to use them all.

## Chat apps

### Claude

1. On claude.ai or in Claude Desktop, open **Customize > Connectors** and select
   **Add > Add custom connector**.
2. Enter `DiceBear` as the name and `https://api.dicebear.com/mcp` as the URL.
   Leave the authentication at **No sign-in**.
3. Add the connector.

A free account can add one custom connector. On Team and Enterprise plans, an
owner adds it under **Organization settings > Connectors**, and members then
connect it under **Customize > Connectors**.

### ChatGPT

Custom MCP servers work in ChatGPT on the web, on Pro, Business, Enterprise and
Edu plans. In a Business workspace, admins and owners add them.

1. Open **Plugins**, select **+** and then **Add custom MCP server**.
2. Enter `DiceBear` as the name and `https://api.dicebear.com/mcp` under
   **Connection**. Choose **No authentication**.
3. Confirm the notice and select **Create as a plugin**.

### Le Chat

1. Open **Connectors**, select **Add Connector** and switch to the **Custom MCP
   Connector** tab.
2. Enter `DiceBear` as the name and `https://api.dicebear.com/mcp` as the server
   URL, then select **Connect**. Le Chat detects that the server needs no
   authentication.

### Perplexity

1. Open **Plugins** in the sidebar and select **Add custom > Add MCP connector >
   Remote**.
2. Enter `https://api.dicebear.com/mcp`, set the authentication to **None** and
   the transport to **Streamable HTTP**.

In an organization, an admin first has to allow members to add custom
connectors.

### Copilot Studio

In your agent, open **Tools > Add a tool > New tool > Model Context Protocol**.
Enter a name, a description and `https://api.dicebear.com/mcp`, set the
authentication to **None**, then create the tool, create a connection and add it
to the agent.

## Coding assistants

Install links for
[VS Code](vscode:mcp/install?%7B%22name%22%3A%22dicebear%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.dicebear.com%2Fmcp%22%7D)
and
[Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=dicebear&config=eyJ1cmwiOiJodHRwczovL2FwaS5kaWNlYmVhci5jb20vbWNwIn0%3D)
add the server in one click. Everywhere else it is one command or a few lines of
configuration:

::: code-group

```sh [Claude Code]
claude mcp add --transport http dicebear https://api.dicebear.com/mcp

# Shared with everyone working on the project, through .mcp.json
claude mcp add --transport http --scope project dicebear https://api.dicebear.com/mcp
```

```sh [Codex]
codex mcp add dicebear --url https://api.dicebear.com/mcp
```

```sh [Gemini CLI]
gemini mcp add --transport http dicebear https://api.dicebear.com/mcp

# Antigravity CLI
agy mcp add --type http dicebear https://api.dicebear.com/mcp
```

```sh [VS Code]
code --add-mcp '{"name":"dicebear","type":"http","url":"https://api.dicebear.com/mcp"}'
```

```json [Cursor]
{
  "mcpServers": {
    "dicebear": {
      "url": "https://api.dicebear.com/mcp"
    }
  }
}
```

```json [Windsurf]
{
  "mcpServers": {
    "dicebear": {
      "serverUrl": "https://api.dicebear.com/mcp"
    }
  }
}
```

```json [JetBrains]
{
  "mcpServers": {
    "dicebear": {
      "url": "https://api.dicebear.com/mcp"
    }
  }
}
```

```json [Zed]
{
  "context_servers": {
    "dicebear": {
      "url": "https://api.dicebear.com/mcp"
    }
  }
}
```

```json [Cline]
{
  "mcpServers": {
    "dicebear": {
      "type": "streamableHttp",
      "url": "https://api.dicebear.com/mcp"
    }
  }
}
```

```json [LM Studio]
{
  "mcpServers": {
    "dicebear": {
      "url": "https://api.dicebear.com/mcp"
    }
  }
}
```

:::

Where the configuration goes:

- Cursor: `.cursor/mcp.json` in the project, or `~/.cursor/mcp.json` for all
  projects.
- Windsurf: `mcp_config.json`, opened from the MCP settings of Cascade.
- JetBrains: **Settings | Tools | AI Assistant | Model Context Protocol (MCP)**,
  then **Add**.
- Zed: `settings.json`, or **Add Server > Add Remote Server** in the AI
  settings.
- Cline: `cline_mcp_settings.json`, or the **Remote Servers** tab of its MCP
  view.
- LM Studio: **Program > Install > Edit mcp.json**.
- Codex: the command writes to `config.toml`, where the entry looks like this:

```toml
[mcp_servers.dicebear]
url = "https://api.dicebear.com/mcp"
```

## Tools

| Tool                | What it does                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `list_styles`       | Lists the styles with artist, license, credit line, a preview link and whether they are animated |
| `get_style_options` | Returns every option of a style with its type, allowed values and bounds                         |
| `build_avatar_url`  | Checks the options and returns an avatar URL in SVG, PNG, JPEG, WebP, AVIF or JSON               |
| `render_avatar`     | Returns the SVG markup of an avatar, to save as a file or put into a page                        |

When an option does not fit the style, the server lists every problem in one
answer, with the values the style allows, and the assistant corrects its call.

## Things to ask

- "Which DiceBear styles can I use without crediting the artist?"
- "Give me a Lorelei avatar URL for the seed jane@example.com with a light blue
  background."
- "Show me three animated styles that would suit a children's learning app."
- "Add DiceBear avatars as the fallback for missing profile pictures in the user
  list component."
- "Save a Pixel Art avatar as SVG for every name in users.csv."

## Terms

The links point at the [HTTP API](/integrations/http-api/), which is free for
non-commercial use. Commercial projects use a
[library](/start/pick-your-integration/) or
[host the API themselves](/recipes/self-host-the-http-api/#mcp-server), both
free, and a self-hosted API can run the MCP server too. The assistant gets this
note with every link, together with the credit line for styles under CC BY 4.0.
Every style lists its license on the [licenses page](/licenses/).

To have your assistant write DiceBear code from current documentation, see
[DiceBear for AI assistants](/start/for-ai-assistants/).
