# Flappy Rush

A one-button Flappy-style arcade game that runs entirely in the browser — flap through the bamboo gaps, survive the rising speed, and chase a Platinum medal.

No engine, no images, no audio files. The bird, the bamboo posts, the clouds and the hills are all drawn in code with Canvas 2D.

## How to play

1. **Flap** — click, tap, or press `Space`. One press, one wing beat.
2. **Thread the gap** — fly through the opening between the bamboo posts. Clip a post or the ground and the run ends.
3. **Score** — every post you clear is +1.
4. **It speeds up** — each point makes the world scroll a little faster and the gap a little tighter, so late runs get tense.
5. **Medals** — Bronze at 10, Silver at 20, Gold at 35, Platinum at 50.

| Medal | Score needed |
| --- | --- |
| Bronze | 10 |
| Silver | 20 |
| Gold | 35 |
| Platinum | 50 |

Your best score is kept in the browser (localStorage), and your last six flights are listed next to the game.

## Controls

- **Mouse** — click anywhere on the game to flap
- **Touch** — tap to flap
- **Keyboard** — `Space` to flap

Game over? Restarting is instant — just press again.

## Tech used

- **TypeScript** (strict mode) — game source in `src/main.ts`, compiled to the committed `game.js`
- **Canvas 2D** — all rendering: parallax sky, bamboo posts, the bird, feather particles and floating score text
- **Vanilla HTML/CSS** — neo-brutalist page design (cream paper, ink borders, hard offset shadows), responsive layout, zero dependencies and zero build output besides `game.js`
- `requestAnimationFrame` game loop with delta-time physics

## Run it locally

No build step, no server needed:

1. Clone or download this repo.
2. Open `index.html` in any modern browser.

That's it — the game runs straight from the file.

### Rebuild `game.js` from the TypeScript source (optional)

```bash
npm install
npm run build
```

## Credits

Built by **Remike Dev** (GitHub: [@kirax-12](https://github.com/kirax-12)) — UI/UX designer & game developer.
