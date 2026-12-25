<div align="center">

<img src="public/brand/logo.webp" width="420" alt="Wanderlot">

**Buy the world. Bankrupt your friends.**

A property trading board game for two to six players. It runs in the browser, in 3D or 2D, and it's free.

### [Play it now →](https://wanderlot.prodhosh3.workers.dev)

<a href="https://wanderlot.prodhosh3.workers.dev"><img src="docs/play.webp" width="800" alt="A clay panda throws the dice, hops to New York and buys it, and a crate drops in with the deed"></a>

</div>

Pick a fox, a panda, an axolotl or one of nine other clay animals and dress it how you like. You travel a loop of 22 cities, buy the ones you like, argue over the ones you don't, and keep going until everyone else is broke.

Send a friend the room link and they are in. No account and nothing to install.

## See it

<div align="center">

**A living city in the middle of the board**

<img src="docs/city.webp" width="800" alt="The camera circles a small city with moving traffic, a raised railway, landmarks, offices and cranes building the word Wanderlot">

</div>

|                                                                                                                  |                                                                                                                                               |
| :--------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------: |
|                                         **Fight over a city at auction**                                         |                                                         **Make deals you'll regret**                                                          |
| <img src="docs/auction.webp" alt="Four animals bid for New York and every bid stacks up in the bidder's colour"> |                        <img src="docs/trade.webp" alt="A trade is accepted, and the title deeds and cash swap sides">                         |
|                                                 **Build hotels**                                                 |                                                          **Get airlifted to prison**                                                          |
|                          <img src="docs/hotel.webp" alt="A hotel goes up in Shanghai">                           |            <img src="docs/prison.webp" alt="A helicopter carries a dog in a straw hat across the island and drops it behind bars">            |
|                                                 **Draw a card**                                                  |                                                           **Dress your character**                                                            |
|                <img src="docs/card.webp" alt="A Treasure card rises from the board and pays out">                |                           <img src="docs/studio.webp" alt="A dog tries on a crown, a cap, star glasses and a cape">                           |
|                                     **Switch to 2D in the middle of a turn**                                     |                                                            **Play on your phone**                                                             |
|          <img src="docs/flat.webp" alt="The 3D board becomes a flat one, and the dice roll across it">           | <img src="docs/phone.jpg" width="170" alt="The board on a phone"> <img src="docs/phone-trade.jpg" width="170" alt="A trade offer on a phone"> |

## Features

|                         |                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Online rooms**        | Share a link or a six letter code. Up to six people, and bots can fill the empty seats.                                                                                |
| **One screen**          | Pass a laptop around, or play alone against bots.                                                                                                                      |
| **3D and 2D**           | Switch at any time, even in the middle of a turn.                                                                                                                      |
| **A living city**       | Cars, a tram and a freight train run through it, cranes swing and a rocket takes off when you pass Start. The big letters in the middle rise as the table buys cities. |
| **Look around**         | Drag or swipe with two fingers to turn the board, and pinch or scroll a mouse wheel to zoom. On a phone, one finger turns and two zoom.                                |
| **Real dice**           | Hold to shake, let go to throw. They land right beside your piece. The server picks online numbers.                                                                    |
| **Two card decks**      | 32 cards, each with its own picture. They burst out of a gift box or a treasure chest.                                                                                 |
| **Landing odds**        | Every space shows how often it gets landed on, measured by playing 600,000 turns.                                                                                      |
| **Auctions**            | Skip a city and the whole table can bid for it, with every bid stacked up in the bidder's colour.                                                                      |
| **Trades**              | Lay title deeds and cash on a table split in two, see what each side is worth, and get a warning before you hand someone a full set.                                   |
| **Houses and hotels**   | 32 houses and 12 hotels for the whole table. When they run out, they run out.                                                                                          |
| **Prison**              | A helicopter picks you up and bars drop over you. Pay, use a pass or roll doubles to get out.                                                                          |
| **Your own character**  | Twelve animals with outfits, hats, glasses, gear, fur and eye colours. They walk, cheer, sulk and lie back on Vacation.                                                |
| **Classic numbers**     | The prices, rents, taxes and card effects of the classic board, with our own cities and jokes.                                                                         |
| **Every screen**        | Its own layout for desktops, tablets, and phones held upright or sideways.                                                                                             |
| **Your rules**          | Starting cash, double rent, vacation cash, auctions, mortgages, even building, and rolling for who starts.                                                             |
| **Dropped connections** | Refresh, lose signal or close the tab and your seat is still yours. A bot covers for you.                                                                              |
| **Sound**               | Everything you hear is made in code. There are no audio files.                                                                                                         |

## Tech stack

| Part         | Built with                                                |
| ------------ | --------------------------------------------------------- |
| 3D world     | Three.js, with every model built in code                  |
| Animation    | GSAP                                                      |
| Dice         | Real throws, recorded once with the Rapier physics engine |
| Interface    | Plain JavaScript and CSS                                  |
| Online rooms | Cloudflare Workers and Durable Objects over WebSockets    |
| Build        | Vite                                                      |
| Tests        | Node test runner and Playwright                           |

## How it works

The rules live in `game/` and know nothing about screens or networks. Give them a position and a move, and they return the next position and a list of what happened. The browser plays that list as animation.

Online, those same rules run on the server. Each room is one Durable Object that owns the board, the dice and the bots. A browser can only ask to make a move, so editing the page gets you nowhere. Every move is saved before anyone sees it, so a room picks up where it left off after a restart.

```
game/     rules, bots, lobby and online rooms, with no outside dependencies
worker/   the server: room codes, connections, limits and saving
src/      the browser: 3D world, 2D board, interface and sound
test/     rules, hostile input, a live server and real browsers
tools/    screenshots, landing odds and checks for the 3D view
```

### Keeping it fair

- Dice and card order never leave the server, and the randomness is fresh for every move.
- Seats are tied to a random key in your browser. The server only stores a hash of it.
- Requests from other websites are refused, and floods and oversized messages are cut off.
- Bots play 256 full games in the tests, across every mix of rules, and every dollar has to add up.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5391.

| Command                | What it does                                                      |
| ---------------------- | ----------------------------------------------------------------- |
| `npm test`             | Rules, bots and online rooms                                      |
| `npm run test:server`  | Attacks the built server, then crashes it in the middle of a game |
| `npm run test:browser` | Full games in Chrome, online and on one screen                    |
| `npm run lint`         | Code checks                                                       |

## Deploy it

It runs on Cloudflare Workers. Sign in once with `npx wrangler login`, then:

```bash
npm run deploy
```

That checks the code, runs the tests, builds the game and publishes it.

## Contact

<img src="public/brand/maker.webp" width="96" align="left" alt="Prodhosh's profile picture">

Made by [Prodhosh V.S](https://github.com/PRODHOSH). Found a bug or have an idea? Write to [hello@prodhosh.me](mailto:hello@prodhosh.me).

<br clear="left">

## Credits

Wanderlot is an original game inspired by classic property trading board games. The logo, icons, city and card pictures were made with AI. Type is set in [Fredoka](https://fonts.google.com/specimen/Fredoka) and [Onest](https://fonts.google.com/specimen/Onest).
