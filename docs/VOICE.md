# The voice

Siddhant speaks in the videos and on the website. He is one Indian man, made by Maya 2 Native, a
free model (Apache 2.0); no real person is copied. `docs/MARKETING.md` covers the videos.

The model is about 5 GB and needs close to ten seconds for one second of speech, so he cannot speak
on the spot. Everything he says on the site was recorded beforehand. Playing it costs nothing extra:
the clips are small files on the site's own CDN.

## How a story is spoken

1. `lib/story-pick.ts` writes a company's pictures. The screen shows exact figures.
2. `script()` in `lib/spoken.ts` turns each sentence into one he has recorded, with the figure
   rounded the way people say it: 51.3% on the screen, "about 50 percent" from him. Every company
   shares these sentences. A name, a business or a company's own plan is a sentence of its own.
3. `clipId()` works out the name of the recording from the words. `components/film/voice.ts` plays
   `/voice/<id>.mp3`, one whole sentence at a time. Nothing is cut together inside a sentence.
4. What he has not recorded is left to the screen. **No other voice stands in for him.**

`public/voice/list.json` holds the length of every clip, which also sets the pace of the bar.

## Recording

`.github/workflows/voice.yml` does it on GitHub's machines, free and without any key:

- **plan** reads every company's story from the public data and lists what is missing
  (`scripts/voice/plan.mts`), the most used first.
- **record** makes each sentence, hears it back with a speech recogniser and tries again if a word
  is wrong, if he stops mid-phrase, or if "fifteen" sounds like "fifty" (`scripts/voice/record.py`).
  Every clip is made equally loud. The work is cut into parts of an hour, sixteen at a time, because
  the model nearly fills a machine and one that is lost takes its part with it. Then a second
  recogniser writes down what it hears and reports what differs (`scripts/voice/listen.py`). It
  removes nothing: to have a clip made again, delete its file and its entry in `list.json` on the
  `voice` branch and run the job.
- **keep** adds the clips to this repository's `voice` branch.

It runs every Sunday for the week's new sentences, or by hand from the Actions tab. The next build of
the site fetches the branch into `public/voice` (`scripts/get-voice.mjs`), so **new recordings are
heard after the next deployment**.

## Changing what he says

Change the sentence in `lib/spoken.ts` (or the picture's own words in `lib/story-pick.ts`) and it
becomes a new clip that has to be recorded. Until then that sentence is silent, so:

1. Push the work to a branch called `record-voice`. That starts a recording for its wording.
2. When it has finished, build, listen, and merge.

A sentence with a figure is a `say(...)` with the list of sizes it is recorded in. Use `slow(...)`
for figures that change about once a year: only the sizes in use are recorded.
`scripts/check-stories.mts` makes sure that rounding stays close to the screen, that every sentence
can be pronounced and that there are not too many. How initials and odd names sound is in
`scripts/voice/sounds.ts`.

To listen on your own computer: `node scripts/get-voice.mjs`, then start the site.
