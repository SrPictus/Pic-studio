# Lyrics Meaning

*Formerly What It Means: same extension, clearer name.*

A Spicetify extension that tells you what the lyrics mean. Lines that have an explanation are marked right in the lyrics; click one and a panel opens beside the lyrics with what it means, what the song is about and who made it. Works with Spotify's own lyrics and with Spicy Lyrics.

⭐ If you like Lyrics Meaning, a star on GitHub helps a lot: it's how other people find it.

![Lyrics Meaning](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/what-it-means/preview.webp)

## How it works

- Open the lyrics of any song and press the **Lyrics Meaning** button above them. Nothing is looked up until you do
- The panel opens and the lines with an explanation get a dotted underline (in Spicy Lyrics, a small dot at the end of the line). The button shows how many notes the song has
- You don't need the lyrics open: the **Lyrics Meaning** button in the player bar (a speech bubble, next to the lyrics button) opens the panel on any page, for the song that's playing
- From then on it stays on: while the lyrics are open, every new song loads its notes by itself. Close the panel with the **×** and it switches off again
- Click a marked line and the panel scrolls to its note and highlights it. The panel sits beside the lyrics, so it never covers them
- At the top of the panel: what the song is about, the album, the producers and writers, and the songs it samples or covers
- **Go to line** jumps the song to that part
- Close it with the **×** or **Esc** (that also switches it off)
- It uses your theme's accent color, so it fits any theme

![The button above the lyrics](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/what-it-means/screenshots/button.png)

## In your language

Pick a language at the top of the panel (Español, English, Português, Français, Italiano, Deutsch, or Original) and the notes are translated with Google Translate, with the line itself translated right under the original. Song, album and artist names are left as they are. **Show original** switches back.

Translations are saved only on your computer, so a song you already opened shows up instantly. They clean themselves up: at most 200 songs, and anything older than 30 days is deleted.

![Notes translated to Spanish](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/what-it-means/screenshots/translated.png)

## Where the notes come from

The notes are written by the [Genius](https://genius.com) community; each panel links back to the song on Genius. Only after you press the button, the extension sends the **song title and artist** to a small server of ours ([worker.js](worker.js), on Cloudflare), which asks Genius and keeps answers for 7 days. Nothing else about you or your account is sent. Notes you already opened are kept on your computer for a few days, so replaying a song doesn't ask again. Translations go straight from Spotify to Google Translate.

## Requirements

- [Spicetify](https://spicetify.app)
- Optional: [Spicy Lyrics](https://github.com/Spikerko/spicy-lyrics). Without it, the extension works on Spotify's own lyrics

## Install

### Marketplace (recommended)

Open the **Marketplace** in Spotify, go to the **Extensions** tab, search for **Lyrics Meaning** and click **Install**. It updates on its own.

### Manual, on Windows

In PowerShell:

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/what-it-means/what-it-means.js" -OutFile "$env:APPDATA\spicetify\Extensions\what-it-means.js"
```

```powershell
spicetify config extensions what-it-means.js
```

```powershell
spicetify apply
```

### Manual, on macOS and Linux

```bash
curl -fsSL https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/what-it-means/what-it-means.js -o ~/.config/spicetify/Extensions/what-it-means.js
```

```bash
spicetify config extensions what-it-means.js
```

```bash
spicetify apply
```

### Uninstall

From the Marketplace, click **Uninstall** on Lyrics Meaning. If you installed it by hand:

```bash
spicetify config extensions what-it-means.js-
```

```bash
spicetify apply
```

## Known limits

- Only songs that are on Genius have notes. Very new or little-known songs may have none yet; the button then says **no notes**. For songs without notes it checks again after an hour, so notes written later show up.
- A line is marked when its text matches the note on Genius; if Spotify's lyrics are worded differently, that line may not be marked (its note is still in the panel).
- **Go to line** needs synced lyrics, so it doesn't show for every note.
- Google Translate isn't perfect, and it sometimes gets things like gender wrong.
- Tested on Windows with Spotify 1.3.12.

## License

[MIT](LICENSE)

## Privacy

Once a day this extension sends an anonymous ping (just a random number created on your computer) so I can count how many people use it. No IP addresses, accounts, songs or personal data are stored, and everything older than 60 days is deleted. You can turn it off from the profile menu: **Anonymous usage stats**.
