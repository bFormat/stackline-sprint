# Stackline Sprint

Stackline Sprint is an original browser falling-block sprint game. It ships as a static site and runs without a backend.

## Features

- Seven-bag piece randomizer
- Hold queue, ghost piece, next queue
- 40-line sprint win condition
- Keyboard and touch controls
- Local best-time tracking
- Pure engine module with Node smoke tests

## Controls

- Move: Arrow left / Arrow right
- Soft drop: Arrow down
- Hard drop: Space
- Rotate: Z, X, Arrow up
- Hold: C or Shift
- Pause: P
- Restart: R

## Local

```bash
npm test
npm run check
npm run serve
```

Then open `http://127.0.0.1:8788/`.

## Deploy

The repository includes a GitHub Pages workflow. Push to `main`, enable Pages with GitHub Actions as the source, and the site deploys automatically.
