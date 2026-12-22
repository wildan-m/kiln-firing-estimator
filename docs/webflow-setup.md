# Setting up the estimator in Webflow

For the person who builds the site. You need a paid Site plan or a paid Workspace, because Webflow offers custom
code only there ([Webflow pricing](https://webflow.com/pricing)).

1. [Create the collections](#1-create-the-collections)
2. [Place the estimator](#2-place-the-estimator)
3. [Add the four lists](#3-add-the-four-lists)
4. [Paste the code](#4-paste-the-code)
5. [Publish and check](#5-publish-and-check)
6. [Match your brand](#6-match-your-brand)
7. [Structured data](#7-structured-data)
8. [Click tracking](#8-click-tracking)
9. [Webflow limits that matter here](#9-webflow-limits-that-matter-here)

## 1. Create the collections

The folder `cms/` holds one CSV file per collection. Create each collection with the name and the field types
below, then import its file: **CMS panel > collection > Import**, confirm the header row, map each column to the
field with the same name. Steps and rules are in Webflow's
[import guide](https://help.webflow.com/hc/en-us/articles/33961290794771-How-do-I-import-content-into-the-Webflow-CMS).

Name and Slug exist in every Webflow collection, so you do not create them. Field names have to match exactly.

### Pieces (`pieces.csv`)

| Field | Type | Use |
| --- | --- | --- |
| Name | Plain text | Shown on the tile. Matched when a visitor types |
| Slug | Plain text | Keeps a visitor's load while they browse |
| Plural | Plain text | "3 large bowls". Name plus "s" when blank |
| Aliases | Plain text | Other words for the piece, separated by commas |
| Shelf area | Number | Square inches one piece takes, with a gap around it. Required |
| Height class | Option | Short, Tall or Extra tall: blocks 1, 2 or 3 shelf levels. Required |
| Surcharge | Number | Added for every piece of this kind. 0 for none. Required |
| Icon | Option | Mug, Tumbler, Bowl, Plate, Platter, Teapot, Pitcher, Jar, Planter, Vase, Floor vase, Tile, Figurine or Pot |
| Order | Number | Sorts the tiles. Set it as the sort order of the list |
| Hidden | Switch | On takes the piece off the page |

### Kiln Tiers (`kiln-tiers.csv`)

| Field | Type | Use |
| --- | --- | --- |
| Name | Plain text | Shown on the ticket and beside the kiln |
| Slug | Plain text | Used in click tracking |
| Shelves | Number | Shelves in this size, for instance 0.5 or 2.5. Required |
| Price | Number | Firing price for this size. Required |
| Booking service | Plain text | The service to choose on the booking page |
| Description | Plain text | "About 24 mugs or 4 dinner plates" |

### Extras (`extras.csv`)

| Field | Type | Use |
| --- | --- | --- |
| Name | Plain text | Shown on the switch and in the price |
| Slug | Plain text | Keeps the choice while the visitor browses |
| Charge type | Option | Percent or Flat. Required |
| Amount | Number | 40 is 40% or a flat 40, depending on Charge type. Required |
| Description | Plain text | Second line on the switch |
| Kiln effect | Option | None, Glaze (dips the pieces in the drawing) or Heat (hotter glow) |
| Order | Number | Sorts the extras. Set it as the sort order of the list |

### Estimator Settings (`estimator-settings.csv`)

One item only.

| Field | Type | Use |
| --- | --- | --- |
| Name | Plain text | Label for staff |
| Slug | Plain text | Made by Webflow |
| Studio name | Plain text | Shown in the photo dialog |
| Town | Plain text | For the structured data in step 7 |
| Region | Plain text | For the structured data in step 7 |
| Currency code | Plain text | USD, CAD, GBP and so on |
| Area unit | Plain text | Shown after areas: sq in |
| Shelf area | Number | Usable area of one shelf. Required |
| Shelves per kiln | Number | Shelves in one kiln load. Required |
| Range percent | Number | 10 shows prices 10% either way |
| Rounding step | Number | 5 rounds the range outward to steps of 5 |
| Minimum charge | Number | The low end never goes below this |
| Promo text | Plain text | Line under the entry field |
| Show promo | Switch | Off hides the promo line |
| Booking URL | Plain text | Address of the booking page, with https:// |
| Booking button | Plain text | Text of the booking button |
| Booking line | Plain text | Line above the button. Fills in {service} and {tier} |
| Several loads title | Plain text | Heading for a load that needs more than one kiln |
| Several loads line | Plain text | Line above the button for such a load. Fills in {loads} and {service} |
| Text number | Plain text | Phone number for photos, with country code |
| Photo button | Plain text | Text of the photo button |
| Photo prompt | Plain text | Shown for a piece without a price. Fills in {piece} |
| Photo message | Plain text | The prepared text message. Fills in {pieces} |
| Entry hint | Plain text | Placeholder of the entry field |
| Empty message | Plain text | Heading of the ticket while the kiln is empty |
| Estimate note | Plain text | Small print under the price |

The import has two rules to know about. A Number column with letters, symbols or commas cannot be mapped, and a
Switch column needs exactly two different values. Estimator Settings has one row, so **Show promo** cannot be
mapped: create the switch first, leave the column out of the import and set it by hand.

## 2. Place the estimator

Add a Div Block where the estimator should show and give it the ID `kiln-estimator`
(**Element settings > ID**). Put the page heading and one line of text inside. The script keeps both at the top of
the estimator, and they stay readable for search engines and for visitors without JavaScript.

## 3. Add the four lists

Add four Collection Lists anywhere on the same page. They only carry content and never show. For each list:

1. Select the **Collection List Wrapper** and add the custom attribute `data-kiln-collection` with the value from
   the table.
2. Put one Div Block inside the Collection Item.
3. On that Div Block add one custom attribute per field and connect its value to the field with the purple dot
   ([custom attributes](https://help.webflow.com/hc/en-us/articles/33961389460115-Custom-attributes)). The attribute
   is `data-` plus the field name in lower case, with hyphens for spaces: Shelf area becomes `data-shelf-area`.
4. Set the rules in the last column.

| Collection | `data-kiln-collection` | Fields to leave out | Rules |
| --- | --- | --- | --- |
| Pieces | `pieces` | Order, Hidden | Sort by Order. Div Block visible when Hidden is off |
| Kiln Tiers | `kiln-tiers` | none | none |
| Extras | `extras` | Order | Sort by Order |
| Estimator Settings | `estimator-settings` | Town, Region, Show promo | Limit to 1 item. Put `data-promo-text` on a second Div Block inside the first, visible when Show promo is on |

A Switch field cannot be connected to an attribute
([Webflow wishlist](https://wishlist.webflow.com/ideas/WEBFLOW-I-33500)), so Hidden and Show promo work through
[conditional visibility](https://help.webflow.com/hc/en-us/articles/33961341008915-Switch-field) instead.

If the attribute menu does not offer one of your fields, put a Text Block inside the Div Block, connect its text to
the field, and give it the custom attribute `data-field` with the field name as value, for instance `height-class`.
The script reads both forms.

The published result for one piece looks like this:

```html
<div data-kiln-collection="pieces" class="w-dyn-list">
  <div role="list" class="w-dyn-items">
    <div role="listitem" class="w-dyn-item">
      <div data-name="Large bowl" data-slug="large-bowl" data-plural="Large bowls" data-shelf-area="90"
           data-height-class="Short" data-surcharge="2" data-icon="Bowl" data-aliases="serving bowl"></div>
    </div>
  </div>
</div>
```

The price table on the page is a normal, visible Collection List of Kiln Tiers. One item feeds both.

## 4. Paste the code

1. Run `npm install` once, then `npm run build`.
2. Copy the whole content of `dist/embed.html`.
3. Add a Code Embed directly after the Div Block from step 2 and paste.

`npm run size` checks that the embed fits. The Designer shows a placeholder where the code sits. The estimator runs
in Preview and on the published site.

## 5. Publish and check

Publish the site and open the page with `?estimator-check` at the end of the address. The panel lists every row that
was read. It should say "No problems found." The panel is for staff, but it shows nothing that is not already in the
published page.

## 6. Match your brand

The estimator uses the font of the page. Set these variables on the body or on any parent element to change its
colours:

| Variable | Used for | Built-in value |
| --- | --- | --- |
| `--kiln-accent` | Buttons, chosen pieces, glaze | `#1f429b` |
| `--kiln-ink` | Text and outlines | `#2a1a13` |
| `--kiln-paper` | Tiles and ticket | `#f6f6f2` |
| `--kiln-ground` | Colour of the section behind the estimator | `#d5a98c` |

White text sits on the accent colour, so pick one that is dark enough.

## 7. Structured data

Search engines read the studio's details from a block of JSON-LD. Put a second Code Embed inside the Collection Item
of the Estimator Settings list, paste this block, and replace each word in square brackets with a reference to the
field. The code editor has a [connect button](https://webflow.com/updates/use-component-props-in-custom-code) for
that.

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "[Studio name]",
  "telephone": "[Text number]",
  "address": {
    "@type": "PostalAddress",
    "addressLocality": "[Town]",
    "addressRegion": "[Region]"
  }
}
</script>
```

## 8. Click tracking

The estimator reports five actions to `window.dataLayer` for Google Tag Manager, and calls `gtag` when the page has
it. No cookie is set, and nothing a visitor types is sent.

| Event | When | Details |
| --- | --- | --- |
| `kiln_first_piece` | First piece in an empty kiln | piece, method (tap or typed) |
| `kiln_estimate_shown` | A price stayed on screen for about a second | tier, loads, low, high |
| `kiln_booking_click` | Booking button used | tier, loads, low, high, service, placement (ticket or bar) |
| `kiln_text_click` | Photo button used | placement (link or qr) |
| `kiln_unknown_piece` | A typed piece has no price | quantity |

Campaign values in the address (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `utm_id`) and
ad click ids (`gclid`, `gbraid`, `wbraid`, `fbclid`, `msclkid`, `ttclid`) are kept for the browser session and added
to the booking link, so the booking tool can tell where a client came from. The script has to be on the page where
the visitor lands. Paste the embed on other landing pages too: without the Div Block it only keeps these values.

## 9. Webflow limits that matter here

| Limit | What it means for the estimator | Source |
| --- | --- | --- |
| 50,000 characters in a Code Embed | The embed uses about 47,500. `npm run size` checks it | [Webflow update](https://webflow.com/updates/increased-custom-code-character-limit) |
| 100 items in a Collection List | Room for 100 pieces. For more, add a second list with the same attribute and an offset of 100 | [Collection List settings](https://developers.webflow.com/designer/reference/element-settings/collection-list-settings) |
| 40 Collection Lists on a page | The estimator uses four | [Content limits](https://help.webflow.com/hc/en-us/articles/33961370432275-Dynamic-content-limits) |
| 60 fields in a collection | Estimator Settings has 26 | [Webflow developers](https://developers.webflow.com/data/docs/working-with-the-cms/manage-collections-and-items) |
