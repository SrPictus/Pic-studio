# Canvas Everywhere

A Spicetify extension that takes the Canvas of the song you're playing beyond the side panel: to your home page and to the top of its album or playlist.

⭐ If you like Canvas Everywhere, a star on GitHub helps a lot: it's how other people find it.

![A Canvas playing at the top of a playlist](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/screenshots/playlist.png)

| Home | Album |
|:---:|:---:|
| ![A Canvas on the home page](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/screenshots/home.png) | ![A Canvas on an album page](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/screenshots/album.png) |

With the Vitral theme:

![A Canvas on an album page with the Vitral theme](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/screenshots/album-vitral.png)

## Where it shows

- **Home:** a band at the top of the page, only while a Canvas is playing
- **Album or playlist the song belongs to:** on the right of the page header

The song's name and artist appear over the video, in your theme's own title font. It works with any theme, and with [Vitral](https://github.com/SrPictus/Pic-studio/tree/main/themes/vitral), [Starry Night](https://github.com/SrPictus/Pic-studio/tree/main/themes/starry-night), [Vice Sunset](https://github.com/SrPictus/Pic-studio/tree/main/themes/vice-sunset) and [Scene](https://github.com/SrPictus/Pic-studio/tree/main/themes/scene) it takes the place of the theme's own cover. None of these themes needs this extension.

It never gets in a theme's way: if your theme builds its own home or playlist header, Canvas Everywhere doesn't add anything on top of it and the Canvas stays in the right panel as usual.

## For theme authors

Your theme can reserve a spot for the Canvas, so it becomes part of your design instead of being left out. Mark an element with one of these attributes:

| Attribute | Where | Example |
|---|---|---|
| `data-ce-home` | An element on your home page | the cover in your home greeting |
| `data-ce-page` | An element in album and playlist headers | the big cover of the header |

On the home page it shows whenever a Canvas is playing; in headers, only on the album or playlist the song is playing from. The Canvas fills the element exactly: same size, same rounded corners (it inherits `border-radius`), no fades and no text over it. Spotify's own header is left alone.

While the video plays, the element gets the class `ce-playing`, so you can hide what was under it. When it stops, or the song has no Canvas, the class goes away and your design is back as it was.

Without the extension, the attributes do nothing, so your theme looks the same for everyone.

A minimal example, in your `theme.js`:

```js
// a cover you built for the home page
const cover = document.createElement("div");
cover.className = "my-home-cover";
cover.setAttribute("data-ce-home", "");
cover.innerHTML = '<img alt="">';
homePage.prepend(cover);

// the cover of album and playlist headers
document.querySelector(".main-entityHeader-imageContainer")?.setAttribute("data-ce-page", "");
```

and in your `user.css`:

```css
/* the element needs a size and position: relative (or absolute) */
.my-home-cover { position: relative; width: 320px; aspect-ratio: 1; border-radius: 12px; overflow: hidden; }

/* hide your own cover while the Canvas plays on top */
.my-home-cover.ce-playing > img { opacity: 0; }
```

Notes:

- Use one `data-ce-home` and one `data-ce-page` at a time. If there are several, the first one found inside the main view is used.
- Spotify redraws pages often. If your element can disappear and come back, set the attribute again when you rebuild it (a `MutationObserver` works well).
- Your theme stays in charge of its own space: if you'd rather keep your cover, don't add the attribute, and the Canvas stays in the right panel.

## Requirements

- [Spicetify](https://spicetify.app)
- The Now Playing panel open, or any view where Spotify is already playing the Canvas

## Install

### Marketplace (recommended)

Open the **Marketplace** in Spotify, go to the **Extensions** tab, search for **Canvas Everywhere** and click **Install**. It updates on its own.

### Manual, on Windows

In PowerShell:

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/canvas-everywhere.js" -OutFile "$env:APPDATA\spicetify\Extensions\canvas-everywhere.js"
```

```powershell
spicetify config extensions canvas-everywhere.js
```

```powershell
spicetify apply
```

### Manual, on macOS and Linux

```bash
curl -fsSL https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/canvas-everywhere/canvas-everywhere.js -o ~/.config/spicetify/Extensions/canvas-everywhere.js
```

```bash
spicetify config extensions canvas-everywhere.js
```

```bash
spicetify apply
```

### Uninstall

From the Marketplace, click **Uninstall** on Canvas Everywhere. If you installed it by hand:

```bash
spicetify config extensions canvas-everywhere.js-
```

```bash
spicetify apply
```

## Known limits

- Only the song that's playing, because Spotify desktop can't play Canvas files directly. The extension shares the video Spotify is already showing, so it can't preview other songs on a page.
- Songs without a Canvas keep the normal photo.
- Sharpness depends on the song and on the resolution Spotify delivers at that moment, which can change while it plays.
- A Spotify update can break it.
- It turns itself off when the window is minimized, or when your system asks for reduced motion.

## License

[MIT](LICENSE)

## Privacy

Once a day this extension sends an anonymous ping (just a random number created on your computer) so I can count how many people use it. No IP addresses, accounts, songs or personal data are stored, and everything older than 60 days is deleted. You can turn it off from the profile menu: **SrPictus: anonymous usage count**.
