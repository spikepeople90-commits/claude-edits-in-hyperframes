# Watch Claude edit your video in HyperFrames

Claude looks at your files and plans the edit. Then a script opens the HyperFrames editor and builds it in front of you, with its own mouse. Your real mouse stays free.

## You need
Claude Code, Node.js 22 or newer, FFmpeg, Google Chrome.

## Your own video
1. Unzip. Put your clips, photos and one song in the `my-files` folder.
2. Open Claude Code in this folder and paste:

       Edit my video in HyperFrames. My files are in my-files. Make it 15 seconds, with a title at the end. Then let me watch.

3. Watch. When it says "Done", change anything you like, or press Export.

## Just the sample
    npm install
    npm run demo

`npm install` downloads HyperFrames (about 113 MB). HyperFrames may also download its own copy of Chrome (about 287 MB) the first time.

## Good to know
- Up to 10 clips and 60 seconds. Only the music is kept, not the sound of the clips.
- Do not click in the editor until it says "Done".
- Every run makes a new project in `videos`. Your own files are never changed.
- Slower: `npm start -- --speed=0.6`. Chrome in another place: `npm start -- --chrome="PATH"`.
- Tested on Windows 11 with HyperFrames 0.10.82. Not tested on Mac or Linux.
- Not affiliated with HeyGen, Google or Anthropic.
