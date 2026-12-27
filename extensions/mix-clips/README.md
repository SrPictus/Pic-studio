# Mix Clips

Records vertical 2K clips of your songs and mixes with synced lyrics, ready for TikTok, Reels or Shorts. [OBS Studio](https://obsproject.com) does the recording.

⭐ Like it? A star on GitHub helps other people find it.

![Mix Clips](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/mix-clips/preview.webp)

![Clip styles: Orbit, Waveform and Kinetic](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/mix-clips/screenshots/clips.png)

## How to use it

1. Open OBS.
2. Click **Mix Clips** in Spotify's player bar.
3. Pick a style and what to record: the next mix, or 15, 30 or 60 seconds.
4. Click **Record**. It stops by itself and tells you where the video was saved.

![The Mix Clips panel](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/mix-clips/screenshots/clip-panel.png)

## Connect OBS (only once)

1. In OBS, open **Tools → WebSocket Server Settings** and tick **Enable WebSocket server**.
2. Click **Show Connect Info** and copy the **Server Password**.
3. Paste it in **OBS password**, in the Mix Clips panel.

![How to get the OBS WebSocket password](https://raw.githubusercontent.com/SrPictus/Pic-studio/main/extensions/mix-clips/screenshots/obs-password.webp)

Your password and your clips never leave your computer. Mix Clips uses its own OBS profile and scene, and puts yours back when it finishes.

## If something goes wrong

- **OBS isn't open or its server is off:** check step 1 above
- **Wrong OBS password:** copy it again from **Show Connect Info**
- **No mix to the next song yet:** turn on **Mix** in the playlist
- **It waits and doesn't start:** Spotify is muted or at volume 0
- **TikTok or Instagram muted the video:** add the song from the app's own music library

## You need

Windows and [OBS Studio](https://obsproject.com) 28 or newer.

## Install

In the Spicetify **Marketplace**, open the **Extensions** tab, search for **Mix Clips** and click **Install**.

## License

[MIT](https://github.com/SrPictus/Pic-studio/blob/main/LICENSE)

## Privacy

Once a day it sends a random number, only so I can count how many people use it. No IP address, account or songs are stored. Turn it off in your profile menu: **Anonymous usage stats**.
