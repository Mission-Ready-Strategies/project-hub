# How review works

1. **Work arrives.** A new or changed file under `assets`, `Planning/mockups` or `Design/ui` shows up by itself, ready for review.
2. **You mark it up.** Draw on the model, picture or screen and write what should change. The hub saves the view, the part, the device and a picture of your marks.
3. **It goes in the queue.** An agent reads your notes in `Planning/feedback/notes.md`, fixes them and marks each one fixed, with what it did.
4. **It comes back.** The changed file is ready for review again. The version before button shows the one you sent back.
5. **You approve it, or reopen a note.** Anything that keeps coming back becomes a rule every agent reads first.

With `auditFirst` on in `hub.config.json`, step 4 stops at your lead agent, who checks the work against the notes and rules before it reaches you.
