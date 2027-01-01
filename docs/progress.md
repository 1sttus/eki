# Progress

A feature is marked done only when it works end to end and a test covers it.

| Phase | State |
| --- | --- |
| 1. Foundation | Live. Shop addresses wait for the wildcard certificate |
| 2. Storefront engine | Built and tested |
| 3. Business management and checkout | Built. Online payment waits for a Paystack account |
| 4. Subscriptions | Not started |
| 5. Marketplace, part one | Built and tested, except the assistant's own answers. See below |
| 6. Marketplace, part two | Not started |
| 7. Dispatch | Started: accounts for delivery people, asking and answering. No live map |
| 8. Adverts | Not started |
| 9. 3D mall | Not started |

Phases 1 to 5 make the first release.

## Phase 1: Foundation

**Works and tested**
- Accounts through Clerk: sign-up, email confirmation by code, sign-in, an extra code on a new device, sign-out, password reset. Tested against Clerk's real test instance
- Setup in eight steps (the account, then seven steps for the shop) that saves progress and can be resumed
- Shop addresses: live availability check, reserved names, and a 90-day redirect after a change
- Six designs (Glow, Lounge, Gallery, Atelier, Counter, Aisle), logo upload with a suggested colour, and basic products with photos
- Public shop pages, preview, opening and closing a shop
- Keeping shops apart, at the page, database and key level
- Administration: totals, search, suspend and reinstate, activity log, compulsory two-step sign-in with backup codes

**Live and checked:** the app runs on Vercel in Frankfurt, reaches the Supabase database, and serves eki.space over HTTPS.

## Phase 2: Storefront engine

**Works and tested**
- Shops with their own header, search, sections, sorting, product pages and footer, in six designs
- Several photos for each product, old prices with the saving, stock warnings, and products shown first
- A bag that sends one order message to the seller on WhatsApp, or by email when there is no phone number
- Photo studio: cuts the product out of its background, evens out the light and sets it in one of six scenes. The seller's own photo is kept
- Visual editor: design, colour, cover photo and words, with a live preview. Nothing changes for visitors until it is saved
- Labelled sample goods in the preview of a shop with no products. Visitors never see them
- Product details for search engines and link previews

**Not tested**
- The photo studio on a wide range of real product photos. Thin, see-through and shiny things are the hardest to cut out
- An email landing in a real inbox. The tests use Clerk's test addresses, which send nothing
- Shop addresses like name.eki.space on the live site, which need a wildcard certificate. See step 3 in deployment.md. Shops also open at eki.space/shop/name, which needs nothing
- Clerk's bot check and its lock after repeated tries
- Behaviour under heavy traffic

**Known limits**
- An order sent on WhatsApp is a message. It is not recorded in èki, and the shop can write the sale down afterwards
- A shop page shows up to 200 products
- The studio takes 60 new photos a day for each shop, and works on one photo at a time on each server
- Uploads are limited to 4 MB because Vercel refuses more than 4.5 MB. The browser shrinks larger photos first
- Photos are stored in the database until object storage is set up
- Clerk's test instance allows 100 accounts and shows a warning in the browser console. The live one does neither
- There is no background worker. The database calls `/hooks/check` every ten minutes instead
- Categories and countries are data, but have no administration screen

## Phase 3: Business management and checkout

**Works and tested**
- Checkout: delivery areas or collection, discount codes, bank transfer and pay on delivery. The server works out every total
- Stock is held when an order is placed, so the last item sells once. Unpaid orders give it back
- Orders from new to completed, with cancelling, recording refunds, invoices and receipts
- An order page for the customer, reached by a private link
- Products with sizes, colours or other choices, each with its own price and stock. Tags, hiding, and adding products from a spreadsheet
- Stock, customers, discount codes, sales figures by date, and downloads
- Staff invitations and five roles, following the agreed table
- Settings for delivery, payment, hours, search results and notifications
- Removing a customer's personal details while the sale stays

**Written, but tested only against a stand-in**
- Paystack: connecting a shop's bank account, paying, signed messages, late payments and refunds. No request has reached Paystack itself
- Order emails through Resend. None has been sent

**Before online payment opens**
1. Test every step with a Paystack test key.
2. Get Paystack's written answer on whose balance pays for a refund when a payment was split. Until `PAYSTACK_LIVE_CONFIRMED` is `yes`, a live key is ignored.
3. Pay, deliver, settle and refund a real ₦100 order.

**Not built**
- Checking a seller's phone number before they take online payments
- Moving sections around on the shop's home page, and choosing the menu
- Flash sales and campaigns
- Letting a customer download their own data without asking the shop

## Phase 5: Marketplace, part one

Brought forward before subscriptions.

**Works and tested**
- The front page of èki: newest products, at most four from each shop, then the shops themselves, and search across all of them
- Every shop also opens at eki.space/shop/name. The old landing page for sellers is at /sell
- One account for everyone. Looking around needs none, ordering does, and the bag survives signing up. The database refuses an order that does not belong to the person placing it
- "Your orders" across every shop
- Receipts: the customer's own once an order is paid, and one for sales made in person, which take stock and count in the figures. Print, save as PDF or send by WhatsApp
- Riders: the shop delivers and names its rider, or lets customers send their own and name them
- Six demo shops, one of them for services, marked on every page, card and receipt. They come after real shops and do not use up their owner's five

- New buyers create an account as the first step of checking out, with signing in one tap away
- The front page advertises a free shop with its own address, and carries the name typed there into sign-up
- èki's own pages (market, sign-in, dashboard) follow the owner's shop template, in the èki.space brand colours: green, sun yellow and forest, with square corners
- Fifteen shop designs, eight of them new and made for one trade each. A new shop is offered its trade's design first
- Every shop opens with a caption, suggested by trade until its owner writes one

**Written, but tested only against a stand-in**
- The shopping assistant. The tests check that it shows only products its search found, stops after a few rounds and keeps to its limits. Without it, the same box is a plain search and says so

**Not built**
- Paid and premium places on the front page
- Following a rider on a map, which is phase 7
- Reviews, favourites and following a shop

## Stage 0 of the audit plan: Repairs

**Works and tested**
- A bank transfer order cannot be sent out or handed over until the seller confirms the money
- An accepted order that is never paid closes when its time runs out, and its goods go back in stock
- A refund can put the goods back in stock, once
- One person can try ten wrong discount codes an hour
- Addresses that end in a backslash show "not found"
- The order download reads only the orders it lists
- Indexes for links between tables that had none (migration 0013)

**Outstanding**
- Browser journeys on GitHub, which need Clerk's test keys as repository secrets
- Own addresses for new shops, which need eki.space claimed in Vercel

## The market (asked for after the audit)

**Works and tested**
- èki's front page is laid out like a large online market: search with a category, departments, a picture for each kind of thing, price cuts, then every item from every shop in one grid
- Every product is filed under a department and a kind. èki chooses from the product's name, and the seller can choose instead. A lamp in a fashion shop is found with the lamps. Shop pages use the kind as the section when the seller gave none
- Search with categories, price limits, price cuts, hiding sold out goods, four orders and pages. All of it is in the address, so it can be shared and works without scripts
- A shop's products join the market only after an administrator approves it and records its subscription. They leave by themselves after the last paid day. The database enforces this, so it covers the front page, search and the assistant
- Sellers ask from their dashboard and see where they stand, with the reason if refused. A shop's own address works either way
- Shops that were open before this were kept on the market with no last day

**Not built**
- Paying the subscription online, which needs Paystack. Until then an administrator records how it was paid
- A price for the subscription, which the owner of èki has to set

## Shop design, the vault and the cart (asked for after the market)

**Works and tested**
- The Market design, laid out like èki's front page in the shop's own colour. Every new shop opens in it, and every existing shop was moved to it. The audit log holds what each had before (`design.moved`)
- The design vault: administrators add designs from the sixteen layouts with their own letters, corners and page colour, and publish or withdraw them. Sellers look through them by kind of shop and try one before saving
- Someone with no shop lands on the market after signing in, with "Account" in the bar
- A cart number on the market that counts every shop, one-tap adding from product cards, and a cart page grouped by shop with a checkout for each

**Not built**
- One payment for several shops at once, which needs Paystack and comes after single-shop payment works live
- New layouts from the vault screen. A new layout is still written in code

## The phone view (asked for after the design vault)

**Works and tested**
- On a phone the market, every shop design, the account page and the seller's dashboard have tabs at the foot, one slim bar at the top and sheets that slide up
- Categories have a screen of their own
- Choosing nothing where a size or colour is needed now brings the choices into view
- The market can be kept on the home screen
- "Save rider" and "Place order" wait for the page to finish loading. Pressed earlier, they reloaded the page and lost what was typed
- The check that a shop's address is free tries again when the connection drops

**Known**
- Now and then a browser journey needs its second go at the "This address is free" step. It could not be made to fail on purpose, so its cause is not proven

**Not built**
- Working without a connection, and notices sent to the phone
- An app in the App Store or Google Play

## Stage 1 of the audit plan: Commerce engine

**Works and tested**
- Paystack sits behind one interface (`payments/gateway.ts`), so a second company can be added without touching orders
- Every order email is written to a queue in the same transaction as the change it tells about, then sent, and tried again when sending fails
- A customer can ask for a refund, and the shop agrees or refuses with a reason
- The administrator's payments page: payments that need a look, and emails that have not gone out

**Written, but tested only against a stand-in**
- Paystack and Resend. No request has reached either. Both wait for accounts

## Three brand colours, a moving landing page, and store pictures

**Works and tested**
- The owner's three-colour logo and icons, and red, yellow and green across the market
- A landing page that moves: three shops open on phones, and an order rides from a shop's screen to a door as the page is scrolled. It stands still for people who ask for less motion
- Shops are shown as online stores, no longer as market stalls, on every page of the market and in the Market design
- Sellers upload a picture of their store, change it or remove it. A default picture, made from the shop's own colour and goods, stands in until they do
- No database change: the store picture is the shop's cover photo

**Known limits**
- A store picture appears on the market as soon as it is uploaded. èki looks at a shop before letting it on, not at each new picture

## A landing page, fuller shops and policies

- eki.space opens with a landing page. The market moved to `eki.space/market`. Shoppers who sign in, the phone tabs and the saved app all open the market
- The Market design, which every new shop starts with, is rebuilt: an awning in the shop's colour, a large opening, sections, new in, price cuts, a row for each section and one large feature. Rows only appear when a shop has enough goods to fill them. The carousel is gone, because it hid goods behind arrows
- Every design now ends with a closer look at a few goods, in the seller's own words, and how buying from that shop works
- The Oven design no longer talks about baking, because shops that do not bake wear it
- `/policies`, in plain words. It is a draft until a lawyer has read it. No exclusion of blame removes a right that consumer law gives
- No database change

## The market street: a new look for eki.space

- The home page opens with shops side by side under awnings in their own colours, each with one real product in its window. The list of categories is large type with pictures in the shape of the accent on the è
- Products and shops stand on white with no boxes, on the home page, in search, in categories and in the list of shops. Large headings have their own typeface
- The free shop offer draws a stall with the name as it is typed, and the address it would get
- No database change. Shops keep the designs they have: this is the market's own look

## Ordering both ways, services, and sellers' own categories

**Works and tested**
- Every shop can be ordered from on èki and by WhatsApp, from the product page, the shop's cart and the market's cart. A new shop starts with collection and paying in person turned on, and so did existing shops that had set nothing. A shop that turned some ways on kept its own choices
- Services beside goods: no stock, a place where they are done (the shop, the customer, either, or online), and a booking with a day and time. A booking goes from new to booked to completed, and moves no stock
- Goods and services in one cart, when there is a way both can be had together. Otherwise the page says so before the customer fills anything in
- Seventeen kinds of service on the market, filed by their own words. Goods are never filed with services, or services with goods
- "Something else": a seller names a category for one product, or for the whole shop. It shows on the market under Other (or Services) as soon as something in it is on sale, and leaves when nothing is. Different capitals make one category

**Known limits**
- For services where a day is agreed, two people can ask for the same time, and the shop says yes to one. Services booked by time do not have this problem (see below)
- Administrators cannot rename or merge categories that sellers have named. Taking the shop off the market removes them
- Travel cost for a visit is added at checkout only for services booked by time, and only when the shop has set it

## Service shops: bookings, the line, packages and photo sessions

**Works and tested**
- What a shop is for is typed in the owner's own words. èki suggests what it knows, and files the shop there when the words match. Anything else becomes its own category on the market. A service shop also says how customers get it: by appointment, remotely as a job, a session then a delivery, or on an agreed day
- An appointment can be a call. It takes a free time like any other, the shop sends the link on the order page, and the customer also sees the time on their own clock
- Times after midnight are listed under the date they really are
- A shop starts with "I sell goods" or "I offer a service", then what it does most. That sets how its services are ordered. The seller can choose another way for each service
- By time or by joining the line (barbers, make-up, hair, nails, lessons): free times from the shop's hours, how many people work there, days off and travel. The database refuses a second booking for the same chair and time, even when both are sent at the same moment
- The line: the shop's pages, checkout and the customer's page show how many are ahead and about how long. The customer's page says when to leave and lets them say they have arrived. Visitors see only times, never names
- The owner's Bookings page: who is being served, who is next, walk-ins, people who did not come, closing the line, requests, coming days, and work by its due date
- Home visits: a charge set by the shop and shown before ordering, with travel time kept free around it. The shop always agrees a visit first
- Packages (design, video, websites, writing): up to three, compared side by side, each with a price, days, changes and what is included. Questions, messages, files, delivery, changes and accepting the work are on the order page
- Photo sessions: a time for the session, then favourites, then finished pictures
- Work is shown marked, and full files refuse to open, until the shop confirms payment. A link sent as the finished work is held back in the same way. One written in a message is not
- Files are checked by their content, up to 4 MB each, and removed 30 days after an order closes

**Known limits**
- èki does not hold the money between customer and seller, and takes no deposits. Both need Paystack to be live
- Waiting times are worked out from the length each seller gives. They are estimates
- No reviews, no choosing a particular barber, no paid extras on a package, and no link with Google Calendar
- Updates reach customers on their order page. Emails wait for Resend

## Delivery people

Waits for database steps 0018 and 0019 before it can be published.

**Works and tested**
- Anyone signs up from the front page or eki.space/deliver with their name, number, vehicle, plate and areas, and accepts the policies. An administrator approves or refuses with a reason. A new name, number or vehicle has to be approved again
- The shop, or the customer when they book the rider, chooses an approved person who is taking work and says what it pays. One open request for an order at a time. They can take it back until the goods are collected
- The person sees the shop, area, goods and pay first. The address and phone number open once they accept, and close when the delivery ends or èki stops them
- Unpaid goods cannot be marked as delivered. Goods that must be paid for first cannot be marked as collected either. For pay on delivery, the shop confirms the money while the person is at the door
- A shop's own rider can still be typed in by hand. Practice shops cannot book real people

**Decisions**
- What each side may see and do is enforced in the database: column grants, row rules, and two functions through which a person reads and moves only their own jobs
- èki never holds the delivery fee

**Known limits**
- No live map, no ratings, no check of identity papers. The administrator calls the person
- A request reaches the person on their page. The email waits for Resend
