# Changing prices and texts

For the studio team. You need a Webflow login with access to the CMS. You never touch code.

Everything the estimator shows comes from four collections: **Pieces**, **Kiln Tiers**, **Extras** and
**Estimator Settings**.

## Change a price

1. In Webflow, open the CMS panel and choose **Kiln Tiers**.
2. Open the size, for instance **Half kiln**.
3. Type the new price in **Price**. Numbers only: `110`, not `$110`.
4. Click **Publish now**. Until you do, Webflow keeps your change as a draft and visitors still see the
   old price ([Webflow help](https://help.webflow.com/hc/en-us/articles/33961230697107-Save-and-publish-Collection-items)).
5. Open the website and add a few pieces. The estimate and the price table both show the new price.

## Where to change what

| I want to change | Collection | Field |
| --- | --- | --- |
| The price of a size | Kiln Tiers | Price |
| How much fits in a size | Kiln Tiers | Shelves (`0.5` is half a shelf) |
| Which service the visitor is told to book | Kiln Tiers | Booking service |
| How much room a piece takes | Pieces | Shelf area, Height class |
| An extra fee for a delicate piece | Pieces | Surcharge (`0` for none) |
| Other words people type for a piece | Pieces | Aliases, with commas in between |
| Stop offering a piece for a while | Pieces | Hidden, switched on |
| The glaze, cone 10 or rush charge | Extras | Amount |
| Whether an extra is a percentage or a fixed fee | Extras | Charge type |
| The line under the entry field | Estimator Settings | Promo text, Show promo |
| How wide the price range is | Estimator Settings | Range percent |
| The lowest price anyone pays | Estimator Settings | Minimum charge |
| Where the booking button goes | Estimator Settings | Booking URL |
| The number that gets the photos | Estimator Settings | Text number |

Some texts hold words in curly brackets, such as `{service}` or `{pieces}`. The estimator fills them in.
Write around them and leave the brackets as they are.

## Add a piece

1. In **Pieces**, create a new item and fill in **Name** and **Plural**.
2. **Shelf area**: measure the widest point both ways in inches, add half an inch to each, and multiply.
   A 4 inch mug is 4.5 x 4.5, so about 20.
3. **Height class**: Short fits under one shelf, Tall blocks two, Extra tall blocks three.
4. **Surcharge**: the extra fee, or `0`. A blank field hides the piece.
5. **Icon**: pick the closest drawing. Then click **Publish now**.

## Check your work

Add `?estimator-check` to the address of the page, for instance `https://your-site/?estimator-check`.
A panel lists every row the estimator read and every problem in plain words. A row with a problem is left
out, and the rest of the page keeps working.

| The panel says | What to do |
| --- | --- |
| Dinner plate: Shelf area is blank, so this piece is hidden. | Fill in Shelf area and publish the item. |
| Half kiln: Price is blank, so this tier is hidden. | Fill in Price soon. Loads of that size get the next larger price until then. |
| Full kiln costs less than Half kiln, which holds less. | One of the two prices is probably a typing mistake. |
| Booking URL is blank, so the booking button is hidden. | Paste the full address of the booking page, with `https://`. |
| "plate" is listed for Side plate and for Dinner plate. | Remove the word from Aliases of one of the two. |

## How a price is worked out

Three large bowls and a teapot:

| Step | Amount |
| --- | --- |
| Room: 3 bowls x 90 + 1 teapot x 64 = 334 sq in, which is 0.7 of a 480 sq in shelf | |
| The smallest size that fits is Full shelf | $48 |
| Surcharges: 3 bowls x $2 + 1 teapot x $3 | $9 |
| Total before the range | $57 |
| 10% either way is $51.30 to $62.70, rounded outward to $5 | **$50 to $65** |

Percentage extras are added to size and surcharges together. A total below the minimum charge is raised to it.
