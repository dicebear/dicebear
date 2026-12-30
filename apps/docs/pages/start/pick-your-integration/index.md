---
title: Pick Your Integration – DiceBear
description: >
  HTTP API, library, CLI, or Editor? Find the right way to use DiceBear in your
  project based on what you're building.
---

# Pick your integration

DiceBear runs as an HTTP API, as a library in seven languages, as a CLI, as a
browser-based editor, and as a plugin for Figma. All of them render the same
avatar for the same seed, so you can switch later without your avatars changing.

**Can you point an `<img>` tag at a URL?** Then the
[HTTP API](/integrations/http-api/) is the shortest path. It's free for private
and commercial projects under the [terms of use](/terms/), needs no
installation, and works from any language and platform. If you're unsure, start
here. If you expect a lot of traffic or need guaranteed availability, use a
library or [host the API yourself](/recipes/self-host-the-http-api/) instead.
Both cost nothing.

**Do you work with an AI assistant?** Connect the
[MCP server](/integrations/mcp/) to Claude, ChatGPT, Cursor or another
assistant, and it looks up styles and options instead of guessing them.

**Do you want avatars generated on your own infrastructure?** Use a library.
Your user data stays on your systems and there's no external request per avatar.
Pick your language below.

**Do you need image files rather than running code?** The
[CLI](/integrations/cli/) exports batches to SVG, PNG, JPEG, and more. For a
single avatar, say a default profile picture for your app, the
[Editor](/playground/?mode=editor) is the no-code way.

**Designing before you build?** [DiceBear Studio](/integrations/figma/), our
plugin for Figma, fills the placeholders in your mockups and tells the developer
which seed and URL render the same avatar in the app.

## The libraries

| Language   | Package(s)                                 | Guide                                   |
| ---------- | ------------------------------------------ | --------------------------------------- |
| JavaScript | `@dicebear/core` + `@dicebear/styles`      | [JS library](/integrations/javascript/) |
| PHP        | `dicebear/core` + `dicebear/styles`        | [PHP library](/integrations/php/)       |
| Python     | `dicebear-core` + `dicebear-styles`        | [Python library](/integrations/python/) |
| Rust       | `dicebear-core` + `dicebear-styles`        | [Rust library](/integrations/rust/)     |
| Go         | `dicebear/dicebear-go` + `dicebear/styles` | [Go library](/integrations/go/)         |
| Dart       | `dicebear_core` + `dicebear_styles`        | [Dart library](/integrations/dart/)     |
| C#         | `DiceBear.Core` + `DiceBear.Styles`        | [C# library](/integrations/csharp/)     |

Frameworks build on these: guides exist for
[React](/integrations/javascript/react/),
[React Native](/integrations/javascript/react-native/),
[Vue](/integrations/javascript/vue/),
[Svelte](/integrations/javascript/svelte/),
[Angular](/integrations/javascript/angular/),
[Next.js](/integrations/javascript/next-js/),
[Nuxt](/integrations/javascript/nuxt/), [Flutter](/integrations/dart/flutter/),
[Unity](/integrations/csharp/unity/), and [Godot](/integrations/csharp/godot/).
