---
title: MCP Server – DiceBear Avatars in Claude, ChatGPT and Cursor
description: >
  Connect the free DiceBear MCP server to ChatGPT, Claude, Copilot, Cursor and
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

### ChatGPT

Custom MCP servers work in ChatGPT on the web, on Pro, Business, Enterprise and
Edu plans. Open **Plugins**, select **+** and **Add custom MCP server**, enter
`https://api.dicebear.com/mcp` under **Connection** and choose **No
authentication**. In a Business workspace, admins and owners add the server.
[OpenAI's guide](https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta)
has the details.

### Claude

On claude.ai or in Claude Desktop, open **Customize > Connectors**, select
**Add > Add custom connector** and enter `https://api.dicebear.com/mcp`. Leave
the authentication at **No sign-in**. On Team and Enterprise plans, an owner
adds the connector for the organization.
[Anthropic's guide](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp)
covers every plan.

### Perplexity

Open **Plugins** in the sidebar, select **Add custom > Add MCP connector >
Remote**, enter `https://api.dicebear.com/mcp` and set the authentication to
**None**.
[Perplexity's guide](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors)
explains the organization settings.

## Coding assistants

Install links for
[VS Code](vscode:mcp/install?%7B%22name%22%3A%22dicebear%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.dicebear.com%2Fmcp%22%7D)
and
[Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=dicebear&config=eyJ1cmwiOiJodHRwczovL2FwaS5kaWNlYmVhci5jb20vbWNwIn0%3D)
add the server in one click. The other assistants take one command:

::: code-group

```sh [Claude Code]
claude mcp add --transport http dicebear https://api.dicebear.com/mcp
```

```sh [Codex]
codex mcp add dicebear --url https://api.dicebear.com/mcp
```

```sh [Gemini CLI]
gemini mcp add --transport http dicebear https://api.dicebear.com/mcp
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

:::

Cursor reads the server from `.cursor/mcp.json` in the project, or from
`~/.cursor/mcp.json` for all projects. With `--scope project`, Claude Code
writes it to `.mcp.json`, so everyone working on the project gets it.

The vendors document the details:
[Claude Code](https://code.claude.com/docs/en/mcp),
[Codex](https://developers.openai.com/codex/mcp),
[Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) and
[VS Code](https://code.visualstudio.com/docs/copilot/customization/mcp-servers).

## Other clients

Any client that connects to remote MCP servers works, for example Windsurf,
JetBrains AI Assistant, Zed, Cline, LM Studio or Le Chat. Enter
`https://api.dicebear.com/mcp`, choose Streamable HTTP as the transport, and
leave the authentication empty.

## Tools

| Tool                | What it does                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `list_styles`       | Lists the styles with artist, license, a preview link and whether they are animated, on request with credit lines |
| `get_style_options` | Returns every option of a style with its type, allowed values and bounds, and its credit line                     |
| `build_avatar_url`  | Checks the options and returns an avatar URL in SVG, PNG, JPEG, WebP, AVIF or JSON                                |
| `render_avatar`     | Returns the SVG markup of an avatar, to save as a file or put into a page                                         |

When an option does not fit the style, the server lists every problem in one
answer, with the values the style allows, and the assistant corrects its call.

## Things to ask

- "Which DiceBear styles can I use without crediting the artist?"
- "Give me a Lorelei avatar URL for the seed jane-doe with a light blue
  background."
- "Show me three animated styles that would suit a children's learning app."
- "Add DiceBear avatars as the fallback for missing profile pictures in the user
  list component."
- "Save a Pixel Art avatar as SVG for every name in users.csv."

## Troubleshooting

### The client can't connect

Check that the URL is exactly `https://api.dicebear.com/mcp`, the transport is
Streamable HTTP and no sign-in is set. The server has no OAuth, so a client that
tries to sign in fails.

### The assistant answers without the tools

Many chat apps turn connectors on per chat, often in the menu next to the input
field. Check that DiceBear is on there, and name DiceBear in your request.

### Requests fail with status 429

The server limits how many requests a client sends in a short time. Wait a
moment and try again.

### The tools look out of date

Clients keep the tool list from when they connected. Reconnect or restart the
client after a DiceBear release.

### Something else

Open an issue on [GitHub](https://github.com/dicebear/dicebear/issues) with the
client, the request and the error message.

## Terms

The links point at the [HTTP API](/integrations/http-api/), which is free for
private and commercial projects under the [terms of use](/terms/). For a lot of
traffic or guaranteed availability, use a
[library](/start/pick-your-integration/) or
[host the API yourself](/recipes/self-host-the-http-api/#mcp-server). Both are
free, and a self-hosted API can run the MCP server too. The assistant gets a
short version of this with every link, together with a credit line for every
style that is neither DiceBear's own work nor CC0. Every style lists its license
on the [licenses page](/licenses/).

To have your assistant write DiceBear code from current documentation, see
[DiceBear for AI assistants](/start/for-ai-assistants/).
