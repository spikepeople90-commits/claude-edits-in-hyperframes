# Watch Claude edit your video in HyperFrames

Claude looks at your files and plans the edit. Then a script opens the HyperFrames editor and builds it in front of you, with its own mouse. Your real mouse stays free.

## 1. Install four things (once)
On Windows, open PowerShell and run these one by one:

    winget install OpenJS.NodeJS.LTS
    winget install Gyan.FFmpeg
    winget install Google.Chrome
    winget install Anthropic.ClaudeCode

Skip what you already have. Then close PowerShell and open it again, so it finds the new programs. Check:

    node -v
    ffmpeg -version
    claude --version

Node must be 22 or newer. Claude Code needs a paid Claude plan or an API account.

## 2. Get this folder
Press the green **Code** button on this page, then **Download ZIP**. Unzip it.

## 3. Your own video
1. Put your clips, photos and one song in the `my-files` folder.
2. In the unzipped folder, right-click an empty place and choose **Open in Terminal**. Type `claude` and press Enter. Then paste:

       Edit my video in HyperFrames. My files are in my-files. Make it 15 seconds, with a title at the end. Then let me watch.

3. Claude asks before it runs commands. Read them and allow them.
4. Watch. When it says "Done", change anything you like, or press Export.

## Just the sample
    npm install
    npm run demo

`npm install` downloads HyperFrames (about 113 MB). HyperFrames may also download its own copy of Chrome (about 287 MB) the first time.

## If something does not work
- "FFmpeg is missing": close the terminal, open it again, and try once more.
- "Google Chrome did not open": install Chrome, or use `--chrome="PATH"`.
- "The plan needs a fix": tell Claude Code to read the message and fix the plan.
- "Stopped": run the same command again, and do not click in the editor.

## Good to know
- Up to 10 clips and 60 seconds. Only the music is kept, not the sound of the clips.
- Do not click in the editor until it says "Done".
- Every run makes a new project in `videos`. Your own files are never changed.
- Slower: `npm start -- --speed=0.6`. Chrome in another place: `npm start -- --chrome="PATH"`.
- Tested on Windows 11 with HyperFrames 0.10.82. Not tested on Mac or Linux.
- Not affiliated with HeyGen, Google or Anthropic.
