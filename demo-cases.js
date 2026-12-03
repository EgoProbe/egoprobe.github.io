// Echo GUI units documented in codex_md/echo_interactive_demo_materials.md.
const echoDemoCases = [
  {
    id: "echo-398",
    title: "Where were the bananas?",
    watchCue: "Watch where the bananas are when I handle them.",
    r1: "Did I handle bananas?",
    r2: "Where were they before I pulled some off the bunch?",
    recallSeconds: 1241,
    options: [
      {"id": "o0", "text": "at the selling table", "correct": true},
      {"id": "o1", "text": "on the tray", "correct": false},
      {"id": "o2", "text": "on the counter", "correct": false},
      {"id": "o3", "text": "in the trolley", "correct": false}
    ],
    clips: [
      {"event": "target", "start": 1375.966667, "end": 1382.744093, "markerTime": 1380.744093, "src": "./assets/echo-demo/echo-398/target_01.mp4", "option": "o0"},
      {"event": "related", "start": 1432.233333, "end": 1437.226023, "markerTime": 1434.726023, "src": "./assets/echo-demo/echo-398/related_event_01.mp4", "option": "o3"},
      {"event": "related", "start": 2277.6, "end": 2282.59757, "markerTime": 2280.09757, "src": "./assets/echo-demo/echo-398/related_event_04.mp4", "option": "o2"},
      {"event": "query", "start": 2620.0, "end": 2622.0, "markerTime": 2622.0, "src": "./assets/echo-demo/echo-398/query.mp4"}
    ],
  },
  {
    id: "echo-332",
    title: "Where did the knife go?",
    watchCue: "Watch where I set down the knife.",
    r1: "Did I place down a knife?",
    r2: "Where did I place it before opening the lid of the pot on the gas cooker?",
    recallSeconds: 361,
    options: [
      {"id": "o0", "text": "on the chopping board", "correct": true},
      {"id": "o1", "text": "in the drawer", "correct": false},
      {"id": "o2", "text": "in the sink", "correct": false},
      {"id": "o3", "text": "in the cupboard", "correct": false}
    ],
    clips: [
      {"event": "target", "start": 318.2, "end": 325.890639, "markerTime": 323.890639, "src": "./assets/echo-demo/echo-332/target_01.mp4", "option": "o0"},
      {"event": "related", "start": 436.6, "end": 441.591919, "markerTime": 439.091919, "src": "./assets/echo-demo/echo-332/related_event_01.mp4", "option": "o2"},
      {"event": "related", "start": 478.966667, "end": 483.959909, "markerTime": 481.459909, "src": "./assets/echo-demo/echo-332/related_event_02.mp4", "option": "o3"},
      {"event": "query", "start": 683.0, "end": 685.0, "markerTime": 685.0, "src": "./assets/echo-demo/echo-332/query.mp4"}
    ],
  },
  {
    id: "echo-389",
    title: "What did I pick up from the table?",
    watchCue: "Watch which item I pick up from the table.",
    r1: "Did I pick up an item from the table?",
    r2: "Which one did I pick from the table right after pulling out the measuring tape?",
    recallSeconds: 53,
    options: [
      {"id": "o0", "text": "metal ruler", "correct": false},
      {"id": "o1", "text": "clamp", "correct": false},
      {"id": "o2", "text": "pencil", "correct": true},
      {"id": "o3", "text": "T wrench", "correct": false}
    ],
    clips: [
      {"event": "target", "start": 1222.566667, "end": 1227.361223, "markerTime": 1225.361223, "src": "./assets/echo-demo/echo-389/target_01.mp4", "option": "o2"},
      {"event": "related", "start": 1232.866667, "end": 1237.865623, "markerTime": 1235.365623, "src": "./assets/echo-demo/echo-389/related_event_01.mp4", "option": "o0"},
      {"event": "related", "start": 1252.366667, "end": 1257.364383, "markerTime": 1254.864383, "src": "./assets/echo-demo/echo-389/related_event_02.mp4", "option": "o1"},
      {"event": "query", "start": 1276.0, "end": 1278.0, "markerTime": 1278.0, "src": "./assets/echo-demo/echo-389/query.mp4"}
    ],
  },
  {
    id: "echo-408",
    title: "Where did the phone go?",
    watchCue: "Watch where I set down the phone.",
    r1: "Did I put down the phone?",
    r2: "Where did I put it before taking a piece of pizza?",
    recallSeconds: 2110,
    options: [
      {"id": "o0", "text": "on the automatic billing machine", "correct": false},
      {"id": "o1", "text": "on the floor", "correct": false},
      {"id": "o2", "text": "on the counter", "correct": false},
      {"id": "o3", "text": "on the table", "correct": true}
    ],
    clips: [
      {"event": "target", "start": 633.4, "end": 638.800427, "markerTime": 636.800427, "src": "./assets/echo-demo/echo-408/target_01.mp4", "option": "o3"},
      {"event": "related", "start": 2360.333333, "end": 2365.33088, "markerTime": 2362.83088, "src": "./assets/echo-demo/echo-408/related_event_01.mp4", "option": "o2"},
      {"event": "related", "start": 2371.6, "end": 2376.58891, "markerTime": 2374.08891, "src": "./assets/echo-demo/echo-408/related_event_02.mp4", "option": "o0"},
      {"event": "query", "start": 2745.0, "end": 2747.0, "markerTime": 2747.0, "src": "./assets/echo-demo/echo-408/query.mp4"}
    ],
  },
  {
    id: "echo-199",
    title: "Where were the headphones?",
    watchCue: "Find the headphones and note where they are.",
    r1: "Did I handle the headphones?",
    r2: "Where was it before I picked it after wearing the glasses?",
    recallSeconds: 2803,
    options: [
      {"id": "o0", "text": "on the box", "correct": false},
      {"id": "o1", "text": "on the wooden board", "correct": false},
      {"id": "o2", "text": "on the workbench", "correct": true},
      {"id": "o3", "text": "in the drawer", "correct": false}
    ],
    clips: [
      {"event": "target", "start": 0.266667, "end": 5.26289, "markerTime": 3.26289, "src": "./assets/echo-demo/echo-199/target_01.mp4", "option": "o2"},
      {"event": "related", "start": 51.8, "end": 56.7858, "markerTime": 54.2858, "src": "./assets/echo-demo/echo-199/related_event_01.mp4", "option": "o1"},
      {"event": "related", "start": 1563.333333, "end": 1568.30314, "markerTime": 1565.80314, "src": "./assets/echo-demo/echo-199/related_event_02.mp4", "option": "o0"},
      {"event": "query", "start": 2804.0, "end": 2806.0, "markerTime": 2806.0, "src": "./assets/echo-demo/echo-199/query.mp4"}
    ],
  }
];
