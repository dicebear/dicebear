---
title: How Do I Set a Gender?
description: >
  Make DiceBear avatars look more masculine or feminine with the ready-made
  presets, by filtering variants with tags, or with the options of a style.
---

# How do I set a gender?

Most styles that draw people have a Masculine and a Feminine preset. Pick one,
copy its options and you are done. If you want to decide more yourself, filter
the variants with tags or set single options.

## Start with a preset

A [preset](/styles/adventurer/presets/) is a set of ordinary options. Masculine
and Feminine choose the hair, the beard and the details that people usually read
that way, and leave everything else to the seed. You find them on the preset
page of each style, for example:

- Adventurer: [Masculine](/playground/?style=adventurer&preset=masculine),
  [Feminine](/playground/?style=adventurer&preset=feminine)
- Jonna: [Masculine](/playground/?style=jonna&preset=masculine),
  [Feminine](/playground/?style=jonna&preset=feminine)
- Micah: [Masculine](/playground/?style=micah&preset=masculine),
  [Feminine](/playground/?style=micah&preset=feminine)
- Open Peeps: [Masculine](/playground/?style=open-peeps&preset=masculine),
  [Feminine](/playground/?style=open-peeps&preset=feminine)

Each link opens the preset in the Playground, where you can adjust it and copy
the code. Jonna Kids calls the two Boyish and Girlish.

## Filter by tags

Most character styles tag their variants with labels such as `hairLength:long`
or `headwear:headscarf`. The [`tags`](/customize/tags/) option keeps only the
variants you choose, for example long hair without facial hair:

::: code-group

```http [HTTP API]
https://api.dicebear.com/11.x/adventurer/svg?seed=Casey&tags=hairLength:long,!facialHair
```

```js [JavaScript]
const avatar = new Avatar(style, {
  seed: 'Casey',
  tags: ['hairLength:long', '!facialHair'],
});
```

```php [PHP]
$avatar = new Avatar($style, [
  'seed' => 'Casey',
  'tags' => ['hairLength:long', '!facialHair'],
]);
```

```python [Python]
avatar = Avatar(style, {
    "seed": "Casey",
    "tags": ["hairLength:long", "!facialHair"],
})
```

```rust [Rust]
let avatar = Avatar::new(&style, json!({
    "seed": "Casey",
    "tags": ["hairLength:long", "!facialHair"],
}))?;
```

```go [Go]
avatar, _ := dicebear.NewAvatar(style, map[string]any{
	"seed": "Casey",
	"tags": []string{"hairLength:long", "!facialHair"},
})
```

```dart [Dart]
final avatar = Avatar(style, {
  'seed': 'Casey',
  'tags': ['hairLength:long', '!facialHair'],
});
```

```csharp [C#]
var avatar = new Avatar(style, new JsonObject
{
    ["seed"] = "Casey",
    ["tags"] = new JsonArray("hairLength:long", "!facialHair"),
});
```

:::

Tags combine with the per-feature options, such as `facialHairProbability`. The
presets use them too, so a preset is a good place to see which tags a style
answers to.

## Set single options

Every feature is an option of its own. In Avataaars, for example,
`facialHairProbability=0` turns facial hair off:

```http
https://api.dicebear.com/11.x/avataaars/svg?seed=Casey&facialHairProbability=0
```

Every [style page](/styles/) lists the options with previews. The
[Playground](/playground/) lets you combine them, and its
[Editor](/playground/?mode=editor) does the same without any code. The options
work in the [HTTP API](/integrations/http-api/#options) and in all libraries.

## Why there is no gender option

The options name what is drawn: a hairstyle, a beard, glasses, a hat. What reads
as masculine or feminine differs between cultures and people, so one switch
could not fit everyone. The presets are our suggestion. Change them wherever
your users see it differently, or let your users choose their avatar themselves.
