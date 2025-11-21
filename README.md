# Gravity Marbles

Gravity Marbles is a 3D web-based maze game inspired by classic titles like *Marble Madness*. Built with **WebGL 2.0**, it features physics-based gameplay where players guide a marble through procedurally generated terrain to reach the target.

## Features

-   **Physics-Based Gameplay**: Realistic marble movement using a custom physics engine.
-   **Procedural Terrain**: Each level is generated procedurally, offering endless variety.
-   **Controls**:
    -   **Desktop**: Use Arrow Keys to tilt the board.
    -   **Mobile**: Tilt your device (uses Gyroscope) to control the marble.
-   **Visual Settings**:
    -   **Themes**: Switch between **Day**, **Night**, and **Neon** modes.
    -   **Camera**: Toggle between **Follow** and **Top-Down** views.
    -   **Customization**: Adjust Camera Zoom and Angle to your preference.
    -   **Textures**: Toggle image textures on/off for a cleaner look.
-   **Smooth Transitions**: All visual changes (camera, lighting, zoom) are smoothly interpolated for a premium feel.

## Tech Stack

-   **Rendering**: WebGL 2.0 (Custom Renderer)
-   **Math**: `gl-matrix` library for vector/matrix operations.
-   **Audio**: Web Audio API for sound effects.
-   **Language**: Vanilla JavaScript (ES6 Modules).

## How to Run

1.  **Clone the repository**.
2.  **Serve the `src` directory**:
    You need a local web server to run the game due to ES6 module security policies.
    ```bash
    npx http-server src
    ```
3.  **Open in Browser**:
    Navigate to `http://localhost:8080` (or the port shown in your terminal).

## Controls

| Action | Desktop (Keyboard) | Mobile (Gyroscope) |
| :--- | :--- | :--- |
| **Move** | Arrow Keys | Tilt Device |
| **Pause/Settings** | Click Gear Icon | Click Gear Icon |

## Credits

Developed as a single-page web game experiment.
