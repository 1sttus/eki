# Design

**Brand.** The logo files are the owner's. Cobalt `#2336FF`, coral `#FF5A36`, mango `#FFC22E`, midnight `#0E1240`, white, set in Lexend. Coral and mango are for shapes and large type: on white they are too light for small text. `Logo` and `Symbol` are in `src/components/ui.tsx`. The bar of the symbol should run off the edge of whatever holds it.

**Shape.** One large rounded stage per view, pill buttons, white around it.

**Shop designs.** Products come first: a photo of something for sale fills the first screen in every design. The frame (header, bag, footer, colours, typefaces) is in `src/modules/storefront/storefront.tsx`, the front pages in `homes.tsx` and, for designs made for one trade, `trades.tsx`, and the search and product pages, which all designs share, in `pages.tsx`. Each design sets `--page`, `--ink`, `--muted`, `--line`, `--tile` and `--card-r`. The shop's own colour comes through `--shop`, `--shop-strong` (dark enough for text), `--shop-tint` and `--shop-on`.

| Design | Idea | Faces |
| --- | --- | --- |
| Glow | One photo fills the stage, products float over it | Archivo, widened |
| Lounge | The name and the colour at full size, cards over the edge | Gabarito, Lexend |
| Gallery | Black, the first three pieces numbered and full screen | Libre Caslon Condensed, Familjen Grotesk |
| Atelier | Tall photos edge to edge, few words | Hanken Grotesk |
| Counter | A menu: sections in reach, photo and add button on each row | Gabarito, Familjen Grotesk |
| Aisle | Search, sections and offers, then a tight grid | Gabarito, Familjen Grotesk |
| Runway (fashion) | The caption across the page and over the photo | Schibsted Grotesk, Host Grotesk |
| Grill (food) | Half photo, half caption, a chequerboard menu | Bricolage Grotesque, narrowed, Host Grotesk |
| Oven (bakery) | A tray of iced cards under a box lid | Bricolage Grotesque, Host Grotesk |
| Harvest (groceries) | Open and plain, every aisle a list | Host Grotesk |
| Signal (electronics) | One product in front of a white stage | Host Grotesk |
| Remedy (health) | Coloured folders with tabs | Gabarito, Instrument Sans |
| Locket (crafts) | One panel with a round window, pieces in arches | Source Serif 4, Instrument Sans |
| Depot (general) | Goods scattered round the caption, a list of departments | Host Grotesk |

The eight for one trade are adapted from free MIT templates, credited in [third-party.md](third-party.md). `catalogue.ts` says which trade each is for, and `categories.suggested_template` must agree with it. A test checks that.

**Captions.** Every shop opens with one. `captions.ts` holds three for each trade, and the first stands in until the seller writes their own.

**Say only what is true.** No made-up ratings, countdowns or "best sellers". "New in" is sorted by date, "Prices down" by the old price the seller entered.

**Pictures.** The stall and some sample goods are original 3D renders made for EKI. The rest are from the Amazon Berkeley Objects dataset, credited on `/credits`. The files in `src/modules/storefront/previews` are screenshots of the real designs with sample goods, so retake them when a design changes.
