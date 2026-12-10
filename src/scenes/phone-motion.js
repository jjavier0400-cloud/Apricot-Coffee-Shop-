// Phone scroll maps (see phoneWarp in stage.js). Measured, not hand-tuned.
// How they were made: on a 390×844 screen (dev/viewport.html) with ?debug, the phone view
// was drawn at 800 evenly spaced timeline positions across each scene, adding up how much
// the picture changed from one position to the next (mean difference of every pixel). Each
// `at` list then gives, for 64 equal slices of scroll, the timeline position where that share
// of the scene's total change has happened. In SIP the changes in its first 20 frames were
// counted up to 4 times bigger (tapering), so they get more scroll: the SIP ease-in. Phones
// spread it over 20 frames (desktop: 10) because each early SIP frame is a bigger jump on
// a narrow screen, and two of them must not land in one screen refresh.
// Re-measure if the phone framing, the SIP frames or the push-in timing change.
export const PHONE_WARP = [
  {
    // LAYER push-in, with the zoom from the opening layout to full screen.
    from: 0.04, to: 0.65,
    at: [0.04, 0.05763, 0.06637, 0.07507, 0.08234, 0.08884, 0.09477, 0.10138, 0.10618, 0.11074, 0.11647, 0.12113, 0.12513, 0.13072, 0.1345, 0.13884,
      0.1438, 0.14746, 0.15287, 0.15647, 0.16088, 0.16559, 0.169, 0.17502, 0.17873, 0.18308, 0.18851, 0.19217, 0.19747, 0.20351, 0.2076, 0.21347,
      0.22116, 0.22735, 0.23514, 0.24443, 0.25167, 0.2666, 0.2739, 0.28806, 0.29614, 0.31032, 0.32451, 0.3326, 0.34679, 0.35488, 0.36907, 0.38329,
      0.39279, 0.40852, 0.4228, 0.43102, 0.44533, 0.45968, 0.47485, 0.48929, 0.50379, 0.51833, 0.53295, 0.54847, 0.57162, 0.58795, 0.6103, 0.65],
  },
  {
    // SIP, with the zoom-out to the end framing.
    from: 1, to: 1.5,
    at: [1, 1.00951, 1.00971, 1.00992, 1.02627, 1.02649, 1.02672, 1.03274, 1.04076, 1.04102, 1.04311, 1.05261, 1.05291, 1.05641, 1.06205, 1.06236,
      1.06989, 1.07035, 1.07334, 1.07715, 1.07833, 1.08279, 1.08603, 1.08789, 1.09259, 1.09308, 1.09726, 1.10142, 1.10291, 1.10681, 1.11116, 1.11496,
      1.12094, 1.12693, 1.13152, 1.13556, 1.14324, 1.14737, 1.15572, 1.16059, 1.16856, 1.17662, 1.18535, 1.19418, 1.20353, 1.21316, 1.22597, 1.23907,
      1.25347, 1.26929, 1.28844, 1.30775, 1.329, 1.35304, 1.37477, 1.39464, 1.41151, 1.42619, 1.44, 1.45409, 1.46684, 1.47927, 1.49069, 1.5],
  },
];
