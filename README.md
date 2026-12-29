# IFK: Open World — CA Productions

A static, third-person 3D adventure set in a lively Kerala town inspired by Haripad, Alappuzha, and NH 66. It uses vanilla HTML, CSS, and ES modules with Three.js from a CDN; no build step or package installation is required.

## Characters

- Inspector Sudevan
- President Alen
- Mathan
- Asteroid
- Frank Boy
- Karthika
- Gayatri
- Abhishek SG
- Pranav
- Sanjay
- Amal
- Mishaab
- Abhimanyu
- Ethan Hunt
- Adwaid

## Keyboard and mouse controls

| Input | Action |
| --- | --- |
| `W` / `A` / `S` / `D` or arrow keys | Move or steer |
| `Shift` | Sprint on foot |
| `Space` | Jump |
| `E` | Talk, enter a nearby vehicle, or exit the current vehicle |
| `L` | Toggle the Kerala Police Jeep beacon and siren while driving it |
| `H` | Sound the horn while driving |
| `T` | Advance in-game time by six hours |
| `R` | Toggle Kerala monsoon rain |
| `C` | Toggle the on-screen controls guide |
| `P` or `Escape` | Open or close the pause menu |
| Mouse drag | Orbit the chase camera |

The pause menu includes Resume, the controls legend, Low/Medium/High graphics quality, audio and weather controls, a six-hour time skip, and Reset Progress. Progress and preferences are saved in browser local storage.

## Optional local assets

The game runs without local assets. Missing files use procedural Three.js geometry, canvas textures, and synthesized Web Audio. Add compatible, browser-ready files at these paths:

```text
assets/
  models/
    auto.glb
    building.glb
    coconut_tree.glb
    police_jeep.glb
    rival_suv.glb
    sedan.glb
  textures/
    road.jpg
    signboard.png
    wall.jpg
  audio/
    ambient.mp3
    engine.mp3
    horn.mp3
    siren.mp3
```

Audio can be `.mp3` or `.wav`. Use optimized `.glb` models, `.png`/`.jpg` textures, and audio files that you have permission to distribute. Unreal Engine code and Blueprints are not used by this browser game.

## Deploy to Vercel

1. Select **Deploy with Vercel** to import this GitHub repository: [Deploy IFK: Open World](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcaakashkumar9656%2Fgtakerala).
2. Sign in to Vercel and authorize the `caakashkumar9656/gtakerala` repository.
3. Keep the framework preset as **Other**. Leave the build and install commands empty and use `.` as the output directory.
4. Click **Deploy**. Vercel serves `index.html`, JavaScript modules, and any files placed under `assets/` as a static site.

For local development, serve the repository root with any static web server and open its URL. ES modules and the Three.js CDN import map require HTTP(S); opening `index.html` directly as a `file://` URL is not supported.
