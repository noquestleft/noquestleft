# GTA VI route review

This file contains **gameplay spoilers** in the expandable references. The in-app guide shows only the current step. The [official GTA VI site](https://www.rockstargames.com/VI) introduces the game. The route is a community interpretation. It uses [Gator Map](https://gatormap.com/) landmarks and third-party walkthroughs.

## What was checked

The December 12, 2026 review ran across all 91 existing guide steps in both editions. It checked stop coordinates and identifiers against the [hosted Leonida atlas](https://noquestleft.com/cartography/v1/leonida/layers.json). A matching pin verifies the atlas location. It cannot establish that an interior is open, which floor to visit or the exact moment an activity locks. Timing and room directions come from the sources below. No console playthrough was used for this review.

| Chapter | Guide steps | Steps with written routes (Standard) | Stop appearances | Optional detours | Steps with prominent notes |
| ------- | ----------: | -----------------------------------: | ---------------: | ---------------: | -------------------------: |
| 1       |          22 |                                   15 |               43 |               15 |                          6 |
| 2       |          11 |                                    5 |               23 |                5 |                          3 |
| 3       |          26 |                                   16 |               49 |               16 |                          7 |
| 4       |          25 |                                   11 |               21 |               12 |                          4 |
| 5       |           7 |                                    2 |                5 |                1 |                          0 |

Standard has 141 stop appearances across 49 steps and 49 optional detours, using 149 distinct pins. Ultimate adds one vehicle stop in chapter 5 and two optional vehicle inspections in chapter 2. A repeated check at a chapter boundary uses the earlier visit. A second copy of a book has its own location. The in-game reading counter only credits a new title once.

Blue pins labelled +1, +2 and so on belong to **Optional detours**. Expand that section on the map or open the Missions tab. Tapping a label focuses its pin. A check records an atlas visit, independent of the main route counter and the required checklist. Detours never widen the initial map view, redirect the next main stop or change a chapter deadline. Follow the stated conditions before visiting a restricted area.

A blank route suppresses automatic suggestions during a restricted sequence. A step can still offer explicitly timed detours before the sequence begins. Existing checklist deadlines remain in force.

## Decisions on nearby points

The first scan of revision `b23a25d` identified 92 distinct additional pins within 60 atlas units of a precise origin or written stop. Of these, 10 became route stops and 42 became optional detours (40 in Standard). The remaining 40 comprise 23 variable rewards or encounters, six map references, five separate secrets, three probable duplicates, two unconfirmed reports and one later interaction with no practical return stop. The guide deliberately keeps uncertain locations out of mandatory checks.

Adding new locations exposed 21 more pins in successive scans (14, six and one). Those contributed one more stop and nine more detours. The other 11 are map references, random rewards or unresolved records. Across both passes, 62 of 113 reviewed points are scheduled in Ultimate and 60 in Standard. The evidence is editorial and can change with a new atlas or game patch.

<details>
<summary>Decision log and source links (gameplay spoilers)</summary>

[Open the decisions by atlas ID](route-decisions.json). Entries 1–92 correspond to the first scan. Entries 93–113 were found while checking new stops. Each entry records the coordinates, disposition, rationale and source links. The step field identifies where a pin is suggested. A null step leaves it off the written route. The kinds `later` and `secret` can be scheduled if there is a suitable point in the story. A possible duplicate does not merge two save keys.

</details>

## Reproduce the review

Use a local copy of the hosted layers file. Keep atlas data and generated reports outside the repository.

```sh
node audit-routes.mjs /path/to/layers.json > /tmp/leonida-standard.json
node audit-routes.mjs /path/to/layers.json --ultimate > /tmp/leonida-ultimate.json
```

The script checks the atlas IDs and coordinates of every decision, verifies scheduled locations, and checks aliases and duplicate stops. It lists candidates up to 60 atlas units from each precise origin, written stop or detour. This radius is an editorial choice. It does not measure walking distance. `remainingCandidates` counts pins within range that are off the current edition’s route and detours, including reviewed exclusions. `unreviewedIds` lists only entries that still need decisions. Both editions have zero unreviewed pins in this scan. This says nothing about other layers, distant items, or whether every pickup works in game.

Atlas SHA-256 `f360e23c929bfb4eb9a46fc427b0c73c4fc135a255500b291e1a131ddf3b6d71`.

## Sources and judgment calls

The guide keeps uncertain deadlines advisory. Some websites use different chapter numbering. Step IDs refer to this guide. Some pages cover more than one chapter and may reveal future events.

<details>
<summary>Chapter 1 references</summary>

The order of the errands is a recommendation. The flower stall uses the game marker. The shop counter location in the atlas was checked separately from the house interior.

- 1-3, 1-20 · [The five readings at Jason’s house and the chapter cutoff](https://gta6-japan.com/en/guides/jason-house-five-books-chapter-one/)
- 1-3, 1-20 · [Fishing spots in Off the Hook](https://getvicekeys.com/guides/gta-6-off-the-hook-magazine-fishing-spots)
- 1-4, 1-5, 1-7, 1-9, 1-13, 1-16, 1-19 · [Push Square — Key Lento collectibles and secrets](https://www.pushsquare.com/guides/gta-6-key-lento-collectibles-and-secrets-walkthrough)
- 1-5 · [Keylento — Lab Fees and the Wonder Whale scan](https://www.keylento.app/en/wiki/lab-fees-walkthrough)
- 1-7 · [GTABase — Pipework and the cigar box](https://www.gtabase.com/gta-6/missions/pipework)
- 1-7 · [PowerPyx — Get Shirley’s Rum](https://www.powerpyx.com/gta-6-get-shirleys-rum-walkthrough/)
- 1-7 · [PowerPyx — Steal the Scooter](https://www.powerpyx.com/gta-6-steal-the-scooter-walkthrough/)
- 1-9 · [SixCentral — Marquise Bernard card](https://sixcentral.co.uk/guides/gta6-marquise-bernard-card)
- 1-10, 1-11 · [Shopping and delivery instructions after Feng Shui](https://allthings.how/gta-6-what-to-do-before-lucias-release/)
- 1-10, 2-3, 3-3, 4-8, 5-2 · [Reading spots and alternative copies](https://gtascoop.com/guides/gta-6-magazines-books-comics/)
- 1-10, 1-16, 2-4 · [Alternate reading locations and time-sensitive events](https://vifieldguide.com/guides/missables/)
- 1-11 · [Optional encounter at The Rusty Anchor](https://techwiser.com/gta-6-coming-home/)
- 1-12 · [GTA BOOM — Buck Me and Family Savings](https://www.gtaboom.com/gta-6-buck-me-walkthrough-29b0/)
- 1-13 · [VI Field Guide — Clean Up After Donnie and the tower scan](https://vifieldguide.com/walkthrough/clean-up-after-donnie/)
- 1-13 · [PowerPyx — Thelma and other Delights cards](https://www.powerpyx.com/gta-6-delights-dancers-collectible-card-set-locations/)
- 1-13 · [Badger tower fixed pickup and random box](https://gta6eggs.com/collectibles/collectible-cards)
- 1-14 · [Vice Keys — The Cowboy’s Prayer at Brian’s marina](https://getvicekeys.com/guides/gta-6-red-dead-book-location)
- 1-14, 1-15 · [GTA Playbook — Down to Earth and balcony meditation](https://gtaplaybook.com/gta6/answers/down-to-earth/)
- 1-15 · [GTA Hub — Remote Strike in Southwind](https://gtahubmap.com/en/locations/book-remote-strike/)
- 1-15 · [Jeffed Studios — Magazine and book locations](https://jeffed.studio/guides/gta-6/magazine-and-book/)
- 1-16 · [GTABase — Day Release and Lucia’s sunglasses](https://www.gtabase.com/gta-6/missions/day-release)
- 1-16 · [OmniSonOfGod — Yacht sunglasses interaction](https://www.youtube.com/watch?v=Wi6xEzx5ygQ)
- 1-16 · [Informant — Amie card at the Rusty Anchor](https://map.informant.gg/places/nine1nine-card-amie-pink)
- 1-16 · [GTA 6 House — Skunk Ape flyer locations](https://gta6.house/guides/gta-6-bigfoot-skunk-ape-locations-missions)
- 1-16, 1-17 · [The Games Wiki — Clock Out and the pickup deadline](https://thegameswiki.com/gta6/wiki/clock-out)
- 1-17 · [GTABase — Ring the Bell! and Rusty Anchor clothing](https://www.gtabase.com/gta-6/missions/ring-the-bell)
- 1-18 · [GTA After Dark — Donnie’s aviators](https://gtaafterdark.com/guides/clothing-077/)
- 1-18 · [WikiGTAVI — Flight schedule photo and SBW hangar](https://www.wikigtavi.com/guides/gta-6-donnies-cap-knife-sbw-stash)
- 1-18 · [GTA After Dark — SBW hangar stash](https://gtaafterdark.com/guides/hidden-package-138/)
- 1-19 · [The Games Wiki — Passion B.C. at Tiki Touchdown](https://thegameswiki.com/gta6/wiki/passion-bc)
- 1-19 · [MapMaster — Book and magazine locations](https://mapmaster.io/games/grand-theft-auto-6/guides/Magazine)
- 1-21 · [GTABase — Home Sweet Home, Tomás’s photo and Andy’s jacket](https://www.gtabase.com/gta-6/missions/home-sweet-home)
- 1-21 · [GamesRadar+ — Home Sweet Home](https://www.gamesradar.com/games/grand-theft-auto/gta-6-chapter-1-walkthrough/25/)

</details>

<details>
<summary>Chapter 2 references</summary>

Older atlas rows for two motel cards describe the same pickups as newer rows. The reception book uses an existing location from the scan layer. The guide treats it as reading material.

- 1-10, 2-3, 3-3, 4-8, 5-2 · [Reading spots and alternative copies](https://gtascoop.com/guides/gta-6-magazines-books-comics/)
- 1-10, 1-16, 2-4 · [Alternate reading locations and time-sensitive events](https://vifieldguide.com/guides/missables/)
- 2-3, 2-11 · [Starlet Motel cards and books](https://gtadojo.com/guides/chapter-2-collectibles-starlet-motel)
- 2-3, 2-11 · [Chapter 2 collectibles before Checking Out](https://gtadb.io/gta-6/guides/chapter-2-missables)
- 2-3, 2-9 · [Overnight Charges and the reception notices](https://www.gtabase.com/gta-6/missions/overnight-charges)
- 2-3 · [The Johnsons and Foiled at Alpha](https://gtaafterdark.com/guides/comics-008/)
- 2-3, 3-15 · [Magazine, book and comic locations and repeat copies](https://www.powerpyx.com/gta-6-all-magazines-books-comics-locations/)
- 2-4 · [Girls’ Trip and Harley’s card](https://gtavicodex.com/en/missions/girls-trip)
- 2-4 · [Harley’s booth in Delights](https://gtaafterdark.com/guides/collectible-card-024/)
- 2-4 · [Vicki’s optional performance after Girls’ Trip](https://gta6bible.com/how-to-watch-vickis-missable-performance-at-delights-gta-6/)
- 2-4, 2-10, 3-1 · [Delights Dancers card locations and return timing](https://www.powerpyx.com/gta-6-delights-dancers-collectible-card-set-locations/)
- 2-7, 2-11 · [Behind on Payments and Lucia’s necklace](https://www.gtabase.com/gta-6/missions/behind-on-payments)
- 2-7, 3-10 · [Dunk’s tips after Slam Dunk](https://gta6solutions.com/en/wiki/walkthrough/the-addresses-provided-by-dunk/)
- 2-9 · [Reception brochure rack and map](https://gta6ops.com/walkthrough/overnight-charges/)
- 2-9 · [Poolside Dazzle style scan](https://gtaafterdark.com/guides/magazine-083/)
- 2-9 · [Missing Persons and the two approaches](https://www.pcgamer.com/games/grand-theft-auto/gta-6-missing-persons-locations/)
- 2-9 · [Square Specs pickup requirements](https://games.gg/grand-theft-auto-vi/guides/grand-theft-auto-6-how-to-get-reading-glasses-save-found-eyewear/)
- 2-10 · [Afternoon Delight and optional choices](https://www.gtabase.com/gta-6/missions/afternoon-delight)
- 2-10 · [Crowex Octane Orca at Kingpin Bowling](https://gta6.house/library/items/crowex-octane-orca-luxury-watch)

</details>

<details>
<summary>Chapter 3 references</summary>

Reports disagree about the exact point when the Snapmatic post disappears. The route recommends starting as soon as the post appears. The bank preparation is a reminder, not a guaranteed last chance.

- 1-10, 2-3, 3-3, 4-8, 5-2 · [Reading spots and alternative copies](https://gtascoop.com/guides/gta-6-magazines-books-comics/)
- 2-3, 3-15 · [Magazine, book and comic locations and repeat copies](https://www.powerpyx.com/gta-6-all-magazines-books-comics-locations/)
- 2-4, 2-10, 3-1 · [Delights Dancers card locations and return timing](https://www.powerpyx.com/gta-6-delights-dancers-collectible-card-set-locations/)
- 2-7, 3-10 · [Dunk’s tips after Slam Dunk](https://gta6solutions.com/en/wiki/walkthrough/the-addresses-provided-by-dunk/)
- 3-1 · [Welcome to Vice City and Bayside access](https://www.gtabase.com/gta-6/missions/welcome-to-vice-city)
- 3-2 · [Recording booth poster and High Rollerz](https://gta6versity.com/en/guides/gta-6-unique-playlists-poster-locations-sniper-of-la-perle-the-vault)
- 3-2, 3-8, 3-14, 3-17 · [1010 activation, viewpoints and garage reward](https://www.powerpyx.com/gta-6-all-1010-mural-locations/)
- 3-2, 3-14, 3-17 · [Snapmatic availability across three saves](https://rarethief.com/gta-vi-1010-murals-and-free-grotti-cheetah-guide/)
- 3-3, 3-26 · [Bayside books and lobby card](https://gtaclub.app/collectibles/two-pricks-in-the-bush/)
- 3-3, 3-26 · [Passion B.C. and the Chapter 3 cutoff](https://gta6.house/library/items/passion-b-c)
- 3-4, 3-26 · [Halifax’s first offer and the watch](https://www.powerpyx.com/gta-6-dubious-provenance-visit-the-antique-store-walkthrough/)
- 3-4, 3-26 · [Accepting the offer and the optional call](https://www.gtabase.com/gta-6/missions/dubious-provenance)
- 3-4 · [Timing of the first offer](https://heistbook.com/missions/dubious-provenance-evelyn-halifax/)
- 3-10 · [Swallow card at Lost Vista](https://sunsetguides.com/gta-6/guides/find-swallow-purple-card/)
- 3-10 · [General Surgeon card at Scattered Pines](https://sunsetguides.com/gta-6/guides/find-general-surgeon-pink-card/)
- 3-11 · [Climbing the Cellerichain and the third delivery](https://gta6.stunnastudiosja.com/guides/climbing-the-cellerichain)
- 3-15 · [Lethal by Design in the planning room](https://ragerly.com/en/gta-vi/locations/lethal-by-design-upstairs-in-credit-check)
- 3-17 · [Conservative timing for the 1010 photos](https://vifieldguide.com/collectibles/1010-murals/)
- 3-18 · [Security Expert bedroom watch](https://www.gtabase.com/gta-6/missions/security-expert)
- 3-18 · [Waning Sands watch and Endowed magazine](https://leonidawikis.com/en/collectibles/luxury-watches-styles/watch-waning-sands-mamey-circle-house)
- 3-18 · [Security Expert dresser and pickup timing](https://gta6ops.com/walkthrough/security-expert/)
- 3-20 · [Dravy Mease card outside Skeeter’s](https://lecentpourcent.fr/gta-6/carte-interactive/)
- 3-26 · [Bayside and the final chapter review](https://www.gtabase.com/gta-6/articles/things-to-do-before-the-last-mission-of-chapter-3-in-gta-6)

</details>

<details>
<summary>Chapter 4 references</summary>

Visits to the gym and hotel depend on free movement. The two airport detours come from atlas descriptions only. The guide does not treat them as exclusive to a mission.

- 1-10, 2-3, 3-3, 4-8, 5-2 · [Reading spots and alternative copies](https://gtascoop.com/guides/gta-6-magazines-books-comics/)
- 4-1 · [Ocean Beach and suite 701](https://www.gtabase.com/gta-6/missions/ocean-beach)
- 4-1 · [Princess Robot Bubblegum sculpture scan](https://gta6bugs.com/easter-eggs/princess-robot-bubblegum-statue)
- 4-2 · [Pool Day and the conversation with Eddie](https://gta6hub.app/missions/pool-day)
- 4-2 · [Help Me, Help You, Help Me at the hotel pool](https://leonidaguide.gg/en/map/poi/explore-vice-651/)
- 4-2, 4-8 · [Attend Eddie Acosta’s Party](https://www.gtabase.com/gta-6/missions/attend-eddie-acostas-party)
- 4-3 · [Lethal by Design at the Y Hotel](https://leonidaguide.gg/en/map/poi/explore-vice-644/)
- 4-3 · [Company Cars and the showroom scans](https://consolyte.gg/gta-6/wiki/missions/company-cars)
- 4-3 · [Dragon Gate Furia at the Y Hotel valet stand](https://www.vice.com/en/article/dragon-gate-furia-gta-6-location-free-supercar/)
- 4-3 · [Company Cars dealership and check-in](https://gtavimap.org/missions/company-cars/)
- 4-5, 4-7, 4-16 · [Bad Driver! and the Power Play deadline](https://gta.guide/gta-6/missions/bad-driver)
- 4-6 · [Body Copy at the Ajax Gym reception desk](https://allthings.how/how-many-collectibles-are-in-gta-6-and-where-to-track-them/)
- 4-7, 4-8 · [Collect Felipe’s Gift in Millport](https://gtaafterdark.com/guides/vehicle-felipes-80-impaler/)
- 4-8 · [Blood Sweat and Gear and the Trauma Floor book](https://gtaafterdark.com/field-desk/story/blood-sweat-and-gear-work-out/)
- 4-8 · [Anthony Poke II at Ajax Gym](https://map.informant.gg/places/liberty-city-wrath-card-anthony-poke-ii-deep-red)
- 4-9 · [Watch It and the Nola outfit choice](https://gta6hub.app/missions/watch-it)
- 4-12 · [Stockyard office near the planning room](https://gta6briefing.com/map/raul-planning-room)
- 4-12 · [Dirty Work and the Skyla card before returning to the alley](https://viced.gg/missions/dirty-work)
- 4-12 · [Skyla at the Velvet Palm reception desk](https://www.powerpyx.com/gta-6-americas-next-top-hooker-collectible-card-set-locations/)
- 4-13, 4-22 · [Airport sightings in the public terminal](https://gatormap.com/)
- 4-15 · [Fresh Evidence and the Jack of Hearts office](https://allthings.how/gta-6-fresh-evidence-walkthrough/)
- 4-15 · [High Rollerz in the recording booth hallway](https://thegameswiki.com/gta6/wiki/books-magazines-and-comics)
- 4-15 · [The Sniper of La Perle poster locations](https://www.gta6maxxing.com/content/gta-6-sniper-of-la-perle-poster-locations)
- 4-16 · [Tracy at the Vice-Dale Water Department](https://gta6ops.com/collectibles/delights-dancers-cards/)
- 4-24, 4-25 · [Chapter 4 mission transition after Sunset](https://www.powerpyx.com/gta-6-starting-from-zero-walkthrough)

</details>

<details>
<summary>Chapter 5 references</summary>

The table on the top floor uses the building as a reference because the atlas has no separate marker for this copy. The parking garage reward is edition-specific.

- 1-10, 2-3, 3-3, 4-8, 5-2 · [Reading spots and alternative copies](https://gtascoop.com/guides/gta-6-magazines-books-comics/)
- 5-1, 5-2 · [Taking Liberties and free access to the penthouse](https://www.gtabase.com/gta-6/missions/taking-liberties)
- 5-2 · [Orca and Remote Strike at Pegassi Residences](https://www.grand-theft-auto.fr/cartes/gta-6/planques/pegassi-residences/)
- 5-2 · [Lights, Camera, Affirmative Action on Penthouse Level 3](https://thegameswiki.com/gta6/wiki/lights-camera-affirmative-action)
- 5-3 · [VC Baby and the optional drive](https://gta6wiki.wiki/wiki/vc-baby)
- 5-4 · [Ichiro Yamada in Terminal E during Doggie Bag](https://thedailycheckpoint.com/gta-6-collectible-card-locations/)
- 5-4 · [Liberty City Swingers card in the Port VC storage room](https://gta.exputer.com/gta-6/collectibles/collectible-card-locations/)
- 5-4 · [Terminal E shelves and storage table](https://thegameswiki.com/gta6/wiki/doggie-bag)
- 5-4 · [Terminal E watch location](https://gtaafterdark.com/guides/luxury-watch-022/)
- 5-5 · [Honest Abe and the return of free roam](https://kamilsiedlikowski.pl/en/check/gta-6/missions/honest-abe/)
- 5-5 · [Ultimate Edition Preziosa Cheetah on Parking B1](https://solucemode.com/en/guides/grotti-cheetah-95-location/)
- 5-6, 5-7 · [The last chance to postpone the finale](https://thegameswiki.com/gta6/wiki/chapter-5-guide)

</details>
