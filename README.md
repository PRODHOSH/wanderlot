<div align="center">

<img src="docs/logo.svg" width="72" alt="">

# Wanderlot

**Buy cities around the world, build hotels and outlast your friends.**

A property trading board game for two to six players that runs in the browser, in 3D or 2D.

<img src="docs/street.jpg" alt="A red kettle standing on Shanghai, with hotels, Big Ben and the Eiffel Tower behind it">

</div>

You play as a hot kettle, a pool duck, a tiny yeti or one of seven other oddballs. You travel a loop of 22 cities, buy the ones you like, argue over the ones you don't, and keep going until everyone else is broke.

Send a friend the room link and they are in. No account and nothing to install.

## See it

|                                     The whole board                                      |                                                              The same game in 2D                                                              |
| :--------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/board.jpg" alt="The 3D board from above with a small city in the middle"> |                                    <img src="docs/flat.jpg" alt="The flat board with dice in the middle">                                     |
|                                       **Auctions**                                       |                                                                  **Trading**                                                                  |
|      <img src="docs/auction.jpg" alt="Bidding for New York against three players">       |                                <img src="docs/trade.jpg" alt="Swapping Frankfurt and cash for San Francisco">                                 |
|                            **Pick a character and the rules**                            |                                                                **On a phone**                                                                 |
|   <img src="docs/lobby.jpg" alt="The lobby with four characters and a list of rules">    | <img src="docs/phone.jpg" width="190" alt="The board on a phone"> <img src="docs/phone-buy.jpg" width="190" alt="Buying New York on a phone"> |

## Features

|                         |                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Online rooms**        | Share a link or a six letter code. Up to six people, and bots can fill the empty seats.                    |
| **One screen**          | Pass a laptop around, or play alone against bots.                                                          |
| **3D and 2D**           | Switch at any time, even in the middle of a turn.                                                          |
| **Real dice**           | Each throw is a physics simulation. In online games the server picks the numbers.                          |
| **Auctions**            | Skip a city and the whole table can bid for it.                                                            |
| **Trades**              | Swap cities and cash. You are warned when a deal would complete someone's set.                             |
| **Houses and hotels**   | 32 houses and 12 hotels for the whole table. When they run out, they run out.                              |
| **Prison**              | Bars drop over your character. Pay, use a pass or roll doubles to get out.                                 |
| **Your rules**          | Starting cash, double rent, vacation cash, auctions, mortgages, even building, and rolling for who starts. |
| **Dropped connections** | Refresh, lose signal or close the tab and your seat is still yours. A bot covers for you.                  |
| **Sound**               | Everything you hear is made in code. There are no audio files.                                             |

## Tech stack

| Part         | Built with                                             |
| ------------ | ------------------------------------------------------ |
| 3D world     | Three.js, with every model built in code               |
| Animation    | GSAP                                                   |
| Dice physics | Rapier                                                 |
| Interface    | Plain JavaScript and CSS                               |
| Online rooms | Cloudflare Workers and Durable Objects over WebSockets |
| Build        | Vite                                                   |
| Tests        | Node test runner and Playwright                        |

## How it works

The rules live in `game/` and know nothing about screens or networks. Give them a position and a move, and they return the next position and a list of what happened. The browser plays that list as animation.

Online, those same rules run on the server. Each room is one Durable Object that owns the board, the dice and the bots. A browser can only ask to make a move, so editing the page gets you nowhere. Every move is saved before anyone sees it, so a room picks up where it left off after a restart.

```
game/     rules, bots, lobby and online rooms, with no outside dependencies
worker/   the server: room codes, connections, limits and saving
src/      the browser: 3D world, 2D board, interface and sound
test/     rules, hostile input, a live server and real browsers
tools/    screenshots and checks for the 3D view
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

## Credits

Wanderlot is an original game inspired by classic property trading board games. The city pictures were made with AI. Type is set in [Bagel Fat One](https://fonts.google.com/specimen/Bagel+Fat+One) and [Onest](https://fonts.google.com/specimen/Onest).
