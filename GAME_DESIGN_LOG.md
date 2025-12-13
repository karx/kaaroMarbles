# Gravity Marbles – Game Design Log

## Visual Atmosphere Choices
- **Fog**: Added for depth cueing and readability—distant geometry blends toward a neutral tone so the marble and near walls pop. Also masks LOD-less long-distance aliasing in the maze grid.
- **Lighting Modes**: Day/Night/Neon preset the key light, ambient fill, clear color, and marble tint. These affect contrast against the grid, mood, and how bright collision flashes and speed glows feel.
- **Dynamic Effects**: Collision flash boosts wall emission briefly; speed glow brightens the marble Fresnel. Goal beacon pulses on distant walls/tops to guide players.

## Camera & Fog Interaction
- **Follow View**: Camera sits just behind/above the marble. Fog start/end kept closer (default 150/450 units) so distant corridors soften while nearby action stays crisp.
- **Top View**: Camera height scales to fit the whole maze (based on FOV + aspect). On small screens this height increases, so fog is pushed farther out (220/520) to avoid hazing the board when you’re zoomed out.

## Gameplay Impact
- Fog reduces visual clutter and focuses attention on immediate navigation; too aggressive would hide paths, too light makes distant detail busy. Current tuning trades atmosphere for clarity per camera mode.
- Lighting presets let players pick contrast levels: Day is highest legibility, Night is moodier with gold highlights, Neon is high-sat for style. They change how well the marble stands out and how visible the goal pulse is.

## Next Experiments
- Adjust fog start/end further for Top view if haze persists on certain devices.
- Try a slightly wider FOV in Top view instead of raising camera height to fit width on tall screens.
- Add per-theme fog colors (e.g., cooler in Night) to reinforce mood without harming readability.
