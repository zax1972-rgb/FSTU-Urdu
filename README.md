# Urdu textbook reader

An interactive reader for Urdu textbooks. It runs in the browser, works offline after the first visit, and keeps all progress on the reader's own device.

- Lessons with rules, examples, exercises and reading passages in the book's own order
- Tap any Urdu word for its meaning; hear words and sentences with the device's Urdu voice
- Vocabulary sorted into essential, recommended and no need to memorise
- Flashcards, quizzes and grammar practice
- Hide and reveal English, bookmarks, progress, search across the whole book
- Phone, tablet and computer layouts, light and dark colours, adjustable Urdu text size

## Put it online

In this repository on GitHub, open **Settings**, then **Pages**. Under *Build and deployment* choose **Deploy from a branch**, pick **main** and **/ (root)**, and press **Save**. The site appears a minute or two later.

## Your book is a separate file

The website and the textbook are kept apart. This repository holds the website and a few short sample lessons written for it. It does **not** contain any published textbook.

A book is one file whose name ends in `.book.json`.

**To use a book privately.** Open the site, press **Add a book file** and choose the file. It is stored in that browser only and is never uploaded. Do this once on each device.

**To publish a book with the site.** Only do this with the written permission of whoever owns the book, because everything in this repository is public.

1. Put the file in the `books` folder.
2. Add it to `books/index.json`:

   ```json
   [
     { "id": "my-book", "file": "my-book.book.json", "title": "My book" },
     { "id": "sample-urdu", "file": "sample.book.json", "title": "Greetings and family: a sample", "sample": true }
   ]
   ```

The site then opens that book for everyone. Any number of books can be listed; readers switch between them under **Books and backup**.

[BOOK-FORMAT.md](BOOK-FORMAT.md) explains how a book file is written.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page and its design |
| `app.js` | Lessons, word meanings, flashcards, quizzes, search, bookmarks and progress |
| `tools.js` | The grammar practice tools |
| `books/` | The list of books and the sample |
| `fonts/` | Noto Nastaliq Urdu and Alegreya Sans, both under the [SIL Open Font License](fonts/OFL.txt) |
| `sw.js`, `manifest.webmanifest`, `icon*` | Installing the site and using it offline |

The website was built with the help of AI (Claude).
