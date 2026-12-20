# Utsushimi

An engine that moves a character drawn in parts in the browser with WebGL2, following the mouse, a camera or a microphone. It is a port to TypeScript and [Effect](https://effect.website) of the engine of [rotejin/Keshin2D](https://github.com/rotejin/Keshin2D) at commit [`028bd9a`](https://github.com/rotejin/Keshin2D/tree/028bd9a61c1f65f2b73f2a41460ba01eb9221dee).

You can run it at [masseater.dev/utsushimi](https://masseater.dev/utsushimi/). It draws with [twgl.js](https://twgljs.org) and tracks the face from the camera with the [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) of [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/guide).

## Address parameters

The page takes its settings from the address, such as `https://masseater.dev/utsushimi/?model=chiwa&mode=camera&mic=1`.

`model` picks the bundled character, `kurage02` by default or `chiwa`. `mode` is `mouse` by default, `demo` or `camera`. `exp` names an expression such as `にこ` or `怒り`. With `mic=1` the mouth follows the voice from the microphone, which starts after the first click or key press. `hair=0` leaves the hair undrawn, and `dir` fixes the facing direction with a number from 0 to 8. `sim` takes a number of seconds, advances to that point and stops.

## License

The Keshin2D engine and the bundled models `kurage02` and `chiwa` are under the MIT License, copyright rotejin 2026. The full text is in [LICENSES/Keshin2D-MIT.txt](LICENSES/Keshin2D-MIT.txt).

The movement of the pupils after a blink follows the formulas and constants of [PuruPuru PNGTuber](https://github.com/rotejin/PuruPuruPNGTuber), which is under the Apache License 2.0, Copyright 2026 masa. The full text is in [LICENSES/Apache-2.0.txt](LICENSES/Apache-2.0.txt). MediaPipe Tasks Vision and the Face Landmarker model, which track the face, are Google's and under the Apache License 2.0.

This project has no relation to Live2D Inc.
