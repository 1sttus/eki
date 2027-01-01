# Design

**Brand.** The name is written èki, lower case with the accent, also at the start of a sentence. The artwork is the owner's èki.space wordmark. `Logo` (never under 120 px wide) and `Symbol`, the short "è", are in `src/components/ui.tsx`. The browser icons are in `src/app`; `favicon.ico` holds the supplied pictures saved again with transparency, because Next.js refuses the supplied file. Market green `#00A35A` is for large shapes. Text and buttons use the deeper `#007A43`, because white on market green is too faint to read at small sizes (3.3 to 1). Sun is `#FFC21A`, forest `#06331F` the text and dark ground, mint `#E3F6EA` the pale ground. Plus Jakarta Sans, the brand's supporting typeface, for text, buttons and prices everywhere on èki. Large headings on the market's own pages are in Libre Caslon Condensed (`.market` in `globals.css`), and small ones stay in the sans.

**Three colours.** Green leads, yellow supports and red is the accent, as the owner's brand files say. `Stripe` shows them in that proportion under the header and over the footer. Large grounds are green or yellow, never red. Red is `#E1262D` (`#FF4D47` in the logo on dark grounds), and is for price cuts, warnings and small marks.

**A shop is an online store.** In `src/app/site/screens.tsx` and `src/components/store-front.tsx`:
- *The store picture.* Each shop is shown by the picture its owner uploads: the same one that stands at the top of their shop (`store_profiles.cover_id`). Until they upload one, `DefaultFront` draws the shop open on a computer and a phone, in its own colour and with its own goods, so no two are alike. Sellers change it on their shop's first page, in set-up or in the design editor.
- *The screens.* The market opens with several shops side by side, each with its name, its address and one real product. Pointing at one opens it wider. On a phone they slide under a finger.
- *The accent.* Small pictures in the list of categories have the shape and lean of the accent on the è, and straighten when pointed at.
- This replaced market stalls with awnings, which the owner found wrong for a digital market.

**Movement.** The landing page has two pieces, in `src/app/site/landing`. Three phones come up and open from the è, like apps, once. Then an order goes from a shop's screen to the customer's door as the page is scrolled: the drawing is SVG, and a small script passes the scroll position to CSS as `--load`, `--ride` and `--hand`. Without the script, or for someone who asks for less motion, the three steps stand side by side and nothing moves.

**The landing page and the market.** `/` says what èki is and shows the ways to use it: buy, sell, offer a service. Everything on sale is on `/market`, which is "Home" in the phone tabs and where a shopper lands after signing in.

**Policies.** `/policies` is one page of plain words, in `src/app/site/policies/page.tsx`, with the date it took effect. Its two main rules (sellers get paid before goods leave their hands, customers inspect before they pay) are repeated where people act on them: opening a shop, a seller's unpaid order, checkout, and the customer's order page.

**Shape.** Round buttons, and soft corners on pictures, screens and fields, as on the owner's brand sheet. Headings are bold. Buttons fill from the left when pointed at. The look follows the stylesheets of a shop template the owner supplied, rebuilt in èki's own code: none of its files are in this repository, because it includes paid icons.

**Shop designs.** Products come first: a photo of something for sale fills the first screen in every design. The frame (header, bag, footer, colours, typefaces) is in `src/modules/storefront/storefront.tsx`, the front pages in `homes.tsx` and, for designs made for one trade, `trades.tsx`, and the search and product pages, which all designs share, in `pages.tsx`. Each design sets `--page`, `--ink`, `--muted`, `--line`, `--tile` and `--card-r`. The shop's own colour comes through `--shop`, `--shop-strong` (dark enough for text), `--shop-tint` and `--shop-on`.

| Design | Idea | Faces |
| --- | --- | --- |
| Market (every new shop) | A full market in the shop's own colour: search, sections, big picture, price cuts, everything | Plus Jakarta Sans |
| Glow | One photo fills the stage, products float over it | Archivo, widened |
| Lounge | The name and the colour at full size, cards over the edge | Gabarito, Lexend |
| Gallery | Black, the first three pieces numbered and full screen | Libre Caslon Condensed, Familjen Grotesk |
| Atelier | Tall photos edge to edge, few words | Hanken Grotesk |
| Parlour | Navy opening, the caption crossing a tall photo, portraits of each section | Jost |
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

The eight for one trade are adapted from free MIT templates, credited in [third-party.md](third-party.md). 

**The design vault.** The table above is the *layouts*, which are code. What a seller chooses is a *design*: a row in `designs` that names a layout and may give it its own letters, corners and page colour, with a name, a sentence about it and the kinds of shop it was made for. Administrators add, change, publish and withdraw designs at `admin.eki.space/designs`, with no release. A layout nobody has drawn yet still has to be written in code first. A shop keeps a design that was withdrawn, and changing a design changes every shop that wears it. Sellers open the vault from "Design your shop", try a design on their own goods, and save when they like it.

**The cart.** One word everywhere: cart. The number on it counts things from every shop. It shows only when there is something to count, and pops when it changes. Products that need no size or colour can be added from any card with one tap.

**Phones.** Under 48rem wide, every page is a screen of an app. The parts are in `src/components/phone.tsx` and `tabs.tsx`, and wide screens show none of them.
- *Tabs at the foot.* The market has Home, Categories, Shops, Cart and Account. A shop has its own, in its own colours, whichever design it wears. A seller has Home, Orders, Products, Stock and More.
- *One bar at the top*, with the way back and the search box. On a front page the name scrolls away and the search stays.
- *Sheets slide up from the bottom* for the filters, the cart and "More". They are the browser's own popovers and dialogs, so they work before the page has loaded.
- *The main button stays in reach.* "Add to cart" on a product and "Check out" with one shop in the cart stay above the foot of the screen.
- *Home screen.* The market can be installed (`/app.webmanifest`). It still needs a connection: there is no offline copy.

**Figma.** The colours, letter styles, spacing and main parts are in the Figma file "èki design system and screens". The code is the source: change `globals.css` first, then the file.

**Captions.** Every shop opens with one. `captions.ts` holds three for each trade, and the first stands in until the seller writes their own.

**Say only what is true.** No made-up ratings, countdowns or "best sellers". "New in" is sorted by date, "Prices down" by the old price the seller entered.

**Pictures.** The stall and some sample goods are original 3D renders made for èki. The rest are from the Amazon Berkeley Objects dataset, credited on `/credits`. The files in `src/modules/storefront/previews` are screenshots of the real designs with sample goods, so retake them when a design changes.
