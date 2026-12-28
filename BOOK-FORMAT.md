# How a book file is written

A book is one JSON file, saved as UTF-8, whose name ends in `.book.json`. `books/sample.book.json` is a short working example.

```json
{
  "format": "digital-textbook/1",
  "id": "my-book",
  "title": "My book",
  "author": "", "edition": "", "publisher": "", "isbn": "",
  "rights": "Who owns the text and how it may be used",
  "added": "What was added that is not in the printed book",
  "tools": { "4": ["plural"] },
  "sections": [],
  "vocab": [],
  "gloss": {}
}
```

`id` must be different for every book, because progress is saved under it. `rights` and `added` are shown on the home page.

## Sections

Each lesson or passage is one section, in the order it should appear.

```json
{ "id": "1", "n": "1", "title": "Simple sentences", "part": "lessons", "pg": 10, "b": [] }
```

| Field | Meaning |
| --- | --- |
| `id` | Used in links. Lessons use their number; passages use `p1`, `p2` and so on |
| `n` | The number shown to the reader |
| `title`, `en` | The title, and its English when the title is in Urdu |
| `part` | `lessons`, `practice` (reading passages), `front` or `back` |
| `pg` | Page of the printed book |
| `b` | The blocks below, in order |

## Blocks

| `t` | What it is | Fields |
| --- | --- | --- |
| `head` | A heading | `x` text, `k` one of `rule`, `ex`, `note`, `text`, and `pg` |
| `sub` | A smaller heading | `x` |
| `p` | A paragraph | `x` |
| `pt` | A lettered or numbered point | `l` the label, `x` the text |
| `pairs` | Example sentences | `p`, a list of `[Urdu, English]` |
| `grid` | A table | `r`, a list of rows, and `dir`, `ltr` or `rtl` |
| `vocab` | A word list | `v`, a list of positions in the book's `vocab` |
| `items` | An exercise | `k`, `u` for Urdu or `e` for English; `s` the first number; `x` the sentences; `a` the answers, one for each sentence (leave it out if there are none) |
| `read` | A paragraph of a passage | `x` Urdu, `e` English |
| `say` | A line of a dialogue | `w` who speaks, `x` Urdu, `e` English |
| `verse` | A poem | `r`, a list of lines, each a list of half-lines |
| `ed` | An added note, shown as not from the book | `x` |

`fx` on an `items`, `read`, `say`, `p` or `pairs` block lists misprints as `[printed word, intended word]`.

Inside any text, `⟦ ⟧` marks a highlighted word, `⟨ ⟩` an underlined word and `⟪ ⟫` a struck-through word. In `pairs` and `grid`, a slash with a space on each side separates two lines.

Answers in `items`, the English in `read`, and `ed` blocks are always shown as added help, so that readers can tell them apart from the book's own words.

## Vocabulary

```json
{ "ur": "کتاب", "en": "book", "ty": "f", "s": "1", "tier": 1, "note": "" }
```

`ty` is `m`, `f`, `m/f`, `adj`, `adv`, `v`, `prep`, `conj`, `ques`, `imp` or `pron`. `s` is the section the word belongs to. `tier` is 1 for essential, 2 for recommended and 3 for no need to memorise. `note` gives the usual spelling when the book prints another one, and `usual` gives the type (such as `f`) that dictionaries give when the book lists another. Both are optional.

## Word meanings

`gloss` holds the meaning shown when a reader taps a word. Write each word without vowel marks.

```json
"gloss": { "کتابیں": ["books", "f"] }
```

## Grammar tools

`tools` places practice tools at the top of a lesson: `plural`, `adjective`, `possession`, `pronoun`, or `verb:` followed by `hab`, `uhab`, `cont`, `pcont`, `fut`, `past`, `perf` or `pperf`.
