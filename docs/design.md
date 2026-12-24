# Design

**Brand.** The logo files are the owner's. Cobalt `#2336FF`, coral `#FF5A36`, mango `#FFC22E`, midnight `#0E1240`, white, set in Lexend. Coral and mango are for shapes and large type: on white they are too light for small text. `Logo` and `Symbol` are in `src/components/ui.tsx`. The bar of the symbol should run off the edge of whatever holds it.

**Shape.** One large rounded stage per view, pill buttons, white around it.

**Shop designs.** Each has its own layout and typefaces, set in `src/modules/storefront/storefront.tsx`. All of them take the shop's colour through `--shop`, `--shop-strong` (dark enough for text), `--shop-tint` and `--shop-on`.

| Design | Idea | Faces |
| --- | --- | --- |
| Glow | One photo fills the stage, products float over it | Archivo, widened |
| Lounge | The name and the colour at full size, cards to swipe | Gabarito, Lexend |
| Gallery | Black, one numbered piece per screen | Libre Caslon Condensed, Familjen Grotesk |
| Atelier, Counter, Aisle | Large photos, a menu, a tight grid | Gabarito, Familjen Grotesk |

**Pictures.** The stall and the sample goods are original 3D renders made for EKI. The files in `src/modules/storefront/previews` are screenshots of the real designs with sample goods, so retake them when a design changes.
