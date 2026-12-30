# Edit the person's video in HyperFrames

The person puts clips, photos and music in `my-files`. You decide the edit and write `my-files/plan.json`. Then `npm start` opens the HyperFrames editor and builds that plan with a mouse, so the person can watch. Do not edit `edit.mjs` or `prepare.mjs`, and never change the person's files.

## Steps
1. If `node_modules` is missing, tell the person it downloads about 113 MB (and maybe a 287 MB copy of Chrome later), then run `npm install`.
2. List `my-files`. Get each length with `ffprobe`. For every video, save one contact sheet to `look/` with ffmpeg (for example `fps=1,scale=320:-1,tile=4x3`) and look at it. Look at the photos too.
3. Choose the best moments. A strong start, no repeats, a clear end. If the person asked for a length, keep to it. Otherwise make 12 to 20 seconds.
4. Write `my-files/plan.json`. Run `npm run check` and fix anything it lists.
5. Tell the person the plan in a few short lines.
6. Run `npm start` in the background. It takes about 10 seconds per clip, plus the length of the video. Wait until the output says "Done" or "Stopped". The editor stays open for the person, so do not close it.
7. If it stopped, run `npm start` once more. If it stops again, show the person the message.

## plan.json
```json
{
  "clips": [
    { "file": "beach.mp4", "from": 4, "seconds": 3 },
    { "file": "photo.jpg", "seconds": 2 }
  ],
  "pictures": [
    { "title": "SUMMER", "small": "Our first trip", "clip": 1 },
    { "file": "logo.png", "place": "top-right", "clip": 2 }
  ],
  "music": "song.mp3"
}
```
- `clips`: 1 to 10, in order. Video or photo. `seconds` from 1.5 to 15, the total up to 60. `from` is where to start in the source file.
- `pictures`: optional, one per clip. Either a `title` (with optional `small` and `color` like "#ffc83d") or a `file`. `place`: top-left, top-right, bottom-left, bottom-right, center. An SVG file must be 1920x1080. A picture shows for up to 3 seconds.
- `music`: optional. It repeats if it is short and fades out at the end.
- The sound of the clips is not kept, only the music. Tell the person if a clip has speech.
