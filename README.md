# Hollow Purple — Camera Technique Experience

Channel Gojo Satoru's **Cursed Technique Lapse: Blue (蒼)**, **Cursed Technique Reversal: Red (赫)**, and **Hollow Technique: Purple (茈)** live in your browser using your webcam and real-time two-hand tracking.

All video processing runs locally on your device—nothing is uploaded to a server.

## Techniques & Gestures

| Technique | Camera Hand Gesture | Manual / Keyboard |
| --- | --- | --- |
| **Lapse: Blue (蒼)** | Show your **left hand** (viewer's left) to summon the azure gravity orb. | `B` or **蒼 Blue** button |
| **Maximum Output: Blue (Pull)** | **Pinch**, make a **fist**, or **thrust** your left hand forward to unleash an inward gravitational vortex. | `1` / `Q`, **Pull** button, or flick Blue orb |
| **Reversal: Red (赫)** | Show your **right hand** (viewer's right) to ignite the crimson repulsion orb. | `R` or **赫 Red** button |
| **Reversal: Red (Blast)** | **Point** your index finger, **flick**, or **push** your right hand toward the camera to fire a directional repulsion blast. | `2` / `E`, **Blast** button, or flick Red orb |
| **Merge → Hollow Purple (茈)** | Bring **both hands close together** until Blue and Red spiral into a violet singularity, then **thrust forward** or spread apart to detonate. | `M` to merge, `Space` or **茈 Fire Purple** |

Additional shortcuts: `S` saves a PNG snapshot of the current frame, and the top-right video icon records a `.webm` clip directly from the canvas.

## Run Locally

Because webcam access (`getUserMedia`) and ES modules require `http://localhost` or `https://`, serve the directory with any static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in Chrome, Edge, Firefox, or Safari.
